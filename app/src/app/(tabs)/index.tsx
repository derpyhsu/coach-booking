import { router } from 'expo-router';

import { BookingCard } from '@/components/booking-card';
import { Body, Heading, LoadError, Screen, Skeleton, StateView, Title } from '@/components/kit';
import { api, type Pairing, type Template, type Today } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useMe } from '@/lib/session';
import { dayLabel } from '@/lib/time';
import { useLoad } from '@/lib/use-load';

// The home screen for both roles: what needs me, today's classes, the next one.
export default function TodayScreen() {
  const me = useMe();
  const { t, weekdays, locale } = useI18n();
  const { data, error, loading, reload } = useLoad(async () => {
    // also check set-up, so a new user gets a first step instead of a blank page
    const [today, setup] = await Promise.all([
      api<Today>('GET', '/v1/today'),
      me.role === 'provider' ? api<Template[]>('GET', '/v1/provider/templates') : api<Pairing[]>('GET', '/v1/pairings'),
    ]);
    return { today, needsSetup: setup.length === 0 };
  });

  const header = (
    <>
      <Title>{data ? dayLabel(`${data.today.date}T12:00:00+08:00`, weekdays, locale) : t('tabToday')}</Title>
      <Body sub>{me.display_name}</Body>
    </>
  );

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
        <Skeleton rows={3} />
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
            onAction={() => router.navigate('/settings')}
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

  return (
    <Screen>
      {header}
      {today.action_needed.length > 0 && (
        <>
          <Heading>{t('actionNeeded')}</Heading>
          {today.action_needed.map((b) => (
            <BookingCard key={b.id} b={b} />
          ))}
        </>
      )}
      <Heading>{t('todayClasses')}</Heading>
      {today.today.length === 0 ? <Body sub>{t('noClassesToday')}</Body> : today.today.map((b) => <BookingCard key={b.id} b={b} />)}
      <Heading>{t('nextClass')}</Heading>
      {today.next ? <BookingCard b={today.next} /> : <Body sub>{t('noNextClass')}</Body>}
    </Screen>
  );
}
