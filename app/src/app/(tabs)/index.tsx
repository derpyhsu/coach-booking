import { BookingCard } from '@/components/booking-card';
import { Body, Button, ErrorText, Heading, Loading, Screen, Title } from '@/components/kit';
import { api, type Today } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useMe } from '@/lib/session';
import { dayLabel } from '@/lib/time';
import { useLoad } from '@/lib/use-load';

// The home screen for both roles: what needs me, today's classes, the next one.
export default function TodayScreen() {
  const me = useMe();
  const { t, weekdays, locale, errorText } = useI18n();
  const { data, error, loading, reload } = useLoad(() => api<Today>('GET', '/v1/today'));

  return (
    <Screen>
      <Title>{data ? dayLabel(`${data.date}T12:00:00+08:00`, weekdays, locale) : t('tabToday')}</Title>
      <Body sub>{me.display_name}</Body>
      {error ? (
        <>
          <ErrorText>{errorText(error)}</ErrorText>
          <Button label={t('retry')} kind="secondary" onPress={reload} />
        </>
      ) : !data && loading ? (
        <Loading />
      ) : data ? (
        <>
          {data.action_needed.length > 0 && (
            <>
              <Heading>{t('actionNeeded')}</Heading>
              {data.action_needed.map((b) => (
                <BookingCard key={b.id} b={b} />
              ))}
            </>
          )}
          <Heading>{t('todayClasses')}</Heading>
          {data.today.length === 0 ? <Body sub>{t('noClassesToday')}</Body> : data.today.map((b) => <BookingCard key={b.id} b={b} />)}
          <Heading>{t('nextClass')}</Heading>
          {data.next ? <BookingCard b={data.next} /> : <Body sub>{t('noNextClass')}</Body>}
        </>
      ) : null}
    </Screen>
  );
}
