import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Stack, usePathname, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Linking from 'expo-linking';
import AppBottomNav, {
  GLOBAL_NAV_BASE_HEIGHT,
  shouldShowGlobalBottomNav,
} from '../components/Shared/AppBottomNav';
import { theme } from './theme';
import { supabase } from '../services/supabase';

export default function RootLayout() {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const showGlobalNav = shouldShowGlobalBottomNav(pathname);
  const bottomPadding = showGlobalNav ? 60 : 0;

  useEffect(() => {
    const handleDeepLink = async (url: string) => {
      if (!url.includes('auth/callback')) return;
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

    Linking.getInitialURL().then(url => { if (url) handleDeepLink(url); });
    const sub = Linking.addEventListener('url', ({ url }) => handleDeepLink(url));
    return () => sub.remove();
  }, []);

  return (
    <View style={styles.root}>
      <View style={[styles.stackHost, { paddingBottom: bottomPadding }]}> 
        <Stack
          screenOptions={{
            headerShown: false,
            animation: 'slide_from_right',
            contentStyle: { backgroundColor: theme.colors.background },
          }}
        >
          <Stack.Screen name="index" options={{ animation: 'fade' }} />
        </Stack>
      </View>
      <AppBottomNav />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  stackHost: {
    flex: 1,
  },
});
