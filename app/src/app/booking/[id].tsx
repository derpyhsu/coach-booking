import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { StatusBadge } from '@/components/booking-card';
import { Body, Button, Card, ErrorText, Field, LoadError, Notice, Screen, Sheet, Skeleton, Title, useAction } from '@/components/kit';
import { actionPath, api, type Booking, type BookingAction } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useMe } from '@/lib/session';
import { rangeLabel } from '@/lib/time';
import { useLoad } from '@/lib/use-load';

// Actions that need a reason typed first.
function needsReason(b: Booking, a: BookingAction, role: string) {
  if (a !== 'cancel' || b.status === 'pending_approval') return false;
  return role === 'provider' || b.is_late_cancel;
}

export default function BookingDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMe();
  const { t, weekdays, locale, errorText, titleOf } = useI18n();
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
        <Skeleton rows={2} height={96} />
      </Screen>
    );
  }

  const other = me.role === 'provider' ? b.client_name : b.provider_name;
  const doAction = (a: BookingAction) =>
    run(async () => {
      const updated = await api<Booking>('POST', `/v1/bookings/${b.id}/${actionPath(a)}`, reason.trim() ? { reason: reason.trim() } : undefined);
      setData(updated);
      setSheet(null);
      setReason('');
    });

  const onPress = (a: BookingAction) => {
    setError(null);
    // cancelling always gets a confirmation sheet; the rest act at once
    if (a === 'cancel') setSheet(a);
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
            kind={a === 'cancel' || a === 'reject' ? 'danger' : a.startsWith('reject') ? 'secondary' : 'primary'}
            busy={busy && sheet === null}
            onPress={() => onPress(a)}
          />
        ))}
      </>
    ) : null;

  return (
    <Screen underHeader footer={actions}>
      <Title>{rangeLabel(b.start_at, b.end_at, weekdays, locale)}</Title>
      <Card>
        <Body strong>{t('withPerson', { name: other })}</Body>
        {b.location ? <Body sub>{b.location}</Body> : null}
        <StatusBadge status={b.status} title={b.provider_title} />
        {b.cancel_reason ? <Body sub>{t('cancelReason', { reason: b.cancel_reason })}</Body> : null}
      </Card>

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
        <Button label={t('action_cancel')} kind="danger" busy={busy} disabled={reasonNeeded && !reason.trim()} onPress={() => doAction('cancel')} />
        <Button label={t('back')} kind="secondary" onPress={() => setSheet(null)} />
      </Sheet>
    </Screen>
  );
}
