import React, { useEffect } from 'react';
import { View } from 'react-native';
import { Stack, usePathname, useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import AppBottomNav, {
  shouldShowGlobalBottomNav,
} from '../components/Shared/AppBottomNav';
import {
  AppThemeProvider,
  lightTheme,
  useAppTheme,
  useThemeController,
} from './theme';
import { getRootStackOptions } from '../utils/navigationTransitions';
import { isSupabaseConfigured, supabase } from '../services/supabase';

import { usePushNotifications } from '../hooks/usePushNotifications';
import { useUserData } from '../hooks/useUserData';
import { loadPreferencesOnce } from '../hooks/usePreferences';

export default function RootLayout() {
  return (
    <AppThemeProvider>
      <RootNavigator />
    </AppThemeProvider>
  );
}

function RootNavigator() {
  const { userData } = useUserData();
  const theme = useAppTheme();
  const { isReady, resolvedTheme, setBrandOverride } = useThemeController();
  usePushNotifications(userData?.id);

  useEffect(() => {
    const shouldUseBrand =
      userData?.role === 'tenant' || userData?.role === 'landlord';

    if (shouldUseBrand && userData?.effectiveBrand?.primary) {
      setBrandOverride({
        primary: userData.effectiveBrand.primary,
        secondary: userData.effectiveBrand.secondary,
      });
      return;
    }

    setBrandOverride(null);
  }, [
    setBrandOverride,
    userData?.role,
    userData?.effectiveBrand?.primary,
    userData?.effectiveBrand?.secondary,
  ]);

  useEffect(() => {
    loadPreferencesOnce();
  }, []);

  const pathname = usePathname();
  const router = useRouter();
  const showGlobalNav = shouldShowGlobalBottomNav(pathname);
  const bottomPadding = showGlobalNav ? 60 : 0;

  useEffect(() => {
    if (!isSupabaseConfigured) {
      return;
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event !== 'SIGNED_OUT') {
        return;
      }

      if (pathname === '/' || pathname === '/login' || pathname === '/set-password') {
        return;
      }

      router.replace('/login' as any);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [pathname, router]);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      return;
    }

    const handleDeepLink = async (url: string) => {
      if (!url.includes('auth/callback')) {
        return;
      }

      const parsed = Linking.parse(url);
      const token_hash = parsed.queryParams?.token_hash as string | undefined;
      const type = parsed.queryParams?.type as string | undefined;

      if (token_hash && type) {
        const { error } = await supabase.auth.verifyOtp({ token_hash, type: type as any });
        if (!error) {
          router.replace('/set-password' as any);
        }
      }
    };

    Linking.getInitialURL().then((url) => {
      if (url) {
        handleDeepLink(url);
      }
    });

    const sub = Linking.addEventListener('url', ({ url }) => handleDeepLink(url));
    return () => sub.remove();
  }, [router]);

  if (!isReady) {
    return (
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: lightTheme.colors.background }} />
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <View style={{ flex: 1, paddingBottom: bottomPadding }}>
        <Stack
          key={resolvedTheme}
          screenOptions={({ route }) => getRootStackOptions(theme, route.name)}
        />
      </View>
      <AppBottomNav />
    </GestureHandlerRootView>
  );
}
