import { router } from 'expo-router';
import type { SymbolViewProps } from 'expo-symbols';
import { Text, View } from 'react-native';

import type { Booking, BookingStatus } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useMe } from '@/lib/session';
import { dayLabel, hhmm, rangeLabel } from '@/lib/time';

import { Body, Card, Icon, radius, Row, space, type, usePalette } from './kit';

const statusIcon: Record<BookingStatus, SymbolViewProps['name']> = {
  pending_approval: { ios: 'hourglass', android: 'hourglass_top', web: 'hourglass_top' },
  booked: { ios: 'checkmark.circle', android: 'check_circle', web: 'check_circle' },
  cancel_requested: { ios: 'exclamationmark.triangle', android: 'warning', web: 'warning' },
  provider_cancelled_unacked: { ios: 'xmark.circle', android: 'block', web: 'block' },
  cancelled: { ios: 'xmark.circle', android: 'block', web: 'block' },
  completed: { ios: 'checkmark.seal', android: 'check', web: 'check' },
};

/** Status as icon + text, so colour is never the only cue. */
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
    <View
      style={{
        backgroundColor: bg,
        paddingHorizontal: space.sm,
        paddingVertical: space.xs,
        borderRadius: radius.sm,
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.xs,
      }}>
      <Icon name={statusIcon[status]} color={fg} size={14} />
      <Text style={[type.label, { color: fg }]}>{t(`status_${status}`, { title: titleOf(title) })}</Text>
    </View>
  );
}

/** One booking in a list: the time leads, since that's what people scan for. */
export function BookingCard({ b }: { b: Booking }) {
  const me = useMe();
  const p = usePalette();
  const { t, weekdays, locale } = useI18n();
  const other = me.role === 'provider' ? b.client_name : b.provider_name;
  return (
    <Card
      label={`${rangeLabel(b.start_at, b.end_at, weekdays, locale)} ${t('withPerson', { name: other })}`}
      onPress={() => router.push({ pathname: '/booking/[id]', params: { id: String(b.id) } })}
      style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
      <View style={{ width: 64 }}>
        <Text style={[type.title, { color: p.text, fontVariant: ['tabular-nums'] }]}>{hhmm(b.start_at)}</Text>
        <Text style={[type.caption, { color: p.sub, fontVariant: ['tabular-nums'] }]}>{hhmm(b.end_at)}</Text>
      </View>
      <View style={{ flex: 1, gap: space.xs }}>
        <Body strong>{other}</Body>
        <Body sub>{dayLabel(b.start_at, weekdays, locale)}</Body>
        {b.location ? (
          <Row style={{ gap: space.xs }}>
            <Icon name={{ ios: 'mappin', android: 'location_on', web: 'location_on' }} color={p.sub} size={14} />
            <Body sub>{b.location}</Body>
          </Row>
        ) : null}
        <StatusBadge status={b.status} title={b.provider_title} />
      </View>
      <Icon name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} color={p.sub} size={18} />
    </Card>
  );
}
