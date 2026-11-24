import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Button, ErrorText, Field, LoadError, Screen, SkeletonBubbles, radius, space, type, useAction, usePalette } from '@/components/kit';
import { enterItem, haptic } from '@/components/motion';
import { api, type FeedbackThread } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { dayLabel, hhmm } from '@/lib/time';
import { useLoad } from '@/lib/use-load';

/** One feedback thread, as letters: mine on the right, ours on the left. */
export default function FeedbackThreadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const p = usePalette();
  const { t, weekdays, locale, errorText } = useI18n();
  const thread = useLoad(async () => {
    const all = await api<FeedbackThread[]>('GET', '/v1/me/feedback');
    const f = all.find((x) => String(x.id) === id);
    if (!f) throw Object.assign(new Error('feedback_not_found'), { code: 'feedback_not_found' });
    return f;
  }, [id]);
  const [text, setText] = useState('');
  const send = useAction();

  // opening it counts as reading the answer
  useEffect(() => {
    if (thread.data?.unread) api('POST', `/v1/me/feedback/${id}/read`).catch(() => {});
  }, [thread.data, id]);

  if (thread.error) {
    return (
      <Screen underHeader>
        <LoadError error={thread.error} onRetry={thread.reload} />
      </Screen>
    );
  }
  if (!thread.data) {
    return (
      <Screen underHeader>
        <SkeletonBubbles />
      </Screen>
    );
  }

  const footer = (
    <View style={{ gap: space.sm }}>
      <Field
        label={t('feedbackReply')}
        placeholder={t('feedbackReplyPlaceholder')}
        value={text}
        onChangeText={setText}
        multiline
        maxLength={2000}
        style={{ maxHeight: 120, paddingTop: space.sm + 4, textAlignVertical: 'top' }}
      />
      <ErrorText>{send.error ? errorText(send.error) : null}</ErrorText>
      <Button
        label={t('feedbackSend')}
        kind="primary"
        busy={send.busy}
        disabled={!text.trim()}
        onPress={() =>
          send.run(async () => {
            await api('POST', `/v1/me/feedback/${id}/messages`, { message: text.trim() });
            haptic.success();
            setText('');
            await thread.reload();
          })
        }
      />
    </View>
  );

  return (
    <Screen underHeader footer={footer} onRefresh={thread.reload}>
      {thread.data.messages.map((m, i) => {
        const mine = !m.from_team;
        return (
          <Animated.View key={i} entering={enterItem(i)} style={{ alignItems: mine ? 'flex-end' : 'flex-start', gap: space.xs }}>
            <Text style={[type.caption, { color: p.sub }]}>
              {mine ? t('feedbackMe') : t('feedbackTeam')}・{dayLabel(m.created_at, weekdays, locale)} {hhmm(m.created_at)}
            </Text>
            <View
              style={{
                maxWidth: '86%',
                paddingHorizontal: space.md - 2,
                paddingVertical: space.sm + 2,
                borderRadius: radius.lg,
                borderTopRightRadius: mine ? radius.sm - 4 : radius.lg,
                borderTopLeftRadius: mine ? radius.lg : radius.sm - 4,
                backgroundColor: mine ? p.primarySoft : p.card,
                borderWidth: mine ? 0 : 1,
                borderColor: p.border,
              }}>
              <Text style={[type.body, { color: p.text }]}>{m.body}</Text>
            </View>
          </Animated.View>
        );
      })}
    </Screen>
  );
}
