import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Stack, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AppBottomNav, {
  GLOBAL_NAV_BASE_HEIGHT,
  shouldShowGlobalBottomNav,
} from '../components/Shared/AppBottomNav';
import { theme } from './theme';

export default function RootLayout() {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const showGlobalNav = shouldShowGlobalBottomNav(pathname);
  const bottomPadding = showGlobalNav ? 60 : 0;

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
