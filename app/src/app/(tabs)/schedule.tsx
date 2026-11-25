import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import {
  Body,
  Button,
  Chip,
  ErrorText,
  Icon,
  ListRow,
  LoadError,
  Notice,
  Row,
  Screen,
  ScreenHeader,
  Sheet,
  Skeleton,
  SkeletonRows,
  SkeletonWeek,
  StateView,
  TOUCH,
  num,
  radius,
  space,
  type,
  useAction,
  usePalette,
  type Palette,
  Segmented,
} from '@/components/kit';
import { Celebrate, enterFade, enterItem, haptic, layout, PressableScale, usePop } from '@/components/motion';
import { api, type Booking, type Pairing, type Slot } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useMe } from '@/lib/session';
import { addDays, dayKey, dayLabel, hhmm, rangeLabel, taipei, weekStart } from '@/lib/time';
import { useLoad } from '@/lib/use-load';
import { getItem, setItem } from '@/lib/storage';

const VIEW_KEY = 'bookView';

export default function ScheduleScreen() {
  const me = useMe();
  const { t } = useI18n();
  const pairings = useLoad(() => (me.role === 'client' ? api<Pairing[]>('GET', '/v1/pairings') : Promise.resolve([])));
  const [picked, setPicked] = useState<number | null>(null);
  // the grid hands us its reload, so pulling down refreshes the week too
  const gridReload = useRef<(() => Promise<void>) | null>(null);
  const refresh = () => Promise.all([pairings.reload(), gridReload.current?.()]);
  // list first: most students just want the next time that works
  const [view, setView] = useState<'list' | 'grid'>('list');
  useEffect(() => {
    getItem(VIEW_KEY).then((v) => (v === 'grid' || v === 'list') && setView(v));
  }, []);
  const pickView = (v: 'list' | 'grid') => {
    setView(v);
    setItem(VIEW_KEY, v);
  };

  if (me.role === 'provider') {
    return (
      <Screen onRefresh={refresh}>
        <ScreenHeader title={t('tabSchedule')} />
        <WeekGrid providerId={me.id} reloadRef={gridReload} />
      </Screen>
    );
  }

  const list = pairings.data ?? [];
  const providerId = picked ?? list[0]?.user_id ?? null;
  return (
    <Screen onRefresh={refresh}>
      <ScreenHeader title={t('tabBook')} />
      {pairings.error ? (
        <LoadError error={pairings.error} onRetry={pairings.reload} />
      ) : pairings.loading && !pairings.data ? (
        <SkeletonWeek />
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
          {/* students choose: a list of the next open times, or the week grid */}
          <Segmented options={[{ value: 'list', label: t('viewList') }, { value: 'grid', label: t('viewGrid') }]} value={view} onChange={pickView} />
          {providerId !== null &&
            (view === 'list' ? (
              <SlotList key={`l${providerId}`} providerId={providerId} reloadRef={gridReload} rules={list.find((x) => x.user_id === providerId)} />
            ) : (
              <WeekGrid key={providerId} providerId={providerId} reloadRef={gridReload} rules={list.find((x) => x.user_id === providerId)} />
            ))}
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
function WeekGrid({ providerId, reloadRef, rules }: { providerId: number; reloadRef?: MutableRefObject<(() => Promise<void>) | null>; rules?: Pairing }) {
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
  const [celebrate, setCelebrate] = useState(false);
  if (reloadRef) reloadRef.current = reload;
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
        // a slot that clashes with my class with another coach can't be booked
        kind = s.mine ? 'mine' : s.available && !s.conflict_with ? 'available' : 'unavailable';
      }
      cells.set(`${dayKey(s.start_at)} ${time}`, { kind, slot: s });
    }
    return { times: [...timeSet].sort(), cells };
  }, [data, isProvider]);

  const onCell = (c: Cell) => {
    haptic.select();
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
        setCelebrate(true); // it plays the success haptic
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
        <View style={{ alignItems: 'center' }}>
          <Text style={[num.week, { color: p.text }]}>{t('weekRange', { from: md(days[0]), to: md(days[6]) })}</Text>
          {week === 0 ? <Text style={[type.caption, { color: p.sub, fontWeight: '500' }]}>{t('thisWeek')}</Text> : null}
        </View>
        <WeekArrow dir="next" label={t('nextWeek')} disabled={week >= 8} onPress={() => setWeek((w) => Math.min(8, w + 1))} />
      </Row>
      <Notice>{done}</Notice>
      {act.error && !selected ? <ErrorText>{errorText(act.error)}</ErrorText> : null}

      {error ? (
        <LoadError error={error} onRetry={reload} />
      ) : loading && !data ? (
        <SkeletonWeek />
      ) : times.length === 0 ? (
        isProvider ? (
          <StateView
            kind="empty"
            title={t('emptyProviderTitle')}
            message={t('emptyProviderBody')}
            action={t('emptyProviderAction')}
            onAction={() => router.push({ pathname: '/hours', params: { add: '1' } })}
          />
        ) : (
          <StateView kind="empty" title={t('noSlots')} />
        )
      ) : (
        <Animated.View key={week} entering={enterFade} style={{ gap: GAP }}>
          <View style={{ flexDirection: 'row', gap: GAP }}>
            <View style={{ width: TIME_COL }} />
            {days.map((d) => {
              const td = taipei(d);
              const isToday = dayKey(d) === todayKey;
              return (
                <View key={d.toISOString()} style={{ flex: 1, alignItems: 'center', paddingVertical: space.xs }}>
                  <Text style={[type.caption, { color: isToday ? p.accentText : p.sub, fontWeight: isToday ? '700' : '500' }]}>{weekdays[td.getUTCDay()]}</Text>
                  <Text style={[num.small, { color: isToday ? p.accentText : p.text }]}>{td.getUTCDate()}</Text>
                </View>
              );
            })}
          </View>
          {times.map((time) => (
            <View key={time} style={{ flexDirection: 'row', gap: GAP }}>
              <View style={{ width: TIME_COL, justifyContent: 'center' }}>
                <Text style={[num.small, { color: p.sub }]}>{time}</Text>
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
        </Animated.View>
      )}

      {celebrate ? <Celebrate label={done ?? undefined} onDone={() => setCelebrate(false)} /> : null}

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
            <Text accessibilityRole="header" style={[type.headline, { color: p.text }]}>
              {isProvider ? (selected.kind === 'closed' ? t('openSlot') : t('closeSlot')) : t('confirmBook')}
            </Text>
            <View style={{ gap: space.xs }}>
              <Text style={[type.label, { color: p.sub, fontWeight: '700' }]}>{dayLabel(selected.slot.start_at, weekdays, locale)}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm + 2 }}>
                <Text style={[num.big, { color: p.text }]}>{hhmm(selected.slot.start_at)}</Text>
                <Text style={[num.until, { color: p.sub }]}>{t('until', { time: hhmm(selected.slot.end_at) })}</Text>
              </View>
            </View>
            {selected.slot.location ? (
              <Row style={{ gap: space.sm + 4, minHeight: TOUCH, borderBottomWidth: 1, borderBottomColor: p.border }}>
                <Icon name={{ ios: 'mappin', android: 'location_on', web: 'location_on' }} color={p.sub} />
                <Body>{selected.slot.location}</Body>
              </Row>
            ) : null}
            {isProvider && selected.kind !== 'closed' ? <Body sub>{t('closeSlotHint')}</Body> : null}
            {!isProvider ? <BookRules rules={rules} /> : null}
            <ErrorText>{act.error ? errorText(act.error) : null}</ErrorText>
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <View style={{ flex: 1 }}>
                <Button label={isProvider ? t('cancel') : t('notNow')} kind="secondary" onPress={() => setSelected(null)} />
              </View>
              <View style={{ flex: 2 }}>
                <Button label={isProvider ? t('ok') : t('bookThis')} kind={isProvider ? 'primary' : 'accent'} busy={act.busy} onPress={confirm} />
              </View>
            </View>
          </>
        )}
      </Sheet>
    </View>
  );
}

function WeekArrow({ dir, label, disabled, onPress }: { dir: 'prev' | 'next'; label: string; disabled: boolean; onPress: () => void }) {
  const p = usePalette();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => {
        haptic.select();
        onPress();
      }}
      scaleTo={0.9}
      style={{
        width: TOUCH,
        height: TOUCH,
        borderRadius: radius.pill,
        borderWidth: 1.5,
        borderColor: p.outline,
        backgroundColor: p.card,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled ? 0.35 : 1,
      }}>
      <Icon
        name={dir === 'prev' ? { ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' } : { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
        color={p.text}
      />
    </PressableScale>
  );
}

function cellStyle(kind: Kind | undefined, p: Palette) {
  switch (kind) {
    case 'available':
      return { backgroundColor: p.card, borderWidth: 1.5, borderColor: p.primary };
    case 'open':
      return { backgroundColor: p.card, borderWidth: 1.5, borderColor: p.sub, borderStyle: 'dashed' as const };
    case 'mine':
      return { backgroundColor: p.accent };
    case 'booked':
      return { backgroundColor: p.ink };
    case 'held':
      return { backgroundColor: p.accentSoft };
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
      return <Icon name={{ ios: 'checkmark', android: 'check', web: 'check' }} color={p.onAccent} size={small ? size : 20} />;
    case 'available':
      return small ? null : <Text style={[type.caption, { color: p.primary, fontWeight: '700' }]}>{t('cellOpen')}</Text>;
    case 'open':
      return small ? null : <Text style={[type.caption, { color: p.sub, fontWeight: '500' }]}>{t('cellOpen')}</Text>;
    case 'held':
      return small || !name ? (
        <Icon name={{ ios: 'hourglass', android: 'hourglass_top', web: 'hourglass_top' }} color={p.accentText} size={size} />
      ) : (
        <Text numberOfLines={1} style={[type.caption, { color: p.accentText, fontWeight: '700' }]}>
          {name}
        </Text>
      );
    case 'booked':
      return small || !name ? (
        <Icon name={{ ios: 'person.fill', android: 'person', web: 'person' }} color={p.onInk} size={size} />
      ) : (
        <Text numberOfLines={1} style={[type.caption, { color: p.onInk, fontWeight: '700' }]}>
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
  // the cell pops when its state changes (booked, opened, closed)
  const pop = usePop(cell?.kind);
  return (
    <PressableScale
      disabled={!tappable}
      onPress={onPress}
      accessibilityRole={tappable ? 'button' : undefined}
      accessibilityLabel={a11y}
      scaleTo={0.9}
      style={{ flex: 1, height: TOUCH }}>
      <Animated.View
        style={[
          { flex: 1, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 },
          cellStyle(cell?.kind, p),
          pop,
        ]}>
        <CellMark kind={cell?.kind} palette={p} name={cell?.slot.client_name} />
      </Animated.View>
    </PressableScale>
  );
}

/**
 * The student's list view: the next open times, grouped by day, nearest
 * first. One tap opens the same confirmation as the grid.
 */
function SlotList({ providerId, reloadRef, rules }: { providerId: number; reloadRef?: MutableRefObject<(() => Promise<void>) | null>; rules?: Pairing }) {
  const p = usePalette();
  const { t, weekdays, locale, errorText } = useI18n();
  const { data, error, loading, reload } = useLoad(() => {
    const from = new Date();
    return api<Slot[]>('GET', `/v1/providers/${providerId}/slots?from=${from.toISOString()}&to=${addDays(from, 15).toISOString()}`);
  }, [providerId]);
  if (reloadRef) reloadRef.current = reload;
  const [selected, setSelected] = useState<Slot | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [celebrate, setCelebrate] = useState(false);
  const act = useAction();

  const days = useMemo(() => {
    const now = Date.now();
    const m = new Map<string, Slot[]>();
    for (const s of data ?? []) {
      if (!s.available || Date.parse(s.start_at) <= now) continue;
      const k = dayKey(s.start_at);
      m.set(k, [...(m.get(k) ?? []), s]);
    }
    return [...m.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [data]);

  const confirm = () =>
    act.run(async () => {
      if (!selected) return;
      const b = await api<Booking>('POST', '/v1/bookings', { slot_id: selected.id });
      setCelebrate(true);
      setDone(b.status === 'pending_approval' ? t('requestSent') : t('booked'));
      setSelected(null);
      await reload();
    });

  // one place for every slot (the usual case): say it once instead of on every row
  const places = new Set(days.flatMap(([, ss]) => ss.map((x) => x.location ?? '')));
  const onePlace = places.size === 1 ? [...places][0] : null;

  return (
    <View style={{ gap: space.sm }}>
      <Notice>{done}</Notice>
      {onePlace ? (
        <Row style={{ gap: space.sm }}>
          <Icon name={{ ios: 'mappin', android: 'location_on', web: 'location_on' }} color={p.sub} size={18} />
          <Text style={[type.label, { color: p.sub, fontWeight: '400', flex: 1 }]}>{onePlace}</Text>
        </Row>
      ) : null}
      {error ? (
        <LoadError error={error} onRetry={reload} />
      ) : loading && !data ? (
        <SkeletonRows rows={5} />
      ) : days.length === 0 ? (
        <StateView kind="empty" title={t('noOpenSoon')} />
      ) : (
        days.map(([k, slots], di) => (
          <Animated.View key={k} entering={enterItem(di)} layout={layout}>
            <Text accessibilityRole="header" style={[type.label, { color: p.text, fontWeight: '700', marginTop: space.sm }]}>
              {dayLabel(slots[0].start_at, weekdays, locale)}
            </Text>
            {slots.map((s, i) => (
              <ListRow
                key={s.id}
                last={i === slots.length - 1}
                label={s.conflict_with ? `${rangeLabel(s.start_at, s.end_at, weekdays, locale)} ${t('clashWith', { name: s.conflict_with })}` : `${rangeLabel(s.start_at, s.end_at, weekdays, locale)} ${t('book')}`}
                onPress={s.conflict_with ? undefined : () => (haptic.select(), setDone(null), act.setError(null), setSelected(s))}>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm, width: 120 }}>
                  <Text style={[num.row, { color: s.conflict_with ? p.sub : p.text }]}>{hhmm(s.start_at)}</Text>
                  <Text style={[num.small, { color: p.sub }]}>{t('until', { time: hhmm(s.end_at) })}</Text>
                </View>
                {s.conflict_with ? (
                  <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
                    <Icon name={{ ios: 'exclamationmark.triangle', android: 'warning', web: 'warning' }} color={p.sub} size={16} />
                    <Text numberOfLines={1} style={[type.label, { color: p.sub, fontWeight: '400', flex: 1 }]}>
                      {t('clashWith', { name: s.conflict_with })}
                    </Text>
                  </View>
                ) : (
                  <>
                    <Text numberOfLines={1} style={[type.label, { color: p.sub, fontWeight: '400', flex: 1 }]}>
                      {onePlace ? '' : (s.location ?? '')}
                    </Text>
                    <Icon name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} color={p.sub} size={20} />
                  </>
                )}
              </ListRow>
            ))}
          </Animated.View>
        ))
      )}

      {celebrate ? <Celebrate label={done ?? undefined} onDone={() => setCelebrate(false)} /> : null}

      <Sheet visible={selected !== null} onClose={() => setSelected(null)}>
        {selected && (
          <>
            <Text accessibilityRole="header" style={[type.headline, { color: p.text }]}>
              {t('confirmBook')}
            </Text>
            <View style={{ gap: space.xs }}>
              <Text style={[type.label, { color: p.sub, fontWeight: '700' }]}>{dayLabel(selected.start_at, weekdays, locale)}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm + 2 }}>
                <Text style={[num.big, { color: p.text }]}>{hhmm(selected.start_at)}</Text>
                <Text style={[num.until, { color: p.sub }]}>{t('until', { time: hhmm(selected.end_at) })}</Text>
              </View>
            </View>
            {selected.location ? (
              <Row style={{ gap: space.sm + 4, minHeight: TOUCH, borderBottomWidth: 1, borderBottomColor: p.border }}>
                <Icon name={{ ios: 'mappin', android: 'location_on', web: 'location_on' }} color={p.sub} />
                <Body>{selected.location}</Body>
              </Row>
            ) : null}
            <BookRules rules={rules} />
            <ErrorText>{act.error ? errorText(act.error) : null}</ErrorText>
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <View style={{ flex: 1 }}>
                <Button label={t('notNow')} kind="secondary" onPress={() => setSelected(null)} />
              </View>
              <View style={{ flex: 2 }}>
                <Button label={t('bookThis')} kind="accent" busy={act.busy} onPress={confirm} />
              </View>
            </View>
          </>
        )}
      </Sheet>
    </View>
  );
}

/** What the student agrees to by booking, said before they tap. */
function BookRules({ rules }: { rules?: Pairing }) {
  const { t, titleOf } = useI18n();
  if (!rules || rules.cancel_cutoff_hours === undefined) return null;
  const title = titleOf('');
  return (
    <View style={{ gap: space.xs }}>
      {rules.require_approval ? <Body sub>{t('ruleApproval', { title })}</Body> : null}
      {rules.cancel_cutoff_hours > 0 ? <Body sub>{t('ruleCutoff', { n: rules.cancel_cutoff_hours, title })}</Body> : null}
    </View>
  );
}
