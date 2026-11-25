import { BarlowCondensed_700Bold_Italic, BarlowCondensed_800ExtraBold_Italic, useFonts } from '@expo-google-fonts/barlow-condensed';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { useColorScheme, View } from 'react-native';

import { Intro } from '@/components/motion';
import { darkPalette, lightPalette } from '@/components/kit';

import { I18nProvider, useI18n } from '@/lib/i18n';
import { usePushWiring } from '@/lib/push';
import { SessionProvider, useSession } from '@/lib/session';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const scheme = useColorScheme();
  return (
    <ThemeProvider value={navTheme(scheme === 'dark')}>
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

  const [intro, setIntro] = useState(true);
  usePushWiring(state.status === 'signedIn' && !!me?.role);
  if (loading) return null;
  const signedIn = state.status === 'signedIn';
  const ready = signedIn && !!me?.role;

  return (
    <View style={{ flex: 1 }}>
    <Stack screenOptions={{ headerBackTitle: t('back'), headerShadowVisible: false, headerTitleStyle: { fontWeight: '700' } }}>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="login" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && !ready}>
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={ready}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="booking/[id]" options={{ title: t('bookingDetail') }} />
        <Stack.Screen name="pairing/[id]" options={{ title: '' }} />
        <Stack.Screen name="settings" options={{ title: t('accountAndSettings') }} />
        <Stack.Screen name="hours" options={{ title: t('weeklySlots') }} />
        <Stack.Screen name="feedback/index" options={{ title: t('feedback') }} />
        <Stack.Screen name="feedback/[id]" options={{ title: t('feedbackThread') }} />
        <Stack.Screen name="scan" options={{ title: t('scanTitle'), presentation: 'fullScreenModal', headerTransparent: true, headerTintColor: '#FFFFFF' }} />
        <Stack.Screen name="invite/[code]" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
      {/* the logo plays once on a cold start, over the first screen */}
      {intro ? <Intro onFinish={() => setIntro(false)} /> : null}
    </View>
  );
}

/** Stack headers in our own colours (the default dark header is #121212, off-system). */
function navTheme(dark: boolean) {
  const base = dark ? DarkTheme : DefaultTheme;
  const p = dark ? darkPalette : lightPalette;
  return { ...base, colors: { ...base.colors, background: p.bg, card: p.bg, text: p.text, border: p.border, primary: p.text } };
}
