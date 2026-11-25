import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { INVITE_PATH, QRCode } from '@/components/qr';

import { Avatar, Body, Button, Card, Icon, num, ErrorText, Field, Heading, LoadError, Notice, Row, Screen, ScreenHeader, Section, ListRow, Sheet, SkeletonRows, Title, space, type, useAction, usePalette } from '@/components/kit';
import { enterFade } from '@/components/motion';
import Animated from 'react-native-reanimated';
import { api, type InviteOwner, type Pairing } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useMe } from '@/lib/session';
import { useLoad } from '@/lib/use-load';

export default function PeopleScreen() {
  const me = useMe();
  const p = usePalette();
  const { t, errorText } = useI18n();
  const invite = useLoad(() => api<{ code: string }>('GET', '/v1/me/invite'));
  const pairings = useLoad(() => api<Pairing[]>('GET', '/v1/pairings'));
  const [code, setCode] = useState('');
  const [found, setFound] = useState<InviteOwner | null>(null);
  const [resetting, setResetting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [justPaired, setJustPaired] = useState(false);
  const lookup = useAction();
  const sheet = useAction();

  const [showQr, setShowQr] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [showOtherWay, setOtherWay] = useState(false);
  const cleanCode = code.replace(/\s/g, '').toLowerCase();
  const doLookup = (c: string) =>
    lookup.run(async () => {
      setNotice(null);
      setJustPaired(false);
      setFound(await api<InviteOwner>('GET', `/v1/invites/${encodeURIComponent(c)}`));
      setInviting(false);
    });

  // arriving from a scanned QR code or an invite link: look the code up at once
  const { code: linked } = useLocalSearchParams<{ code?: string }>();
  useEffect(() => {
    if (!linked) return;
    setCode(linked);
    doLookup(linked);
    router.setParams({ code: undefined });
  }, [linked]); // eslint-disable-line react-hooks/exhaustive-deps

  const isProvider = me.role === 'provider';
  const myCode = (
    <View style={{ gap: space.sm }}>
      <Heading>{t('myCode')}</Heading>
      <Text selectable accessibilityLabel={invite.data?.code.split('').join(' ')} style={[type.display, { letterSpacing: 2, color: p.text, fontWeight: '800', fontVariant: ['tabular-nums'] }]}>
        {invite.data?.code.replace(/(.{4})(?=.)/g, '$1 ') ?? '…'}
      </Text>
      <Body sub>{t('myCodeHint')}</Body>
      <Row>
        <Button label={t('showQr')} icon={{ ios: 'qrcode', android: 'qr_code_2', web: 'qr_code_2' }} onPress={() => setShowQr(true)} />
        <Button label={t('resetCode')} kind="secondary" onPress={() => (setInviting(false), setResetting(true))} />
      </Row>
    </View>
  );
  const enterCode = (
    <View style={{ gap: space.sm }}>
      <Heading>{t('enterCode')}</Heading>
      <Button label={t('scanQr')} kind={isProvider ? 'secondary' : 'accent'} icon={{ ios: 'qrcode.viewfinder', android: 'qr_code_scanner', web: 'qr_code_scanner' }} onPress={() => (setInviting(false), router.push('/scan'))} />
      <Body sub>{t('orEnterCode')}</Body>
      <Field label={t('inviteCodeLabel')} value={code} onChangeText={setCode} autoCapitalize="none" autoCorrect={false} placeholder="abcd efgh jkmn" />
      <ErrorText>{lookup.error ? errorText(lookup.error) : null}</ErrorText>
      <Button label={t('pairAction')} busy={lookup.busy} disabled={cleanCode.length < 6} onPress={() => doLookup(cleanCode)} />
    </View>
  );
  // the way to pair: a coach mostly shares a code, a student mostly enters one
  const firstWay = isProvider ? myCode : enterCode;
  const otherWay = isProvider ? (
    <Button label={t('enterTheirCode')} kind="plain" onPress={() => setOtherWay(true)} />
  ) : (
    <Button label={t('showMyQrToCoach')} kind="plain" icon={{ ios: 'qrcode', android: 'qr_code_2', web: 'qr_code_2' }} onPress={() => (setInviting(false), setShowQr(true))} />
  );
  const hasPeople = !!pairings.data?.length;

  return (
    <Screen onRefresh={() => Promise.all([invite.reload(), pairings.reload()])}>
      <ScreenHeader title={isProvider ? t('tabStudents') : t('tabCoaches')} />
      {justPaired && !isProvider ? (
        <Animated.View entering={enterFade}>
          <Card>
            <Notice>{t('paired')}</Notice>
            <Body>{t('pairedNext')}</Body>
            <Button label={t('goBook')} kind="accent" icon={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }} onPress={() => router.navigate('/schedule')} />
          </Card>
        </Animated.View>
      ) : (
        <Notice>{notice}</Notice>
      )}

      {pairings.error ? <LoadError error={pairings.error} onRetry={pairings.reload} /> : null}
      {pairings.loading && !pairings.data ? <SkeletonRows rows={2} /> : null}

      {/* nobody yet: pairing is the whole job of this screen, so show it inline */}
      {pairings.data && !hasPeople ? (
        <>
          <Body sub>{isProvider ? t('noStudents') : t('noCoaches')}</Body>
          <Card>{firstWay}</Card>
          {isProvider ? <Card>{enterCode}</Card> : otherWay}
        </>
      ) : null}

      {hasPeople ? (
        <>
          <Section title={isProvider ? t('myStudents') : t('myCoachesDefault')} count={pairings.data!.length} />
          <Card style={{ paddingVertical: space.xs, gap: 0 }}>
            {pairings.data!.map((x, i) => (
              <ListRow key={x.id} last={i === pairings.data!.length - 1} onPress={() => router.push(`/pairing/${x.id}`)} label={x.credits_left === null ? x.display_name : `${x.display_name} ${t('creditsLeftShort', { n: x.credits_left })}`}>
                <Avatar name={x.display_name} />
                <Text numberOfLines={1} style={[type.body, { color: p.text, fontWeight: '600', flex: 1 }]}>
                  {x.display_name}
                </Text>
                {x.credits_left !== null ? (
                  <Text style={[num.small, { color: x.credits_left <= 1 ? p.accentText : p.sub, fontWeight: x.credits_left <= 1 ? '700' : '500' }]}>{t('creditsLeftShort', { n: x.credits_left })}</Text>
                ) : null}
                <Icon name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} color={p.sub} size={20} />
              </ListRow>
            ))}
          </Card>
          <Button
            label={isProvider ? t('inviteStudent') : t('addCoach')}
            kind="secondary"
            icon={{ ios: 'person.badge.plus', android: 'person_add', web: 'person_add' }}
            onPress={() => (setOtherWay(false), setInviting(true))}
          />
        </>
      ) : null}

      {/* invite: the same pairing tools, in a sheet once the list exists */}
      <Sheet visible={inviting} onClose={() => setInviting(false)}>
        <Title>{isProvider ? t('inviteStudent') : t('addCoach')}</Title>
        {firstWay}
        {isProvider && showOtherWay ? enterCode : otherWay}
        <Button label={t('close')} kind="secondary" onPress={() => setInviting(false)} />
      </Sheet>

      {/* confirm pairing */}
      <Sheet visible={found !== null} onClose={() => setFound(null)}>
        {found && (
          <>
            <Title>{t('pairWith', { name: found.display_name })}</Title>
            <ErrorText>{sheet.error ? errorText(sheet.error) : null}</ErrorText>
            <Button
              label={t('pair')}
              busy={sheet.busy}
              onPress={() =>
                sheet.run(async () => {
                  pairings.setData(await api<Pairing[]>('POST', '/v1/pairings', { code: cleanCode }));
                  setFound(null);
                  setCode('');
                  setNotice(t('paired'));
                  setJustPaired(true);
                })
              }
            />
            <Button label={t('cancel')} kind="secondary" onPress={() => setFound(null)} />
          </>
        )}
      </Sheet>

      {/* my invite as a QR code */}
      <Sheet visible={showQr} onClose={() => setShowQr(false)}>
        <Title>{t('showQr')}</Title>
        {invite.data ? (
          <View style={{ alignItems: 'center', gap: 12 }}>
            <View style={{ borderRadius: 16, overflow: 'hidden' }}>
              <QRCode value={Linking.createURL(`${INVITE_PATH}/${invite.data.code}`)} size={232} label={t('showQr')} />
            </View>
            <Text style={[type.title, { color: p.text, letterSpacing: 2, fontVariant: ['tabular-nums'] }]}>{invite.data.code.replace(/(.{4})(?=.)/g, '$1 ')}</Text>
          </View>
        ) : null}
        <Body sub>{t('qrHint')}</Body>
        <Button label={t('ok')} kind="secondary" onPress={() => setShowQr(false)} />
      </Sheet>

      {/* confirm new invite code */}
      <Sheet visible={resetting} onClose={() => setResetting(false)}>
        <Title>{t('resetCode')}</Title>
        <Body>{t('resetCodeConfirm')}</Body>
        <ErrorText>{sheet.error ? errorText(sheet.error) : null}</ErrorText>
        <Button
          label={t('ok')}
          busy={sheet.busy}
          onPress={() =>
            sheet.run(async () => {
              invite.setData(await api<{ code: string }>('POST', '/v1/me/invite/reset'));
              setResetting(false);
            })
          }
        />
        <Button label={t('cancel')} kind="secondary" onPress={() => setResetting(false)} />
      </Sheet>
    </Screen>
  );
}
