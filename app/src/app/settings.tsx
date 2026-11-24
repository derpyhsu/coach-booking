import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Switch, View } from 'react-native';

import { Body, Button, Card, Chip, LanguagePicker, ErrorText, Field, Heading, Notice, Row, Screen, Sheet, Title, useAction, usePalette } from '@/components/kit';
import { api, type FeedbackThread, type Locale, type MonthCount, type ProviderSettings, type Template } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useMe, useSession } from '@/lib/session';
import { span } from '@/lib/time';
import { enablePush, openSystemSettings, pushStatus, type PushStatus } from '@/lib/push';
import { useLoad } from '@/lib/use-load';
import { openPrivacy } from '@/lib/links';
import { haptic } from '@/components/motion';

export default function SettingsScreen() {
  const me = useMe();
  const { reloadMe, signOut } = useSession();
  const { t, locale, setLocale, errorText } = useI18n();
  const [name, setName] = useState(me.display_name);
  const profile = useAction();
  const [savedProfile, setSavedProfile] = useState(false);
  const stats = useLoad(() => api<MonthCount[]>('GET', '/v1/stats/monthly'));
  const feedback = useLoad(() => api<FeedbackThread[]>('GET', '/v1/me/feedback'));
  const unread = feedback.data?.filter((f) => f.unread).length ?? 0;

  const changeLocale = (l: Locale) => {
    setLocale(l);
    // the server sends push notifications in this language too
    api('PATCH', '/v1/me', { locale: l }).catch(() => {});
  };

  return (
    <Screen underHeader>

      <Heading>{t('language')}</Heading>
      <LanguagePicker value={locale} onChange={changeLocale} />

      <Heading>{t('notifications')}</Heading>
      <NotificationSetting />

      <Heading>{t('profile')}</Heading>
      <Card>
        <Field label={t('displayName')} value={name} onChangeText={(v) => (setName(v), setSavedProfile(false))} maxLength={30} />
        <ErrorText>{profile.error ? errorText(profile.error) : null}</ErrorText>
        {savedProfile ? <Body sub>{t('saved')}</Body> : null}
        <Button
          label={t('save')}
          kind="secondary"
          busy={profile.busy}
          disabled={!name.trim() || name.trim() === me.display_name}
          onPress={() =>
            profile.run(async () => {
              await api('PATCH', '/v1/me', { display_name: name.trim() });
              await reloadMe();
              setSavedProfile(true);
            })
          }
        />
      </Card>

      {me.role === 'provider' && <ProviderSection />}

      <Heading>{t('stats')}</Heading>
      <Card>
        {stats.data?.length ? (
          stats.data.map((m) => (
            <Row key={m.month} style={{ justifyContent: 'space-between' }}>
              <Body>{m.month}</Body>
              <Body style={{ fontWeight: '600' }}>{t('statsCount', { n: m.count })}</Body>
            </Row>
          ))
        ) : (
          <Body sub>{t('noStats')}</Body>
        )}
      </Card>

      <Heading>{t('feedback')}</Heading>
      <Card>
        <Body sub>{t('feedbackIntro')}</Body>
        {unread > 0 ? <Notice>{t('feedbackUnread', { n: unread })}</Notice> : null}
        <Button label={t('feedbackOpen')} kind="secondary" onPress={() => router.push('/feedback')} />
      </Card>

      <View style={{ height: 8 }} />
      <Button label={t('signOut')} kind="dangerOutline" onPress={signOut} />
      <Button label={t('privacyPolicy')} kind="plain" onPress={openPrivacy} />
      <DeleteAccount />
    </Screen>
  );
}

/**
 * Deleting the account (Google Play requires it in the app). Two steps: a
 * plain button opens a sheet that says what goes and what stays, and the
 * red button there only wakes up after "I understand" is switched on.
 */
function DeleteAccount() {
  const me = useMe();
  const { deleteAccount } = useSession();
  const { t, errorText } = useI18n();
  const p = usePalette();
  const [open, setOpen] = useState(false);
  const [ack, setAck] = useState(false);
  const del = useAction();
  const close = () => (setOpen(false), setAck(false));
  return (
    <>
      <Button label={t('deleteAccount')} kind="plain" onPress={() => (haptic.warn(), setOpen(true))} />
      <Sheet visible={open} onClose={close}>
        <Title>{t('deleteAccountTitle')}</Title>
        <Notice tone="warn">{t('deleteAccountWhatGoes')}</Notice>
        <Body>{t(me.role === 'provider' ? 'deleteAccountProvider' : 'deleteAccountClient')}</Body>
        <Body sub>{t('deleteAccountWhatStays')}</Body>
        <Row style={{ justifyContent: 'space-between', minHeight: 48 }}>
          <Body style={{ flex: 1 }}>{t('deleteAccountAck')}</Body>
          <Switch
            value={ack}
            onValueChange={setAck}
            accessibilityLabel={t('deleteAccountAck')}
            trackColor={{ true: p.danger, false: p.muted }}
            thumbColor={p.card}
            // react-native-web paints the "on" thumb teal unless told otherwise
            {...({ activeThumbColor: p.card } as object)}
          />
        </Row>
        <ErrorText>{del.error ? errorText(del.error) : null}</ErrorText>
        <Button
          label={t('deleteAccountConfirm')}
          kind="danger"
          busy={del.busy}
          disabled={!ack}
          onPress={() => del.run(deleteAccount)}
        />
        <Button label={t('cancel')} kind="secondary" onPress={close} />
      </Sheet>
    </>
  );
}

function ProviderSection() {
  const { t, weekdays, locale, errorText } = useI18n();
  const p = usePalette();
  const settings = useLoad(() => api<ProviderSettings>('GET', '/v1/provider/settings'));
  const templates = useLoad(() => api<Template[]>('GET', '/v1/provider/templates'));
  const [form, setForm] = useState<{ title: string; cutoff: string; horizon: string; approval: boolean } | null>(null);
  const [saved, setSaved] = useState(false);
  const save = useAction();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<Template | null>(null);
  const sheet = useAction();
  const [tpl, setTpl] = useState({ weekday: 1, start: '19:00', end: '21:00', minutes: '60', location: '' });

  useEffect(() => {
    const s = settings.data;
    if (s && !form) {
      setForm({ title: s.title, cutoff: String(s.cancel_cutoff_hours), horizon: String(s.horizon_days), approval: s.require_approval });
    }
  }, [settings.data, form]);

  const edit = (patch: Partial<NonNullable<typeof form>>) => {
    setSaved(false);
    setForm((f) => (f ? { ...f, ...patch } : f));
  };

  return (
    <>
      <Heading>{t('providerSettings')}</Heading>
      {form && (
        <Card>
          <Field label={t('title')} hint={t('titleHint')} value={form.title} onChangeText={(v) => edit({ title: v })} maxLength={20} />
          <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
            <Body style={{ flex: 1 }}>{t('requireApproval')}</Body>
            <Switch value={form.approval} onValueChange={(v) => edit({ approval: v })} accessibilityLabel={t('requireApproval')} trackColor={{ true: p.primary }} />
          </Row>
          <Field
            label={`${t('cutoffHours')}（${t('hoursUnit')}）`}
            value={form.cutoff}
            onChangeText={(v) => edit({ cutoff: v.replace(/\D/g, '') })}
            keyboardType="number-pad"
          />
          <Field
            label={`${t('horizonDays')}（${t('daysUnit')}）`}
            hint={t('horizonHint')}
            value={form.horizon}
            onChangeText={(v) => edit({ horizon: v.replace(/\D/g, '') })}
            keyboardType="number-pad"
          />
          <ErrorText>{save.error ? errorText(save.error) : null}</ErrorText>
          {saved ? <Body sub>{t('saved')}</Body> : null}
          <Button
            label={t('save')}
            busy={save.busy}
            onPress={() =>
              save.run(async () => {
                settings.setData(
                  await api<ProviderSettings>('PATCH', '/v1/provider/settings', {
                    title: form.title.trim(),
                    require_approval: form.approval,
                    cancel_cutoff_hours: Number(form.cutoff),
                    horizon_days: Number(form.horizon),
                  }),
                );
                setSaved(true);
              })
            }
          />
        </Card>
      )}

      <Heading>{t('weeklySlots')}</Heading>
      {templates.data?.length === 0 && <Body sub>{t('noTemplates')}</Body>}
      {templates.data?.map((x) => (
        <Card key={x.id}>
          <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
            <View style={{ flex: 1 }}>
              <Body style={{ fontWeight: '600' }}>
                {weekdays[x.weekday]} {span(x.start_time, x.end_time, locale)}
              </Body>
              <Body sub>
                {x.slot_minutes} min{x.location ? ` · ${x.location}` : ''}
              </Body>
            </View>
            <Button label={t('delete')} kind="dangerOutline" onPress={() => setRemoving(x)} />
          </Row>
        </Card>
      ))}
      <Button label={t('addSlots')} kind="secondary" onPress={() => (sheet.setError(null), setAdding(true))} />

      <Sheet visible={adding} onClose={() => setAdding(false)}>
        <Title>{t('addSlots')}</Title>
        <Body sub>{t('weekday')}</Body>
        <Row>
          {[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <Chip key={d} label={weekdays[d]} selected={tpl.weekday === d} onPress={() => setTpl({ ...tpl, weekday: d })} />
          ))}
        </Row>
        <Row style={{ flexWrap: 'nowrap' }}>
          <View style={{ flex: 1 }}>
            <Field label={t('from')} value={tpl.start} onChangeText={(v) => setTpl({ ...tpl, start: v })} placeholder="19:00" maxLength={5} />
          </View>
          <View style={{ flex: 1 }}>
            <Field label={t('to')} value={tpl.end} onChangeText={(v) => setTpl({ ...tpl, end: v })} placeholder="21:00" maxLength={5} />
          </View>
          <View style={{ flex: 1 }}>
            <Field
              label={t('slotMinutes')}
              value={tpl.minutes}
              onChangeText={(v) => setTpl({ ...tpl, minutes: v.replace(/\D/g, '') })}
              keyboardType="number-pad"
            />
          </View>
        </Row>
        <Field label={t('location')} value={tpl.location} onChangeText={(v) => setTpl({ ...tpl, location: v })} maxLength={100} />
        <ErrorText>{sheet.error ? errorText(sheet.error) : null}</ErrorText>
        <Button
          label={t('save')}
          busy={sheet.busy}
          onPress={() =>
            sheet.run(async () => {
              await api('POST', '/v1/provider/templates', {
                weekday: tpl.weekday,
                start_time: tpl.start.trim(),
                end_time: tpl.end.trim(),
                slot_minutes: Number(tpl.minutes) || 60,
                location: tpl.location.trim() || null,
              });
              setAdding(false);
              await templates.reload();
            })
          }
        />
        <Button label={t('cancel')} kind="secondary" onPress={() => setAdding(false)} />
      </Sheet>

      <Sheet visible={removing !== null} onClose={() => setRemoving(null)}>
        {removing && (
          <>
            <Title>
              {t('delete')} {weekdays[removing.weekday]} {span(removing.start_time, removing.end_time, locale)}
            </Title>
            <Notice tone="warn">{t('deleteTemplateConfirm')}</Notice>
            <ErrorText>{sheet.error ? errorText(sheet.error) : null}</ErrorText>
            <Button
              label={t('delete')}
              kind="danger"
              busy={sheet.busy}
              onPress={() =>
                sheet.run(async () => {
                  await api('DELETE', `/v1/provider/templates/${removing.id}`);
                  setRemoving(null);
                  await templates.reload();
                })
              }
            />
            <Button label={t('cancel')} kind="secondary" onPress={() => setRemoving(null)} />
          </>
        )}
      </Sheet>
    </>
  );
}

/** Where notifications stand, with the one action that changes it. */
function NotificationSetting() {
  const { t } = useI18n();
  const [status, setStatus] = useState<PushStatus | null>(null);
  useEffect(() => {
    pushStatus().then(setStatus);
  }, []);
  if (!status) return null;
  if (status === 'unsupported') return <Body sub>{t('pushUnsupported')}</Body>;
  if (status === 'granted') return <Body>{t('pushOn')}</Body>;
  if (status === 'denied') {
    return (
      <>
        <Body sub>{t('pushDeniedNote')}</Body>
        <Button label={t('pushOpenSettings')} kind="secondary" onPress={openSystemSettings} />
      </>
    );
  }
  return <Button label={t('pushEnable')} kind="secondary" onPress={async () => setStatus(await enablePush().catch(() => 'undetermined' as const))} />;
}
