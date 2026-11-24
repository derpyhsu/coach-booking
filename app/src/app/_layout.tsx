import { BarlowCondensed_700Bold_Italic, BarlowCondensed_800ExtraBold_Italic, useFonts } from '@expo-google-fonts/barlow-condensed';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { I18nProvider, useI18n } from '@/lib/i18n';
import { SessionProvider, useSession } from '@/lib/session';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const scheme = useColorScheme();
  return (
    <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
      <I18nProvider>
        <SessionProvider>
          <Routes />
        </SessionProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}

// Signed out → login. Signed in without a role → onboarding. Otherwise the app.
function Routes() {
  const { state, me } = useSession();
  const { t } = useI18n();
  const [fontsLoaded, fontError] = useFonts({ BarlowCondensed_700Bold_Italic, BarlowCondensed_800ExtraBold_Italic });
  // if the font fails to load, carry on with the system font rather than hang
  const loading = state.status === 'loading' || (!fontsLoaded && !fontError);

  useEffect(() => {
    if (!loading) SplashScreen.hideAsync();
  }, [loading]);

  if (loading) return null;
  const signedIn = state.status === 'signedIn';
  const ready = signedIn && !!me?.role;

  return (
    <Stack screenOptions={{ headerBackTitle: t('back') }}>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="login" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && !ready}>
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={ready}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="booking/[id]" options={{ title: t('bookingDetail') }} />
        <Stack.Screen name="settings" options={{ title: t('accountAndSettings') }} />
      </Stack.Protected>
    </Stack>
  );
}
