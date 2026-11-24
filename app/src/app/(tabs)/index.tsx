import { router } from 'expo-router';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { ActionItem, BookingRow } from '@/components/booking-card';
import { enterFade, layout } from '@/components/motion';
import { PushPrompt } from '@/components/push-prompt';
import { Body, Button, Hero, LoadError, Screen, ScreenHeader, Section, SkeletonHero, SkeletonRows, StateView, space } from '@/components/kit';
import { api, type Booking, type Pairing, type Template, type Today } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useMe } from '@/lib/session';
import { dayLabel, daysFromToday, hhmm } from '@/lib/time';
import { useLoad } from '@/lib/use-load';

// The home screen for both roles: the next class as the hero, then what
// needs me, then the rest of today.
export default function TodayScreen() {
  const me = useMe();
  const { t, weekdays, locale, titleOf, nameOf } = useI18n();
  const { data, error, loading, reload } = useLoad(async () => {
    // also check set-up, so a new user gets a first step instead of a blank page
    const [today, setup] = await Promise.all([
      api<Today>('GET', '/v1/today'),
      me.role === 'provider' ? api<Template[]>('GET', '/v1/provider/templates') : api<Pairing[]>('GET', '/v1/pairings'),
    ]);
    return { today, needsSetup: setup.length === 0 };
  });

  const eyebrow = data ? longDate(data.today.date, weekdays, t) : undefined;
  const header = <ScreenHeader title={t('tabToday')} eyebrow={eyebrow} />;
  const isClient = me.role === 'client';
  const bookNext = isClient ? <Button label={t('bookNext')} kind="accent" icon={{ ios: 'plus', android: 'add', web: 'add' }} onPress={() => router.navigate('/schedule')} /> : undefined;

  if (error) {
    return (
      <Screen>
        {header}
        <LoadError error={error} onRetry={reload} />
      </Screen>
    );
  }
  if (!data && loading) {
    return (
      <Screen>
        {header}
        <SkeletonHero />
        <SkeletonRows rows={3} />
      </Screen>
    );
  }
  if (!data) return null;

  const { today, needsSetup } = data;
  const nothing = today.action_needed.length === 0 && today.today.length === 0 && !today.next;
  if (nothing && needsSetup) {
    return (
      <Screen>
        {header}
        {me.role === 'provider' ? (
          <StateView
            kind="empty"
            title={t('emptyProviderTitle')}
            message={t('emptyProviderBody')}
            action={t('emptyProviderAction')}
            onAction={() => router.push({ pathname: '/hours', params: { add: '1' } })}
          />
        ) : (
          <StateView
            kind="empty"
            title={t('emptyClientTitle')}
            message={t('emptyClientBody')}
            action={t('emptyClientAction')}
            onAction={() => router.navigate('/people')}
          />
        )}
      </Screen>
    );
  }

  const next = today.next;
  const rest = today.today.filter((b) => b.id !== next?.id);
  const later = (today.upcoming ?? []).filter((b) => b.id !== next?.id);
  const other = (b: Booking) => nameOf(me.role === 'provider' ? b.client_name : b.provider_name);

  return (
    <Screen footer={bookNext} onRefresh={reload}>
      {header}

      {next ? (
        <Hero
          eyebrow={t('nextClass')}
          aside={nextLabel(next, t, (iso) => dayLabel(iso, weekdays, locale))}
          time={hhmm(next.start_at)}
          until={hhmm(next.end_at)}
          title={other(next)}
          sub={next.location ?? undefined}
          note={next.status === 'booked' ? undefined : t(`status_${next.status}`, { title: titleOf(next.provider_title) })}
          label={`${t('nextClass')} ${hhmm(next.start_at)} ${other(next)}`}
          onPress={() => router.push({ pathname: '/booking/[id]', params: { id: String(next.id) } })}
        />
      ) : (
        <Body sub>{t('noNextClass')}</Body>
      )}

      {today.action_needed.length > 0 && (
        <Animated.View entering={enterFade} layout={layout}>
          <Section title={t('actionNeeded')} count={today.action_needed.length} />
          {today.action_needed.map((b, i) => (
            <ActionItem key={b.id} index={i} b={b} last={i === today.action_needed.length - 1} onDone={reload} />
          ))}
        </Animated.View>
      )}

      {rest.length > 0 && (
        <Animated.View layout={layout}>
          <Section title={t('todayMore')} />
          <View style={{ marginTop: space.xs }}>
            {rest.map((b, i) => (
              <BookingRow key={b.id} index={i + 2} b={b} last={i === rest.length - 1} />
            ))}
          </View>
        </Animated.View>
      )}

      {later.length > 0 && (
        <Animated.View layout={layout}>
          <Section title={t('laterClasses')} />
          <View style={{ marginTop: space.xs }}>
            {later.map((b, i) => (
              <BookingRow key={b.id} index={i + 3} b={b} showDay last={i === later.length - 1} />
            ))}
          </View>
        </Animated.View>
      )}

      {/* asking for notifications matters, but less than the next class or a waiting answer */}
      <PushPrompt />
    </Screen>
  );
}

type T = ReturnType<typeof useI18n>['t'];

/** "11 月 24 日 星期二" from "2026-11-24". */
function longDate(date: string, weekdays: string[], t: T) {
  const [y, m, d] = date.split('-').map(Number);
  const w = weekdays[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return t('dateLong', { m, d, w });
}

/** How far away the next class is, in the words people use ("83 分鐘後"). */
function nextLabel(b: Booking, t: T, day: (iso: string) => string) {
  const days = daysFromToday(b.start_at);
  if (days === 0) {
    const mins = Math.round((Date.parse(b.start_at) - Date.now()) / 60000);
    if (mins <= 0) return t('nextNow');
    if (mins <= 90) return t('nextIn', { n: mins });
    return t('nextInHours', { n: Math.round(mins / 60) });
  }
  if (days === 1) return t('nextTomorrow');
  return t('nextOn', { day: day(b.start_at) });
}
