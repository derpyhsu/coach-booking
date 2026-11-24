import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Body, Button, Chip, ErrorText, Loading, Notice, Row, Screen, Sheet, Title, useAction, usePalette, type Palette } from '@/components/kit';
import { api, type Booking, type Pairing, type Slot } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useMe } from '@/lib/session';
import { addDays, dayKey, dayLabel, hhmm, rangeLabel, taipei, weekStart } from '@/lib/time';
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
      {pairings.loading && !pairings.data ? (
        <Loading />
      ) : list.length === 0 ? (
        <Body sub>{t('noCoaches')}</Body>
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

type Cell = { kind: 'available' | 'mine' | 'unavailable' | 'open' | 'held' | 'booked' | 'closed' | 'past'; slot: Slot };

/**
 * A fixed week grid: days across, start times down. Cells never move or
 * disappear when booked; they only change colour.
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

  const { times, cells } = useMemo(() => {
    const cells = new Map<string, Cell>();
    const timeSet = new Set<string>();
    const now = Date.now();
    for (const s of data ?? []) {
      const time = hhmm(s.start_at);
      timeSet.add(time);
      let kind: Cell['kind'];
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

  const legend: [Cell['kind'], string][] = isProvider
    ? [['open', t('legendOpen')], ['booked', t('legendBooked')], ['held', t('legendHeld')], ['closed', t('legendClosed')]]
    : [['available', t('legendAvailable')], ['mine', t('legendMine')], ['unavailable', t('legendUnavailable')]];

  return (
    <View style={{ gap: 12 }}>
      <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
        <Chip label={`‹ ${t('prevWeek')}`} onPress={() => setWeek((w) => Math.max(0, w - 1))} />
        <Text style={{ color: p.text, fontWeight: '600' }}>
          {dayLabel(days[0], weekdays, locale).replace(/[（(].*/, '')} – {dayLabel(days[6], weekdays, locale).replace(/[（(].*/, '')}
        </Text>
        <Chip label={`${t('nextWeek')} ›`} onPress={() => setWeek((w) => Math.min(8, w + 1))} />
      </Row>
      <Notice>{done}</Notice>
      <ErrorText>{error ? errorText(error) : act.error && !selected ? errorText(act.error) : null}</ErrorText>

      {loading && !data ? (
        <Loading />
      ) : times.length === 0 ? (
        <Body sub>{isProvider ? t('noSlotsProvider') : t('noSlots')}</Body>
      ) : (
        <View style={{ gap: 3 }}>
          <View style={{ flexDirection: 'row', gap: 3 }}>
            <View style={{ width: 44 }} />
            {days.map((d) => {
              const td = taipei(d);
              return (
                <View key={d.toISOString()} style={{ flex: 1, alignItems: 'center' }}>
                  <Text style={{ color: p.sub, fontSize: 12 }}>{weekdays[td.getUTCDay()]}</Text>
                  <Text style={{ color: p.text, fontSize: 13, fontWeight: '600' }}>{td.getUTCDate()}</Text>
                </View>
              );
            })}
          </View>
          {times.map((time) => (
            <View key={time} style={{ flexDirection: 'row', gap: 3 }}>
              <View style={{ width: 44, justifyContent: 'center' }}>
                <Text style={{ color: p.sub, fontSize: 12 }}>{time}</Text>
              </View>
              {days.map((d) => {
                const c = cells.get(`${dayKey(d)} ${time}`);
                return <GridCell key={d.toISOString()} cell={c} palette={p} label={t('closed')} onPress={c ? () => onCell(c) : undefined} />;
              })}
            </View>
          ))}
        </View>
      )}

      <Row style={{ gap: 12 }}>
        {legend.map(([k, label]) => (
          <Row key={k} style={{ gap: 6 }}>
            <View style={[{ width: 16, height: 16, borderRadius: 4 }, cellStyle(k, p)]} />
            <Text style={{ color: p.sub, fontSize: 13 }}>{label}</Text>
          </Row>
        ))}
      </Row>

      <Sheet visible={selected !== null} onClose={() => setSelected(null)}>
        {selected && (
          <>
            <Title>
              {isProvider ? (selected.kind === 'closed' ? t('openSlot') : t('closeSlot')) : t('confirmBook')}
            </Title>
            <Body>{rangeLabel(selected.slot.start_at, selected.slot.end_at, weekdays, locale)}</Body>
            {selected.slot.location ? <Body sub>{selected.slot.location}</Body> : null}
            {isProvider && selected.kind !== 'closed' ? <Body sub>{t('closeSlotHint')}</Body> : null}
            <ErrorText>{act.error ? errorText(act.error) : null}</ErrorText>
            <Button
              label={isProvider ? t('ok') : t('book')}
              busy={act.busy}
              onPress={confirm}
            />
            <Button label={t('cancel')} kind="secondary" onPress={() => setSelected(null)} />
          </>
        )}
      </Sheet>
    </View>
  );
}

function cellStyle(kind: Cell['kind'] | undefined, p: Palette) {
  switch (kind) {
    case 'available':
    case 'open':
      return { backgroundColor: p.primarySoft, borderWidth: 1, borderColor: p.primary };
    case 'mine':
    case 'booked':
      return { backgroundColor: p.primary };
    case 'held':
      return { backgroundColor: p.warnSoft, borderWidth: 1, borderColor: p.warn };
    default:
      return { backgroundColor: p.muted };
  }
}

function GridCell({ cell, palette: p, label, onPress }: { cell?: Cell; palette: Palette; label: string; onPress?: () => void }) {
  const tappable = !!cell && !['unavailable', 'past'].includes(cell.kind);
  const text =
    cell?.kind === 'booked' || cell?.kind === 'held' ? cell.slot.client_name : cell?.kind === 'closed' ? label : null;
  const color = cell?.kind === 'booked' || cell?.kind === 'mine' ? p.onPrimary : cell?.kind === 'closed' ? p.mutedText : p.text;
  return (
    <Pressable
      disabled={!tappable}
      onPress={onPress}
      accessibilityRole={tappable ? 'button' : undefined}
      style={({ pressed }) => [
        { flex: 1, height: 44, borderRadius: 6, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2, opacity: pressed ? 0.6 : 1 },
        cellStyle(cell?.kind, p),
      ]}>
      {text ? (
        <Text numberOfLines={1} style={{ fontSize: 11, color }}>
          {text}
        </Text>
      ) : null}
    </Pressable>
  );
}
