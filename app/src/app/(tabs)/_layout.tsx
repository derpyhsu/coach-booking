import { Tabs } from 'expo-router/js-tabs';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { View, type ColorValue } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { START_SKEW, usePalette } from '@/components/kit';
import { dur, ease, haptic, usePop } from '@/components/motion';
import { useI18n } from '@/lib/i18n';
import { useMe } from '@/lib/session';

function icon(name: SymbolViewProps['name']) {
  return ({ color, focused }: { color: ColorValue; focused: boolean }) => <TabIcon name={name} color={color as string} focused={focused} />;
}

/** The selected tab's icon gives a small hop, with an orange dash underneath. */
function TabIcon({ name, color, focused }: { name: SymbolViewProps['name']; color: string; focused: boolean }) {
  const p = usePalette();
  const pop = usePop(focused);
  const dash = useAnimatedStyle(() => ({ transform: [{ scaleX: withTiming(focused ? 1 : 0, { duration: dur.base, easing: ease }) }] }), [focused]);
  return (
    <View style={{ alignItems: 'center' }}>
      <Animated.View style={focused ? pop : undefined}>
        <SymbolView name={name} tintColor={color} size={24} />
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', top: -10, width: 18, height: 4 }, dash]}>
        <View style={{ flex: 1, borderRadius: 1, backgroundColor: p.accent, transform: [{ skewX: START_SKEW }] }} />
      </Animated.View>
    </View>
  );
}

export default function TabsLayout() {
  const { t } = useI18n();
  const p = usePalette();
  const me = useMe();
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenListeners={{ tabPress: () => haptic.select() }}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: p.text,
        tabBarInactiveTintColor: p.sub,
        tabBarLabelStyle: { fontSize: 11, lineHeight: 15, fontWeight: '700' },
        // tall enough for icon + label, plus the home-indicator / gesture-bar inset
        tabBarStyle: { backgroundColor: p.card, borderTopColor: p.border, height: 64 + insets.bottom, paddingTop: 6, paddingBottom: 6 + insets.bottom },
      }}>
      <Tabs.Screen
        name="index"
        options={{ title: t('tabToday'), tabBarIcon: icon({ ios: 'sun.max', android: 'today', web: 'today' }) }}
      />
      <Tabs.Screen
        name="schedule"
        options={{ title: me.role === 'provider' ? t('tabSchedule') : t('tabBook'), tabBarIcon: icon({ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }) }}
      />
      <Tabs.Screen
        name="people"
        options={{
          title: me.role === 'provider' ? t('tabStudents') : t('tabCoaches'),
          tabBarIcon: icon(me.role === 'provider' ? { ios: 'person.2', android: 'group', web: 'group' } : { ios: 'person', android: 'person', web: 'person' }),
        }}
      />
    </Tabs>
  );
}
