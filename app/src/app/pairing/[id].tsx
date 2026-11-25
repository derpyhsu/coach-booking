import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { BookingRow } from '@/components/booking-card';
import { haptic } from '@/components/motion';
import { Body, Button, Card, CreditBars, ErrorText, Field, ListRow, LoadError, Screen, Section, Segmented, Sheet, SkeletonDetail, SkeletonRows, Title, num, space, type, useAction, usePalette } from '@/components/kit';
import { api, type Booking, type CreditEntry, type Credits, type Pairing } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useMe } from '@/lib/session';
import { dayLabel, hhmm } from '@/lib/time';
import { useLoad } from '@/lib/use-load';

type Editing = 'set' | 'adjust' | 'off' | 'end' | null;

/**
 * One student (for a coach) or one coach (for a student): how many classes
 * are left, why the number changed, and the controls to change it.
 */
export default function PairingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMe();
  const p = usePalette();
  const { t, errorText } = useI18n();
  const isProvider = me.role === 'provider';
  const pairing = useLoad(async () => (await api<Pairing[]>('GET', '/v1/pairings')).find((x) => String(x.id) === id) ?? null, [id]);
  const credits = useLoad(() => api<Credits>('GET', `/v1/pairings/${id}/credits`), [id]);
  // the next classes with this person (the bookings list covers both roles)
  const upcoming = useLoad(() => {
    const now = new Date();
    return api<Booking[]>('GET', `/v1/bookings?from=${now.toISOString()}&to=${new Date(now.getTime() + 60 * 864e5).toISOString()}`);
  }, [id]);
  const [editing, setEditing] = useState<Editing>(null);
  const [amount, setAmount] = useState('');
  const [direction, setDirection] = useState<'add' | 'remove'>('add');
  const [note, setNote] = useState('');
  const action = useAction();

  const loadError = pairing.error ?? credits.error;
  if (loadError) {
    return (
      <Screen underHeader>
        <LoadError error={loadError} onRetry={() => Promise.all([pairing.reload(), credits.reload()])} />
      </Screen>
    );
  }
  if (!pairing.data || !credits.data) {
    return (
      <Screen underHeader>
        <SkeletonDetail />
      </Screen>
    );
  }

  const x = pairing.data;
  const live = ['pending_approval', 'booked', 'cancel_requested'];
  const mine = (upcoming.data ?? []).filter((b) => (isProvider ? b.client_id : b.provider_id) === x.user_id && live.includes(b.status));
  const left = credits.data.credits_left;
  const n = parseInt(amount, 10);
  const valid = Number.isFinite(n) && n >= 0 && n <= 999 && (editing !== 'adjust' || n > 0);
  const after = editing === 'adjust' && left !== null && valid ? left + (direction === 'add' ? n : -n) : null;

  const open = (e: Editing) => {
    action.setError(null);
    setAmount(e === 'set' && left !== null ? String(left) : '');
    setDirection('add');
    setNote('');
    setEditing(e);
  };
  const close = () => setEditing(null);
  const save = () =>
    action.run(async () => {
      const body =
        editing === 'off' ? { off: true } : editing === 'set' ? { set: n, note: note.trim() } : { delta: direction === 'add' ? n : -n, note: note.trim() };
      await api('POST', `/v1/pairings/${x.id}/credits`, body);
      haptic.success();
      close();
      await credits.reload();
    });

  return (
    <Screen underHeader onRefresh={() => Promise.all([pairing.reload(), credits.reload()])}>
      <Stack.Screen options={{ title: x.display_name }} />

      <Card>
        <Text style={[type.label, { color: p.sub, fontWeight: '700' }]}>{t('creditsTitle')}</Text>
        {left === null ? (
          <Body sub>{isProvider ? t('creditsOffCoach') : t('creditsOffClient')}</Body>
        ) : (
          <View style={{ gap: space.sm, marginBottom: space.xs }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm }}>
              <Text accessibilityLabel={t('creditsLeftShort', { n: left })} style={[num.hero, { color: p.text }]}>
                {left}
              </Text>
              <Text style={[num.until, { color: p.sub }]}>{t('creditsUnit')}</Text>
            </View>
            <CreditBars left={left} total={packSize(credits.data.entries, left)} />
            {left <= 1 ? (
              <Text style={[type.label, { color: p.accentText, fontWeight: '700' }]}>{isProvider ? t('creditsLow', { n: left }) : t('creditsLowClient', { n: left })}</Text>
            ) : null}
          </View>
        )}
        {isProvider ? (
          left === null ? (
            <Button label={t('creditsStart')} kind="accent" onPress={() => open('set')} />
          ) : (
            <>
              <Button label={t('creditsAdjust')} onPress={() => open('adjust')} />
              <Button label={t('creditsSet')} kind="secondary" onPress={() => open('set')} />
            </>
          )
        ) : null}
      </Card>

      <Section title={t('upcomingWith')} count={mine.length || undefined} />
      {upcoming.error ? <LoadError error={upcoming.error} onRetry={upcoming.reload} /> : null}
      {!upcoming.data && !upcoming.error ? <SkeletonRows rows={2} showDay /> : null}
      {upcoming.data && mine.length === 0 ? (
        <Card>
          <Body sub>{t('noUpcomingWith')}</Body>
          {!isProvider ? <Button label={t('bookWithCoach')} kind="accent" onPress={() => router.navigate('/schedule')} /> : null}
        </Card>
      ) : null}
      {mine.length > 0 ? (
        <View>
          {mine.slice(0, 5).map((b, i) => (
            <BookingRow key={b.id} b={b} showDay index={i} last={i === Math.min(mine.length, 5) - 1} />
          ))}
        </View>
      ) : null}

      {credits.data.entries.length > 0 || left !== null ? (
        <>
          <Section title={t('creditsHistory')} />
          {credits.data.entries.length === 0 ? (
            <Body sub>{t('creditsNoHistory')}</Body>
          ) : (
            <Card style={{ paddingVertical: 0, gap: 0 }}>
              {credits.data.entries.map((e, i) => (
                <EntryRow key={i} e={e} last={i === credits.data!.entries.length - 1} />
              ))}
            </Card>
          )}
        </>
      ) : null}

      <View style={{ gap: space.sm, marginTop: space.md }}>
        {isProvider && left !== null ? <Button label={t('creditsStop')} kind="plain" onPress={() => open('off')} /> : null}
        <Button label={t('pairingEnd')} kind="dangerOutline" onPress={() => open('end')} />
      </View>

      {/* set or adjust the number */}
      <Sheet visible={editing === 'set' || editing === 'adjust'} onClose={close}>
        <Title>{editing === 'adjust' ? t('creditsAdjust') : left === null ? t('creditsStart') : t('creditsSet')}</Title>
        {editing === 'adjust' ? (
          <Segmented
            options={[
              { value: 'add', label: t('creditsAdd') },
              { value: 'remove', label: t('creditsRemove') },
            ]}
            value={direction}
            onChange={setDirection}
          />
        ) : null}
        <Field
          label={editing === 'adjust' ? t('creditsHowMany') : t('creditsNewTotal')}
          value={amount}
          onChangeText={(v) => setAmount(v.replace(/\D/g, '').slice(0, 3))}
          keyboardType="number-pad"
          hint={after !== null ? t('creditsAfter', { n: after }) : undefined}
        />
        <Field label={t('creditsNote')} value={note} onChangeText={setNote} maxLength={200} placeholder={t('creditsNotePlaceholder')} />
        <ErrorText>{action.error ? errorText(action.error) : null}</ErrorText>
        <Button
          label={editing === 'adjust' && valid ? t(direction === 'add' ? 'creditsAddN' : 'creditsRemoveN', { n }) : t('save')}
          busy={action.busy}
          disabled={!valid}
          onPress={save}
        />
        <Button label={t('cancel')} kind="secondary" onPress={close} />
      </Sheet>

      {/* stop tracking */}
      <Sheet visible={editing === 'off'} onClose={close}>
        <Title>{t('creditsStop')}</Title>
        <Body>{t('creditsStopConfirm')}</Body>
        <ErrorText>{action.error ? errorText(action.error) : null}</ErrorText>
        <Button label={t('creditsStop')} busy={action.busy} onPress={save} />
        <Button label={t('cancel')} kind="secondary" onPress={close} />
      </Sheet>

      {/* end the pairing */}
      <Sheet visible={editing === 'end'} onClose={close}>
        <Title>{t('unpair')}</Title>
        <Body>{t('unpairConfirm', { name: x.display_name })}</Body>
        <ErrorText>{action.error ? errorText(action.error) : null}</ErrorText>
        <Button
          label={t('unpair')}
          kind="danger"
          busy={action.busy}
          onPress={() =>
            action.run(async () => {
              await api('DELETE', `/v1/pairings/${x.id}`);
              close();
              router.back();
            })
          }
        />
        <Button label={t('cancel')} kind="secondary" onPress={close} />
      </Sheet>
    </Screen>
  );
}

/** One change to the number: what happened, the note, and the balance after. */
function EntryRow({ e, last }: { e: CreditEntry; last: boolean }) {
  const p = usePalette();
  const { t, weekdays, locale } = useI18n();
  const what =
    e.kind === 'set'
      ? t('entry_set', { n: e.balance ?? 0 })
      : e.kind === 'class'
        ? t('entry_class')
        : e.kind === 'off'
          ? t('entry_off')
          : e.delta > 0
            ? t('entry_adjust_add', { n: e.delta })
            : t('entry_adjust_remove', { n: -e.delta });
  const when = e.class_at ?? e.created_at;
  const sub = e.kind === 'class' && e.class_at ? t('classOn', { when: `${dayLabel(e.class_at, weekdays, locale)} ${hhmm(e.class_at)}` }) : `${dayLabel(when, weekdays, locale)} ${hhmm(when)}`;
  return (
    <ListRow last={last}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[type.bodyStrong, { color: p.text }]}>{what}</Text>
        <Text style={[type.label, { color: p.sub, fontWeight: '400' }]}>{sub}</Text>
        {e.note ? <Text style={[type.body, { color: p.text }]}>{e.note}</Text> : null}
      </View>
      {e.balance !== null ? <Text style={[num.row, { color: p.sub }]}>{t('entryBalance', { n: e.balance })}</Text> : null}
    </ListRow>
  );
}

/** The size of the current pack: the highest balance since the last reset. */
function packSize(entries: CreditEntry[], left: number) {
  let top = left;
  for (const e of entries) {
    if (e.balance !== null) top = Math.max(top, e.balance);
    if (e.kind === 'set' || e.kind === 'off') break;
  }
  return top;
}
