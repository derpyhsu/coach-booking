import { useEffect, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { useI18n } from '@/lib/i18n';
import { dismissPrompt, enablePush, promptDismissed, pushStatus } from '@/lib/push';
import { useMe } from '@/lib/session';

import { Button, Icon, radius, space, type, usePalette } from './kit';
import { enterFade, exitFade, haptic, layout } from './motion';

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
      style={{ backgroundColor: p.card, borderRadius: radius.lg - 2, padding: space.md, gap: space.md - 4, borderWidth: 1.5, borderColor: p.accentSoft }}>
      <View style={{ flexDirection: 'row', gap: space.sm + 2, alignItems: 'flex-start' }}>
        <Icon name={{ ios: 'bell.badge', android: 'notifications_active', web: 'notifications_active' }} color={p.accentText} size={22} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.bodyStrong, { color: p.text }]}>{t('pushPromptTitle')}</Text>
          <Text style={[type.label, { color: p.sub, fontWeight: '400' }]}>
            {me.role === 'provider' ? t('pushPromptBodyProvider') : t('pushPromptBodyClient')}
          </Text>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <View style={{ flex: 1 }}>
          <Button label={t('pushLater')} kind="secondary" onPress={close} />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            label={t('pushEnable')}
            busy={busy}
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
          />
        </View>
      </View>
    </Animated.View>
  );
}
