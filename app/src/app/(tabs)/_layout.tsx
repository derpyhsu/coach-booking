import { Tabs } from 'expo-router/js-tabs';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ColorValue } from 'react-native';

import { usePalette } from '@/components/kit';
import { useI18n } from '@/lib/i18n';

function icon(name: SymbolViewProps['name']) {
  return ({ color }: { color: ColorValue }) => <SymbolView name={name} tintColor={color as string} size={24} />;
}

export default function TabsLayout() {
  const { t } = useI18n();
  const p = usePalette();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: p.primary,
        tabBarInactiveTintColor: p.sub,
        tabBarStyle: { backgroundColor: p.card, borderTopColor: p.border },
      }}>
      <Tabs.Screen
        name="index"
        options={{ title: t('tabToday'), tabBarIcon: icon({ ios: 'sun.max', android: 'today', web: 'today' }) }}
      />
      <Tabs.Screen
        name="schedule"
        options={{ title: t('tabSchedule'), tabBarIcon: icon({ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }) }}
      />
      <Tabs.Screen
        name="people"
        options={{ title: t('tabPeople'), tabBarIcon: icon({ ios: 'person.2', android: 'group', web: 'group' }) }}
      />
      <Tabs.Screen
        name="settings"
        options={{ title: t('tabSettings'), tabBarIcon: icon({ ios: 'gearshape', android: 'settings', web: 'settings' }) }}
      />
    </Tabs>
  );
}
