import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, Text, View, type ScrollViewInstance } from 'react-native';
import Animated from 'react-native-reanimated';

import { Body, Button, Card, Chip, ErrorText, Field, ListRow, LoadError, Notice, Row, Screen, Sheet, SkeletonRows, Title, space, type, useAction, usePalette, radius, TOUCH } from '@/components/kit';
import { enterItem, haptic, layout, PressableScale } from '@/components/motion';
import { api, type Pairing, type Template } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { span } from '@/lib/time';
import { useLoad } from '@/lib/use-load';

// Monday first, the way a coach plans a week.
const WEEK = [1, 2, 3, 4, 5, 6, 0];
// Every half hour from 06:00 to 23:00: picked, never typed.
const TIMES = Array.from({ length: 35 }, (_, i) => {
  const m = 6 * 60 + i * 30;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
});
const MINUTES = [30, 45, 60, 90, 120];
const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/**
 * Weekly times: the week at a glance (a row per day with its time blocks),
 * and one sheet that adds the same block to several days at once. Times are
 * tapped from a strip, so nothing has to be typed but the place.
 */
export default function HoursScreen() {
  const { t, weekdays, locale, errorText } = useI18n();
  const p = usePalette();
  const templates = useLoad(() => api<Template[]>('GET', '/v1/provider/templates'));
  const pairings = useLoad(() => api<Pairing[]>('GET', '/v1/pairings'));
  const { add } = useLocalSearchParams<{ add?: string }>();
  const [adding, setAdding] = useState(add === '1');
  const [removing, setRemoving] = useState<Template | null>(null);
  const remove = useAction();

  const byDay = useMemo(() => {
    const m = new Map<number, Template[]>();
    for (const x of templates.data ?? []) m.set(x.weekday, [...(m.get(x.weekday) ?? []), x].sort((a, b) => a.start_time.localeCompare(b.start_time)));
    return m;
  }, [templates.data]);
  const places = useMemo(() => [...new Set((templates.data ?? []).map((x) => x.location).filter((x): x is string => !!x))], [templates.data]);
  const hasHours = (templates.data?.length ?? 0) > 0;
  const noStudents = pairings.data?.length === 0;

  return (
    <Screen underHeader onRefresh={() => Promise.all([templates.reload(), pairings.reload()])} footer={<Button label={t('addSlots')} kind="accent" icon={{ ios: 'plus', android: 'add', web: 'add' }} onPress={() => setAdding(true)} />}>
      <Body sub>{t('hoursIntro')}</Body>

      {hasHours && noStudents ? (
        <Animated.View entering={enterItem(0)}>
          <Card>
            <Text style={[type.title, { color: p.text }]}>{t('nextInviteTitle')}</Text>
            <Body sub>{t('nextInviteBody')}</Body>
            <Button label={t('inviteStudents')} kind="primary" icon={{ ios: 'qrcode', android: 'qr_code_2', web: 'qr_code_2' }} onPress={() => router.navigate('/people')} />
          </Card>
        </Animated.View>
      ) : null}

      {templates.error ? (
        <LoadError error={templates.error} onRetry={templates.reload} />
      ) : !templates.data ? (
        <SkeletonRows rows={7} />
      ) : (
        <View>
          {WEEK.map((d, i) => {
            const list = byDay.get(d) ?? [];
            return (
              <Animated.View key={d} entering={enterItem(i)} layout={layout}>
                <ListRow last={i === WEEK.length - 1}>
                  <Text style={[type.title, { width: 44, color: list.length ? p.text : p.sub }]}>{weekdays[d]}</Text>
                  <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                    {list.length === 0 ? (
                      <Text style={[type.label, { color: p.sub, fontWeight: '400', lineHeight: TOUCH }]}>{t('dayOff')}</Text>
                    ) : (
                      list.map((x) => (
                        <PressableScale
                          key={x.id}
                          accessibilityRole="button"
                          accessibilityLabel={`${t('delete')} ${weekdays[d]} ${span(x.start_time, x.end_time, locale)}`}
                          onPress={() => (haptic.select(), remove.setError(null), setRemoving(x))}
                          style={{ minHeight: TOUCH, justifyContent: 'center', paddingHorizontal: space.md - 4, borderRadius: radius.md, backgroundColor: p.primarySoft, borderLeftWidth: 4, borderLeftColor: p.accent }}>
                          <Text style={[type.bodyStrong, { color: p.text }]}>{span(x.start_time, x.end_time, locale)}</Text>
                          <Text style={[type.caption, { color: p.sub }]}>
                            {t('minutesN', { n: x.slot_minutes })}
                            {x.location ? `・${x.location}` : ''}
                          </Text>
                        </PressableScale>
                      ))
                    )}
                  </View>
                </ListRow>
              </Animated.View>
            );
          })}
        </View>
      )}

      <AddHours
        visible={adding}
        places={places}
        onClose={() => setAdding(false)}
        onAdded={async () => {
          setAdding(false);
          await templates.reload();
        }}
      />

      <Sheet visible={removing !== null} onClose={() => setRemoving(null)}>
        {removing && (
          <>
            <Title>
              {t('delete')} {weekdays[removing.weekday]} {span(removing.start_time, removing.end_time, locale)}
            </Title>
            <Notice tone="warn">{t('deleteTemplateConfirm')}</Notice>
            <ErrorText>{remove.error ? errorText(remove.error) : null}</ErrorText>
            <Button
              label={t('delete')}
              kind="danger"
              busy={remove.busy}
              onPress={() =>
                remove.run(async () => {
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
    </Screen>
  );
}

function AddHours({ visible, places, onClose, onAdded }: { visible: boolean; places: string[]; onClose: () => void; onAdded: () => Promise<void> }) {
  const { t, weekdays, locale, errorText } = useI18n();
  const p = usePalette();
  const [days, setDays] = useState<number[]>([]);
  const [start, setStart] = useState('19:00');
  const [end, setEnd] = useState('21:00');
  const [minutes, setMinutes] = useState(60);
  const [place, setPlace] = useState('');
  const save = useAction();

  useEffect(() => {
    if (visible) {
      save.setError(null);
      if (!place && places[0]) setPlace(places[0]);
    }
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  const length = toMin(end) - toMin(start);
  const count = Math.floor(length / minutes);
  const valid = days.length > 0 && count >= 1;
  const toggle = (d: number) => setDays((x) => (x.includes(d) ? x.filter((y) => y !== d) : [...x, d]));
  const preset = (set: number[]) => setDays((x) => (set.every((d) => x.includes(d)) && x.length === set.length ? [] : set));
  const dayNames = WEEK.filter((d) => days.includes(d))
    .map((d) => weekdays[d])
    .join(locale.startsWith('zh') ? '、' : ', ');

  return (
    <Sheet visible={visible} onClose={onClose}>
      <Title>{t('addSlots')}</Title>

      <Text style={[type.label, { color: p.text, fontWeight: '700' }]}>{t('weekday')}</Text>
      <View style={{ flexDirection: 'row', gap: space.xs }}>
        {WEEK.map((d) => {
          const on = days.includes(d);
          return (
            <PressableScale
              key={d}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${t('weekday')} ${weekdays[d]}`}
              onPress={() => (haptic.select(), toggle(d))}
              style={{ flex: 1, height: TOUCH, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? p.primary : p.card, borderWidth: 1.5, borderColor: on ? p.primary : p.outline }}>
              <Text style={[type.bodyStrong, { color: on ? p.onPrimary : p.text }]}>{weekdays[d]}</Text>
            </PressableScale>
          );
        })}
      </View>
      <Row style={{ gap: space.xs + 2 }}>
        <Chip label={t('presetWeekdays')} onPress={() => preset([1, 2, 3, 4, 5])} selected={days.length === 5 && [1, 2, 3, 4, 5].every((d) => days.includes(d))} />
        <Chip label={t('presetWeekend')} onPress={() => preset([6, 0])} selected={days.length === 2 && days.includes(6) && days.includes(0)} />
        <Chip label={t('presetEveryday')} onPress={() => preset(WEEK)} selected={days.length === 7} />
      </Row>

      <TimeStrip label={t('startTime')} value={start} onChange={(v) => (setStart(v), toMin(end) <= toMin(v) && setEnd(TIMES[Math.min(TIMES.indexOf(v) + 2, TIMES.length - 1)]))} />
      <TimeStrip label={t('endTime')} value={end} onChange={setEnd} after={start} />

      <Text style={[type.label, { color: p.text, fontWeight: '700' }]}>{t('slotMinutes')}</Text>
      <Row style={{ gap: space.xs + 2 }}>
        {MINUTES.map((m) => (
          <Chip key={m} label={t('minutesN', { n: m })} selected={minutes === m} onPress={() => setMinutes(m)} />
        ))}
      </Row>

      <Field label={t('location')} value={place} onChangeText={setPlace} maxLength={100} />
      {places.length > 1 ? (
        <Row style={{ gap: space.xs + 2 }}>
          {places.map((x) => (
            <Chip key={x} label={x} selected={place === x} onPress={() => setPlace(x)} />
          ))}
        </Row>
      ) : null}

      {days.length > 0 && count >= 1 ? (
        <Body sub>{t('hoursPreview', { days: dayNames, range: span(start, end, locale), n: minutes, count })}</Body>
      ) : (
        <ErrorText>{days.length === 0 ? t('pickDays') : t('hoursInvalid')}</ErrorText>
      )}
      <ErrorText>{save.error ? errorText(save.error) : null}</ErrorText>
      <Button
        label={t('save')}
        kind="accent"
        busy={save.busy}
        disabled={!valid}
        onPress={() =>
          save.run(async () => {
            // one block per picked day; the API takes them one at a time
            for (const d of WEEK.filter((x) => days.includes(x))) {
              await api('POST', '/v1/provider/templates', { weekday: d, start_time: start, end_time: end, slot_minutes: minutes, location: place.trim() || null });
            }
            haptic.success();
            setDays([]);
            await onAdded();
          })
        }
      />
      <Button label={t('cancel')} kind="secondary" onPress={onClose} />
    </Sheet>
  );
}

/** A strip of half-hour times to tap, scrolled so the picked one shows. */
function TimeStrip({ label, value, onChange, after }: { label: string; value: string; onChange: (v: string) => void; after?: string }) {
  const p = usePalette();
  const ref = useRef<ScrollViewInstance>(null);
  const W = 68;
  const options = after ? TIMES.filter((x) => toMin(x) > toMin(after)) : TIMES.slice(0, -1);
  const idx = Math.max(0, options.indexOf(value));
  useEffect(() => {
    ref.current?.scrollTo({ x: Math.max(0, idx * (W + space.xs + 2) - W), animated: true });
  }, [idx, after]);
  return (
    <View style={{ gap: space.xs + 2 }}>
      <Text style={[type.label, { color: p.text, fontWeight: '700' }]}>{label}</Text>
      <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.xs + 2 }}>
        {options.map((x) => {
          const on = x === value;
          return (
            <PressableScale
              key={x}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${label} ${x}`}
              onPress={() => (haptic.select(), onChange(x))}
              style={{ width: W, height: TOUCH, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? p.primary : p.card, borderWidth: 1.5, borderColor: on ? p.primary : p.outline }}>
              <Text style={[type.bodyStrong, { color: on ? p.onPrimary : p.text, fontVariant: ['tabular-nums'] }]}>{x}</Text>
            </PressableScale>
          );
        })}
      </ScrollView>
    </View>
  );
}
