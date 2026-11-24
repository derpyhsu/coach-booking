import { router } from 'expo-router';
import type { SymbolViewProps } from 'expo-symbols';
import { Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { actionPath, api, type Booking, type BookingAction, type BookingStatus } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useMe } from '@/lib/session';
import { dayLabel, hhmm, rangeLabel } from '@/lib/time';

import { enterItem, exitFade, haptic, layout } from './motion';
import { Button, ErrorText, Icon, ListRow, num, radius, space, type, useAction, usePalette } from './kit';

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
    pending_approval: [p.accentSoft, p.accentText],
    booked: [p.primarySoft, p.text],
    cancel_requested: [p.accentSoft, p.accentText],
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
        paddingVertical: space.xs + 1,
        borderRadius: radius.sm - 2,
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.xs,
      }}>
      <Icon name={statusIcon[status]} color={fg} size={14} />
      <Text style={[type.caption, { color: fg, fontWeight: '700' }]}>{t(`status_${status}`, { title: titleOf(title) })}</Text>
    </View>
  );
}

const openDetail = (b: Booking) => router.push({ pathname: '/booking/[id]', params: { id: String(b.id) } });

/** The day above, the big time below: what people scan a list for. */
function TimeStack({ b, showDay }: { b: Booking; showDay?: boolean }) {
  const p = usePalette();
  const { weekdays, locale } = useI18n();
  return (
    <View style={{ width: showDay ? 80 : 64 }}>
      {showDay ? <Text numberOfLines={1} style={[type.caption, { color: p.sub, fontWeight: '500' }]}>{dayLabel(b.start_at, weekdays, locale)}</Text> : null}
      <Text style={[num.row, { color: p.text }]}>{hhmm(b.start_at)}</Text>
    </View>
  );
}

/** One booking in a hairline list. Only a status that needs noticing gets a pill. */
export function BookingRow({ b, last, showDay, index = 0 }: { b: Booking; last?: boolean; showDay?: boolean; index?: number }) {
  const me = useMe();
  const p = usePalette();
  const { t, weekdays, locale, nameOf } = useI18n();
  const other = nameOf(me.role === 'provider' ? b.client_name : b.provider_name);
  return (
    <Animated.View entering={enterItem(index)} layout={layout}>
    <ListRow
      last={last}
      label={`${rangeLabel(b.start_at, b.end_at, weekdays, locale)} ${t('withPerson', { name: other })}`}
      onPress={() => openDetail(b)}>
      <TimeStack b={b} showDay={showDay} />
      <Text style={[type.body, { color: p.text, fontWeight: '500', flex: 1 }]} numberOfLines={1}>
        {other}
      </Text>
      {b.status !== 'booked' ? (
        <StatusBadge status={b.status} title={b.provider_title} />
      ) : b.location ? (
        <Text style={[type.label, { color: p.sub, fontWeight: '400' }]} numberOfLines={1}>
          {b.location}
        </Text>
      ) : null}
    </ListRow>
    </Animated.View>
  );
}

/**
 * Something waiting on me, with its answer buttons right there, so the
 * common case never needs a second screen. Cancelling still goes through
 * the detail screen, where the reason is typed.
 */
export function ActionItem({ b, last, onDone, index = 0 }: { b: Booking; last?: boolean; onDone: () => void; index?: number }) {
  const me = useMe();
  const p = usePalette();
  const { t, titleOf, nameOf, errorText } = useI18n();
  const act = useAction();
  const other = nameOf(me.role === 'provider' ? b.client_name : b.provider_name);
  const headline =
    b.status === 'provider_cancelled_unacked'
      ? t('status_provider_cancelled_unacked', { title: titleOf(b.provider_title) })
      : `${other}・${t(`status_${b.status}`, { title: titleOf(b.provider_title) })}`;
  const actions = b.allowed_actions.filter((a) => a !== 'cancel');
  // the "no" answer sits on the left as an outline button, the "yes" on the right
  const isNo = (a: BookingAction) => a === 'reject' || a === 'reject_cancel_request';
  const run = (a: BookingAction) =>
    act.run(async () => {
      await api('POST', `/v1/bookings/${b.id}/${actionPath(a)}`);
      haptic.success();
      onDone();
    });
  return (
    <Animated.View
      entering={enterItem(index)}
      exiting={exitFade}
      layout={layout}
      style={{ paddingVertical: space.md - 2, gap: space.sm + 2, borderBottomWidth: last ? 0 : 1, borderBottomColor: p.border }}>
      <ListRow last onPress={() => openDetail(b)} label={headline}>
        <TimeStack b={b} showDay />
        <View style={{ flex: 1 }}>
          <Text style={[type.body, { color: p.text, fontWeight: '700' }]}>{headline}</Text>
          {b.cancel_reason ? (
            <Text style={[type.label, { color: p.sub, fontWeight: '400' }]}>{t('cancelReason', { reason: b.cancel_reason })}</Text>
          ) : null}
        </View>
      </ListRow>
      <ErrorText>{act.error ? errorText(act.error) : null}</ErrorText>
      {actions.length > 0 ? (
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {[...actions].sort((a, b) => Number(isNo(b)) - Number(isNo(a))).map((a) => (
            <View key={a} style={{ flex: 1 }}>
              <Button label={t(`action_${a}`)} kind={isNo(a) ? 'secondary' : 'primary'} busy={act.busy} onPress={() => run(a)} />
            </View>
          ))}
        </View>
      ) : null}
    </Animated.View>
  );
}
