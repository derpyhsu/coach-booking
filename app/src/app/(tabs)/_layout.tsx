import { Tabs } from 'expo-router/js-tabs';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { usePalette } from '@/components/kit';
import { useI18n } from '@/lib/i18n';
import { useMe } from '@/lib/session';

function icon(name: SymbolViewProps['name']) {
  return ({ color }: { color: ColorValue }) => <SymbolView name={name} tintColor={color as string} size={24} />;
}

export default function TabsLayout() {
  const { t } = useI18n();
  const p = usePalette();
  const me = useMe();
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: p.text,
        tabBarInactiveTintColor: p.sub,
        tabBarLabelStyle: { fontSize: 12, lineHeight: 16, fontWeight: '700' },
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
