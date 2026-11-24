import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import {
  Body,
  Button,
  Chip,
  ErrorText,
  Icon,
  LoadError,
  Notice,
  Row,
  Screen,
  Sheet,
  Skeleton,
  StateView,
  TOUCH,
  Title,
  radius,
  space,
  type,
  useAction,
  usePalette,
  type Palette,
} from '@/components/kit';
import { api, type Booking, type Pairing, type Slot } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useMe } from '@/lib/session';
import { addDays, dayKey, hhmm, rangeLabel, taipei, weekStart } from '@/lib/time';
import { useLoad } from '@/lib/use-load';

export default function ScheduleScreen() {
  const me = useMe();
  const { t } = useI18n();
  const pairings = useLoad(() => (me.role === 'client' ? api<Pairing[]>('GET', '/v1/pairings') : Promise.resolve([])));
  const [picked, setPicked] = useState<number | null>(null);

  if (me.role === 'provider') {
    return (
      <Screen>
        <Title>{t('tabSchedule')}</Title>
        <WeekGrid providerId={me.id} />
      </Screen>
    );
  }

  const list = pairings.data ?? [];
  const providerId = picked ?? list[0]?.user_id ?? null;
  return (
    <Screen>
      <Title>{t('tabSchedule')}</Title>
      {pairings.error ? (
        <LoadError error={pairings.error} onRetry={pairings.reload} />
      ) : pairings.loading && !pairings.data ? (
        <Skeleton rows={4} height={48} />
      ) : list.length === 0 ? (
        <StateView
          kind="empty"
          title={t('emptyClientTitle')}
          message={t('emptyClientBody')}
          action={t('emptyClientAction')}
          onAction={() => router.navigate('/people')}
        />
      ) : (
        <>
          {list.length > 1 && (
            <Row>
              {list.map((p) => (
                <Chip key={p.user_id} label={p.display_name} selected={p.user_id === providerId} onPress={() => setPicked(p.user_id)} />
              ))}
            </Row>
          )}
          {providerId !== null && <WeekGrid key={providerId} providerId={providerId} />}
        </>
      )}
    </Screen>
  );
}

type Kind = 'available' | 'mine' | 'unavailable' | 'open' | 'held' | 'booked' | 'closed' | 'past';
type Cell = { kind: Kind; slot: Slot };

const TIME_COL = 40;
const GAP = space.xs;

/**
 * A fixed week grid: days across, start times down. Cells never move or
 * disappear when booked; they only change state, shown by colour AND a
 * word or icon so it reads without colour too.
 */
function WeekGrid({ providerId }: { providerId: number }) {
  const me = useMe();
  const isProvider = me.role === 'provider';
  const p = usePalette();
  const { t, weekdays, locale, errorText } = useI18n();
  const [week, setWeek] = useState(0);
  const from = weekStart(new Date(), week);
  const to = addDays(from, 7);
  const { data, error, loading, reload } = useLoad(
    () => api<Slot[]>('GET', `/v1/providers/${providerId}/slots?from=${from.toISOString()}&to=${to.toISOString()}`),
    [providerId, week],
  );
  const [selected, setSelected] = useState<Cell | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const act = useAction();

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(from, i)), [from.getTime()]); // eslint-disable-line react-hooks/exhaustive-deps
  const todayKey = dayKey(new Date());

  const { times, cells } = useMemo(() => {
    const cells = new Map<string, Cell>();
    const timeSet = new Set<string>();
    const now = Date.now();
    for (const s of data ?? []) {
      const time = hhmm(s.start_at);
      timeSet.add(time);
      let kind: Kind;
      if (isProvider) {
        kind = Date.parse(s.start_at) <= now && s.status === 'open' ? 'past' : (s.status ?? 'closed');
      } else {
        kind = s.mine ? 'mine' : s.available ? 'available' : 'unavailable';
      }
      cells.set(`${dayKey(s.start_at)} ${time}`, { kind, slot: s });
    }
    return { times: [...timeSet].sort(), cells };
  }, [data, isProvider]);

  const onCell = (c: Cell) => {
    setDone(null);
    act.setError(null);
    if (c.slot.booking_id && (c.kind === 'mine' || c.kind === 'booked' || c.kind === 'held')) {
      router.push({ pathname: '/booking/[id]', params: { id: String(c.slot.booking_id) } });
      return;
    }
    if (c.kind === 'available' || c.kind === 'open' || c.kind === 'closed') setSelected(c);
  };

  const confirm = () =>
    act.run(async () => {
      if (!selected) return;
      if (isProvider) {
        await api('PATCH', `/v1/provider/slots/${selected.slot.id}`, { status: selected.kind === 'closed' ? 'open' : 'closed' });
      } else {
        const b = await api<Booking>('POST', '/v1/bookings', { slot_id: selected.slot.id });
        setDone(b.status === 'pending_approval' ? t('requestSent') : t('booked'));
      }
      setSelected(null);
      await reload();
    });

  const legend: Kind[] = isProvider ? ['open', 'booked', 'held', 'closed'] : ['available', 'mine', 'unavailable'];
  const legendLabel: Record<Kind, string> = {
    available: t('legendAvailable'),
    mine: t('legendMine'),
    unavailable: t('legendUnavailable'),
    open: t('legendOpen'),
    booked: t('legendBooked'),
    held: t('legendHeld'),
    closed: t('legendClosed'),
    past: '',
  };
  const md = (d: Date) => {
    const x = taipei(d);
    return `${x.getUTCMonth() + 1}/${x.getUTCDate()}`;
  };

  return (
    <View style={{ gap: space.md - 4 }}>
      <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
        <WeekArrow dir="prev" label={t('prevWeek')} disabled={week === 0} onPress={() => setWeek((w) => Math.max(0, w - 1))} />
        <Text style={[type.bodyStrong, { color: p.text, fontVariant: ['tabular-nums'] }]}>
          {md(days[0])} – {md(days[6])}
        </Text>
        <WeekArrow dir="next" label={t('nextWeek')} disabled={week >= 8} onPress={() => setWeek((w) => Math.min(8, w + 1))} />
      </Row>
      <Notice>{done}</Notice>
      {act.error && !selected ? <ErrorText>{errorText(act.error)}</ErrorText> : null}

      {error ? (
        <LoadError error={error} onRetry={reload} />
      ) : loading && !data ? (
        <Skeleton rows={4} height={TOUCH} />
      ) : times.length === 0 ? (
        isProvider ? (
          <StateView
            kind="empty"
            title={t('emptyProviderTitle')}
            message={t('emptyProviderBody')}
            action={t('emptyProviderAction')}
            onAction={() => router.navigate('/settings')}
          />
        ) : (
          <StateView kind="empty" title={t('noSlots')} />
        )
      ) : (
        <View style={{ gap: GAP }}>
          <View style={{ flexDirection: 'row', gap: GAP }}>
            <View style={{ width: TIME_COL }} />
            {days.map((d) => {
              const td = taipei(d);
              const isToday = dayKey(d) === todayKey;
              return (
                <View
                  key={d.toISOString()}
                  style={{ flex: 1, alignItems: 'center', paddingVertical: space.xs, borderRadius: radius.sm, backgroundColor: isToday ? p.primarySoft : undefined }}>
                  <Text style={[type.caption, { color: isToday ? p.primary : p.sub }]}>{weekdays[td.getUTCDay()]}</Text>
                  <Text style={[type.bodyStrong, { color: isToday ? p.primary : p.text, fontVariant: ['tabular-nums'] }]}>{td.getUTCDate()}</Text>
                </View>
              );
            })}
          </View>
          {times.map((time) => (
            <View key={time} style={{ flexDirection: 'row', gap: GAP }}>
              <View style={{ width: TIME_COL, justifyContent: 'center' }}>
                <Text style={[type.caption, { color: p.sub, fontVariant: ['tabular-nums'] }]}>{time}</Text>
              </View>
              {days.map((d) => {
                const c = cells.get(`${dayKey(d)} ${time}`);
                return (
                  <GridCell
                    key={d.toISOString()}
                    cell={c}
                    palette={p}
                    a11y={c ? `${rangeLabel(c.slot.start_at, c.slot.end_at, weekdays, locale)} ${legendLabel[c.kind]}` : undefined}
                    onPress={c ? () => onCell(c) : undefined}
                  />
                );
              })}
            </View>
          ))}
        </View>
      )}

      <Row style={{ gap: space.md - 4 }}>
        {legend.map((k) => (
          <Row key={k} style={{ gap: space.xs + 2 }}>
            <View style={[{ width: 20, height: 20, borderRadius: radius.sm - 4, alignItems: 'center', justifyContent: 'center' }, cellStyle(k, p)]}>
              <CellMark kind={k} palette={p} small />
            </View>
            <Text style={[type.label, { color: p.sub }]}>{legendLabel[k]}</Text>
          </Row>
        ))}
      </Row>

      <Sheet visible={selected !== null} onClose={() => setSelected(null)}>
        {selected && (
          <>
            <Title>{isProvider ? (selected.kind === 'closed' ? t('openSlot') : t('closeSlot')) : t('confirmBook')}</Title>
            <Body strong>{rangeLabel(selected.slot.start_at, selected.slot.end_at, weekdays, locale)}</Body>
            {selected.slot.location ? <Body sub>{selected.slot.location}</Body> : null}
            {isProvider && selected.kind !== 'closed' ? <Body sub>{t('closeSlotHint')}</Body> : null}
            <ErrorText>{act.error ? errorText(act.error) : null}</ErrorText>
            <Button label={isProvider ? t('ok') : t('book')} busy={act.busy} onPress={confirm} />
            <Button label={t('cancel')} kind="secondary" onPress={() => setSelected(null)} />
          </>
        )}
      </Sheet>
    </View>
  );
}

function WeekArrow({ dir, label, disabled, onPress }: { dir: 'prev' | 'next'; label: string; disabled: boolean; onPress: () => void }) {
  const p = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        width: TOUCH,
        height: TOUCH,
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: p.border,
        backgroundColor: p.card,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled ? 0.35 : pressed ? 0.6 : 1,
      })}>
      <Icon
        name={dir === 'prev' ? { ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' } : { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
        color={p.text}
      />
    </Pressable>
  );
}

function cellStyle(kind: Kind | undefined, p: Palette) {
  switch (kind) {
    case 'available':
    case 'open':
      return { backgroundColor: p.card, borderWidth: 1.5, borderColor: p.primary };
    case 'mine':
    case 'booked':
      return { backgroundColor: p.primary };
    case 'held':
      return { backgroundColor: p.warnSoft, borderWidth: 1.5, borderColor: p.warn };
    default:
      return { backgroundColor: p.muted };
  }
}

/** The non-colour cue inside a cell. */
function CellMark({ kind, palette: p, small, name }: { kind?: Kind; palette: Palette; small?: boolean; name?: string | null }) {
  const { t } = useI18n();
  const size = small ? 12 : 16;
  switch (kind) {
    case 'mine':
      return <Icon name={{ ios: 'checkmark', android: 'check', web: 'check' }} color={p.onPrimary} size={size} />;
    case 'available':
    case 'open':
      return small ? null : <Text style={[type.caption, { color: p.primary, fontWeight: '600' }]}>{t('cellOpen')}</Text>;
    case 'held':
      return small || !name ? (
        <Icon name={{ ios: 'hourglass', android: 'hourglass_top', web: 'hourglass_top' }} color={p.warn} size={size} />
      ) : (
        <Text numberOfLines={1} style={[type.caption, { color: p.warn, fontWeight: '600' }]}>
          {name}
        </Text>
      );
    case 'booked':
      return small || !name ? (
        <Icon name={{ ios: 'person.fill', android: 'person', web: 'person' }} color={p.onPrimary} size={size} />
      ) : (
        <Text numberOfLines={1} style={[type.caption, { color: p.onPrimary, fontWeight: '600' }]}>
          {name}
        </Text>
      );
    case 'closed':
      return <Icon name={{ ios: 'nosign', android: 'block', web: 'block' }} color={p.sub} size={size} />;
    default:
      return null;
  }
}

function GridCell({ cell, palette: p, a11y, onPress }: { cell?: Cell; palette: Palette; a11y?: string; onPress?: () => void }) {
  const tappable = !!cell && !['unavailable', 'past'].includes(cell.kind);
  return (
    <Pressable
      disabled={!tappable}
      onPress={onPress}
      accessibilityRole={tappable ? 'button' : undefined}
      accessibilityLabel={a11y}
      style={({ pressed }) => [
        {
          flex: 1,
          height: TOUCH,
          borderRadius: radius.sm,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 2,
          opacity: pressed ? 0.6 : 1,
        },
        cellStyle(cell?.kind, p),
      ]}>
      <CellMark kind={cell?.kind} palette={p} name={cell?.slot.client_name} />
    </Pressable>
  );
}
