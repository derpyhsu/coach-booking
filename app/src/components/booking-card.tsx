import { router } from 'expo-router';
import { Text, View } from 'react-native';

import type { Booking, BookingStatus } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useMe } from '@/lib/session';
import { rangeLabel } from '@/lib/time';

import { Body, Card, usePalette } from './kit';

export function StatusBadge({ status, title }: { status: BookingStatus; title: string }) {
  const p = usePalette();
  const { t, titleOf } = useI18n();
  const tone: Record<BookingStatus, [string, string]> = {
    pending_approval: [p.warnSoft, p.warn],
    booked: [p.primarySoft, p.primary],
    cancel_requested: [p.warnSoft, p.warn],
    provider_cancelled_unacked: [p.dangerSoft, p.danger],
    cancelled: [p.muted, p.sub],
    completed: [p.muted, p.ok],
  };
  const [bg, fg] = tone[status];
  return (
    <View style={{ backgroundColor: bg, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, alignSelf: 'flex-start' }}>
      <Text style={{ color: fg, fontSize: 13, fontWeight: '600' }}>{t(`status_${status}`, { title: titleOf(title) })}</Text>
    </View>
  );
}

/** One booking in a list; tapping opens its detail screen. */
export function BookingCard({ b }: { b: Booking }) {
  const me = useMe();
  const { t, weekdays, locale } = useI18n();
  const other = me.role === 'provider' ? b.client_name : b.provider_name;
  return (
    <Card onPress={() => router.push({ pathname: '/booking/[id]', params: { id: String(b.id) } })}>
      <Body style={{ fontWeight: '600' }}>{rangeLabel(b.start_at, b.end_at, weekdays, locale)}</Body>
      <Body sub>
        {t('withPerson', { name: other })}
        {b.location ? ` · ${b.location}` : ''}
      </Body>
      <StatusBadge status={b.status} title={b.provider_title} />
    </Card>
  );
}
