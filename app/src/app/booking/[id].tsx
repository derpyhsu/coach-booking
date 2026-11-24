import { useLocalSearchParams } from 'expo-router';

import { haptic } from '@/components/motion';
import React, { useState } from 'react';

import { StatusBadge } from '@/components/booking-card';
import { Text, View } from 'react-native';

import { Body, Button, ErrorText, Field, Icon, ListRow, LoadError, Notice, Screen, Sheet, SkeletonDetail, Title, num, space, type, useAction, usePalette } from '@/components/kit';
import { actionPath, api, type Booking, type BookingAction } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useMe } from '@/lib/session';
import { dayLabel, daysFromToday, hhmm } from '@/lib/time';
import { useLoad } from '@/lib/use-load';

// Actions that need a reason typed first.
function needsReason(b: Booking, a: BookingAction, role: string) {
  if (a !== 'cancel' || b.status === 'pending_approval') return false;
  return role === 'provider' || b.is_late_cancel;
}

export default function BookingDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMe();
  const p = usePalette();
  const { t, weekdays, locale, errorText, titleOf, nameOf } = useI18n();
  const { data: b, error: loadError, setData, reload } = useLoad(() => api<Booking>('GET', `/v1/bookings/${id}`), [id]);
  const [sheet, setSheet] = useState<BookingAction | null>(null);
  const [reason, setReason] = useState('');
  const { busy, error, setError, run } = useAction();

  if (loadError) {
    return (
      <Screen underHeader>
        <LoadError error={loadError} onRetry={reload} />
      </Screen>
    );
  }
  if (!b) {
    return (
      <Screen underHeader>
        <SkeletonDetail />
      </Screen>
    );
  }

  const other = nameOf(me.role === 'provider' ? b.client_name : b.provider_name);
  const doAction = (a: BookingAction) =>
    run(async () => {
      const updated = await api<Booking>('POST', `/v1/bookings/${b.id}/${actionPath(a)}`, reason.trim() ? { reason: reason.trim() } : undefined);
      setData(updated);
      haptic.success();
      setSheet(null);
      setReason('');
    });

  const onPress = (a: BookingAction) => {
    setError(null);
    // cancelling always gets a confirmation sheet; the rest act at once
    if (a === 'cancel') {
      haptic.warn();
      setSheet(a);
    }
    else doAction(a);
  };

  const reasonNeeded = sheet ? needsReason(b, sheet, me.role) : false;

  const actions =
    b.allowed_actions.length > 0 ? (
      <>
        <ErrorText>{error && !sheet ? errorText(error) : null}</ErrorText>
        {b.allowed_actions.map((a) => (
          <Button
            key={a}
            label={t(`action_${a}`)}
            kind={a === 'cancel' ? 'dangerOutline' : a.startsWith('reject') ? 'secondary' : 'primary'}
            busy={busy && sheet === null}
            onPress={() => onPress(a)}
          />
        ))}
      </>
    ) : null;

  return (
    <Screen underHeader footer={actions} onRefresh={reload}>
      <View style={{ gap: space.sm }}>
        <StatusBadge status={b.status} title={b.provider_title} />
        <Text style={[type.label, { color: p.sub, fontWeight: '700', marginTop: space.xs }]}>
          {dayLabel(b.start_at, weekdays, locale)}
          {daysFromToday(b.start_at) === 0 ? `・${t('nextToday')}` : daysFromToday(b.start_at) === 1 ? `・${t('nextTomorrow')}` : ''}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm + 2 }}>
          <Text style={[num.hero, { color: p.text }]}>{hhmm(b.start_at)}</Text>
          <Text style={[num.until, { color: p.sub }]}>{t('until', { time: hhmm(b.end_at) })}</Text>
        </View>
      </View>
      <View>
        <InfoRow icon={{ ios: 'person', android: 'person', web: 'person' }} label={me.role === 'provider' ? t('detailStudent') : t('detailCoach')} value={other} />
        {b.location ? <InfoRow icon={{ ios: 'mappin', android: 'location_on', web: 'location_on' }} label={t('detailPlace')} value={b.location} /> : null}
        <InfoRow icon={{ ios: 'clock', android: 'schedule', web: 'schedule' }} label={t('detailLength')} value={t('minutesN', { n: Math.round((Date.parse(b.end_at) - Date.parse(b.start_at)) / 60000) })} last />
      </View>
      {b.cancel_reason ? <Notice tone="warn">{t('cancelReason', { reason: b.cancel_reason })}</Notice> : null}

      <Sheet visible={sheet !== null} onClose={() => setSheet(null)}>
        <Title>{t('action_cancel')}</Title>
        {me.role === 'client' && b.is_late_cancel && b.status === 'booked' ? (
          <Notice tone="warn">{t('lateCancelNote', { title: titleOf(b.provider_title) })}</Notice>
        ) : null}
        <Field
          label={reasonNeeded ? t('reasonLabel') : t('reasonOptional')}
          value={reason}
          onChangeText={setReason}
          maxLength={200}
          multiline
        />
        <ErrorText>{error ? errorText(error) : null}</ErrorText>
        <Button label={me.role === 'client' && b.is_late_cancel && b.status === 'booked' ? t('sendCancelRequest') : t('action_cancel')} kind="danger" busy={busy} disabled={reasonNeeded && !reason.trim()} onPress={() => doAction('cancel')} />
        <Button label={t('back')} kind="secondary" onPress={() => setSheet(null)} />
      </Sheet>
    </Screen>
  );
}

/** A labelled fact: small grey label over the value, icon on the left. */
function InfoRow({ icon, label, value, last }: { icon: React.ComponentProps<typeof Icon>['name']; label: string; value: string; last?: boolean }) {
  const p = usePalette();
  return (
    <ListRow last={last}>
      <Icon name={icon} color={p.sub} />
      <View style={{ flex: 1 }}>
        <Text style={[type.label, { color: p.sub, fontWeight: '400' }]}>{label}</Text>
        <Text style={[type.bodyStrong, { color: p.text }]}>{value}</Text>
      </View>
    </ListRow>
  );
}
