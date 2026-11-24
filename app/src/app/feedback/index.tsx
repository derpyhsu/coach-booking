import { router } from 'expo-router';
import { Platform, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useState } from 'react';

import { Body, Button, Card, ErrorText, Field, ListRow, LoadError, Notice, Screen, Section, SkeletonRows, space, type, useAction, usePalette } from '@/components/kit';
import { enterItem, haptic, layout } from '@/components/motion';
import { api, type FeedbackThread } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { dayLabel } from '@/lib/time';
import { useLoad } from '@/lib/use-load';

/**
 * The feedback inbox: write to us at the top, earlier letters below, each
 * marked "replied" or "waiting". A new reply has an orange dot.
 */
export default function FeedbackScreen() {
  const { t, errorText } = useI18n();
  const list = useLoad(() => api<FeedbackThread[]>('GET', '/v1/me/feedback'));
  const [text, setText] = useState('');
  const [sent, setSent] = useState(false);
  const send = useAction();

  return (
    <Screen underHeader onRefresh={list.reload}>
      <Body sub>{t('feedbackIntro')}</Body>
      <Card>
        <Field
          label={t('feedbackNew')}
          placeholder={t('feedbackPlaceholder')}
          value={text}
          onChangeText={(v) => (setText(v), setSent(false))}
          multiline
          maxLength={2000}
          style={{ minHeight: 112, paddingTop: space.sm + 4, textAlignVertical: 'top' }}
        />
        <ErrorText>{send.error ? errorText(send.error) : null}</ErrorText>
        {sent ? <Notice>{t('feedbackSent')}</Notice> : null}
        <Button
          label={t('feedbackSend')}
          kind="accent"
          busy={send.busy}
          disabled={!text.trim()}
          onPress={() =>
            send.run(async () => {
              await api('POST', '/v1/me/feedback', { message: text.trim(), platform: Platform.OS });
              haptic.success();
              setText('');
              setSent(true);
              await list.reload();
            })
          }
        />
      </Card>

      <Section title={t('feedbackMine')} count={list.data?.length || undefined} />
      {list.error ? (
        <LoadError error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <SkeletonRows rows={2} />
      ) : list.data.length === 0 ? (
        <Body sub>{t('feedbackNone')}</Body>
      ) : (
        <View>
          {list.data.map((f, i) => (
            <ThreadRow key={f.id} f={f} index={i} last={i === list.data!.length - 1} />
          ))}
        </View>
      )}
    </Screen>
  );
}

function ThreadRow({ f, index, last }: { f: FeedbackThread; index: number; last: boolean }) {
  const p = usePalette();
  const { t, weekdays, locale } = useI18n();
  const first = f.messages[0]?.body ?? '';
  const replied = f.messages.some((m) => m.from_team);
  return (
    <Animated.View entering={enterItem(index)} layout={layout}>
      <ListRow last={last} label={first} onPress={() => router.push({ pathname: '/feedback/[id]', params: { id: String(f.id) } })}>
        <View style={{ width: 8 }}>{f.unread ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: p.accent }} /> : null}</View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text numberOfLines={1} style={[type.body, { color: p.text, fontWeight: f.unread ? '700' : '500' }]}>
            {first}
          </Text>
          <Text style={[type.caption, { color: p.sub }]}>
            {dayLabel(f.updated_at, weekdays, locale)}・{t(replied ? 'feedbackReplied' : 'feedbackWaiting')}
          </Text>
        </View>
      </ListRow>
    </Animated.View>
  );
}
