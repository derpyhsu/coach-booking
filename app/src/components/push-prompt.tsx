import { useEffect, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { useI18n } from '@/lib/i18n';
import { dismissPrompt, enablePush, promptDismissed, pushStatus } from '@/lib/push';
import { useMe } from '@/lib/session';

import { Icon, radius, space, TOUCH, type, usePalette } from './kit';
import { enterFade, exitFade, haptic, layout, PressableScale } from './motion';

// On the web preview there is no push; show the card in development anyway
// so the design can be reviewed there.
const previewOnWeb = __DEV__ && Platform.OS === 'web';

/**
 * Asks for notifications in our own words first, and only then lets the
 * system dialog appear (it can be shown just once). "Not now" hides it for
 * good; settings keeps a way back.
 */
export function PushPrompt() {
  const me = useMe();
  const p = usePalette();
  const { t } = useI18n();
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      if (await promptDismissed()) return;
      const s = await pushStatus();
      setShow(s === 'undetermined' || (s === 'unsupported' && previewOnWeb));
    })();
  }, []);

  if (!show) return null;
  const close = () => {
    setShow(false);
    dismissPrompt();
  };
  return (
    <Animated.View
      entering={enterFade}
      exiting={exitFade}
      layout={layout}
      style={{ backgroundColor: p.card, borderRadius: radius.lg - 2, paddingLeft: space.md, paddingRight: space.xs, paddingVertical: space.xs, flexDirection: 'row', alignItems: 'center', gap: space.sm + 2 }}>
      <Icon name={{ ios: 'bell.badge', android: 'notifications_active', web: 'notifications_active' }} color={p.sub} size={22} />
      <View style={{ flex: 1, gap: 2, paddingVertical: space.sm }}>
        <Text style={[type.bodyStrong, { color: p.text }]}>{t('pushPromptTitle')}</Text>
        <Text style={[type.label, { color: p.sub, fontWeight: '400' }]}>
          {me.role === 'provider' ? t('pushPromptBodyProvider') : t('pushPromptBodyClient')}
        </Text>
      </View>
      {/* one quiet row, not a second primary on Today */}
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={t('pushEnable')}
        disabled={busy}
        onPress={async () => {
          setBusy(true);
          try {
            const s = await enablePush();
            if (s === 'granted') haptic.success();
          } catch {
            // registration failed (offline?): it is retried on next start
          } finally {
            setBusy(false);
            close();
          }
        }}
        style={{ minHeight: TOUCH, paddingHorizontal: space.sm, justifyContent: 'center' }}>
        <Text style={[type.bodyStrong, { color: p.text }]}>{t('pushTurnOn')}</Text>
      </PressableScale>
      <PressableScale accessibilityRole="button" accessibilityLabel={t('pushLater')} onPress={close} style={{ width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={{ ios: 'xmark', android: 'close', web: 'close' }} color={p.sub} size={18} />
      </PressableScale>
    </Animated.View>
  );
}
