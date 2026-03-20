import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  interpolate,
  Extrapolate,
} from 'react-native-reanimated';
import { theme } from '../../app/theme';
import { tr } from '../../app/translations';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

type Role = 'agent' | 'landlord' | 'tenant';

type NavItem = {
  label: string;
  icon: IconName;
  path: string;
};

const ROLE_NAV_ITEMS: Record<Role, NavItem[]> = {
  agent: [
    { label: 'Ana Sayfa', icon: 'home-outline', path: '/agent/dashboard' },
    { label: 'Mülkler', icon: 'business-outline', path: '/agent/properties' },
    { label: 'Talepler', icon: 'construct-outline', path: '/agent/maintenance' },
    { label: 'Ayarlar', icon: 'settings-outline', path: '/agent/settings' },
  ],
  landlord: [
    { label: 'Ana Sayfa', icon: 'home-outline',      path: '/landlord/dashboard' },
    { label: 'Mülkler',   icon: 'business-outline',  path: '/landlord/properties' },
    { label: 'Talepler',  icon: 'list-outline',       path: '/landlord/requests' },
    { label: 'Profil',    icon: 'person-outline',     path: '/landlord/settings' },
  ],
  tenant: [
    { label: 'Ana Sayfa',  icon: 'home-outline',          path: '/tenant/dashboard' },
    { label: 'Evim',       icon: 'business-outline',      path: '/tenant/property' },
    { label: 'Dökümanlar', icon: 'document-text-outline', path: '/tenant/receipts' },
    { label: 'Profil',     icon: 'person-outline',        path: '/tenant/settings' },
  ],
};

const HIDDEN_FOR_LOCAL_NAV: Record<string, true> = {
  '/agent/tenants': true,
  '/agent/add-tenant': true,
  '/landlord/property-detail': true,
};

function getRole(pathname: string): Role | null {
  if (pathname.startsWith('/agent/')) return 'agent';
  if (pathname.startsWith('/landlord/')) return 'landlord';
  if (pathname.startsWith('/tenant/')) return 'tenant';
  return null;
}

export function shouldShowGlobalBottomNav(pathname: string): boolean {
  const role = getRole(pathname);
  if (!role) return false;
  return !HIDDEN_FOR_LOCAL_NAV[pathname];
}

function matchActivePath(pathname: string, itemPath: string): boolean {
  return pathname === itemPath || pathname.startsWith(`${itemPath}/`);
}

type AnimatedNavButtonProps = {
  active: boolean;
  label: string;
  icon: IconName;
  onPress: () => void;
};

function AnimatedNavButton({ active, label, icon, onPress }: AnimatedNavButtonProps) {
  const scale = useSharedValue(active ? 1 : 0.94);

  useEffect(() => {
    scale.value = withSpring(active ? 1 : 0.94, {
      damping: 14,
      stiffness: 180,
      mass: 0.6,
    });
  }, [active, scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const color = active ? theme.colors.primary : theme.colors.textMuted;

  return (
    <Pressable onPress={onPress} style={styles.navButton}>
      <Animated.View style={[styles.navInner, animatedStyle]}>
        <Ionicons name={active ? (icon.replace('-outline', '') as IconName) : icon} size={22} color={color} />
        <Text style={[styles.navLabel, { color }]}>{label}</Text>
      </Animated.View>
    </Pressable>
  );
}

export default function AppBottomNav() {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const role = getRole(pathname);
  const [fabOpen, setFabOpen] = useState(false);

  // --- ANIMATION VALUES ---
  const fabProgress = useSharedValue(0);

  const toggleFab = () => {
    if (fabOpen) {
      fabProgress.value = withTiming(0, { duration: 250 });
      setTimeout(() => setFabOpen(false), 250);
    } else {
      setFabOpen(true);
      fabProgress.value = withSpring(1, { damping: 12, stiffness: 100 });
    }
  };

  // FAB Animations
  const animatedMainFab = useAnimatedStyle(() => ({
    transform: [{ rotate: `${interpolate(fabProgress.value, [0, 1], [0, 45])}deg` }]
  }));

  const animatedOverlay = useAnimatedStyle(() => ({
    opacity: fabProgress.value,
    pointerEvents: fabProgress.value > 0 ? 'auto' : 'none' as any
  }));

  const animatedLeftBtn = useAnimatedStyle(() => {
    const translateX = interpolate(fabProgress.value, [0, 1], [0, -90], Extrapolate.CLAMP);
    const translateY = interpolate(fabProgress.value, [0, 1], [0, -80], Extrapolate.CLAMP);
    return {
      opacity: fabProgress.value,
      transform: [{ translateX }, { translateY }, { scale: fabProgress.value }],
    };
  });

  const animatedTopBtn = useAnimatedStyle(() => {
    const progress = Math.max(0, fabProgress.value - 0.1) * (1 / 0.9);
    const translateY = interpolate(progress, [0, 1], [0, -130], Extrapolate.CLAMP);
    return {
      opacity: progress,
      transform: [{ translateY }, { scale: progress }],
    };
  });

  const animatedRightBtn = useAnimatedStyle(() => {
    const translateX = interpolate(fabProgress.value, [0, 1], [0, 90], Extrapolate.CLAMP);
    const translateY = interpolate(fabProgress.value, [0, 1], [0, -80], Extrapolate.CLAMP);
    return {
      opacity: fabProgress.value,
      transform: [{ translateX }, { translateY }, { scale: fabProgress.value }],
    };
  });

  if (!role || !shouldShowGlobalBottomNav(pathname)) {
    return null;
  }

  const navItems = ROLE_NAV_ITEMS[role];
  const isAgent = role === 'agent';
  const isTenant = role === 'tenant';
  const hasFab = isAgent || isTenant;

  return (
    <>
      {hasFab && fabOpen && (
        <Animated.View style={[styles.overlay, animatedOverlay]}>
          <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={toggleFab} />
        </Animated.View>
      )}

      <View style={[styles.wrapper, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <View style={styles.navContainer}>
          {hasFab ? (
            <>
              {navItems.slice(0, 2).map((item) => (
                <AnimatedNavButton
                  key={item.path}
                  active={matchActivePath(pathname, item.path)}
                  label={item.label}
                  icon={item.icon}
                  onPress={() => router.replace(item.path as never)}
                />
              ))}

              <View style={styles.fabPlaceholder}>
                <View style={styles.fabWrapper}>
                  {fabOpen && (
                    <View style={styles.radialContainer} pointerEvents="box-none">
                      {isAgent && (
                        <>
                          <Animated.View style={[styles.radialItemContainer, animatedLeftBtn]}>
                            <TouchableOpacity
                              style={styles.radialBtn}
                              onPress={() => { toggleFab(); router.push('/agent/create-user?type=landlord'); }}
                              activeOpacity={0.8}
                            >
                              <MaterialIcons name="person-add" size={24} color={theme.colors.primary} />
                            </TouchableOpacity>
                            <View style={styles.radialLabel}><Text style={styles.radialLabelText}>Ev Sahibi</Text></View>
                          </Animated.View>

                          <Animated.View style={[styles.radialItemContainer, animatedTopBtn]}>
                            <TouchableOpacity
                              style={[styles.radialBtn, { width: 64, height: 64, borderRadius: 32 }]}
                              onPress={() => { toggleFab(); router.push('/agent/create-property'); }}
                              activeOpacity={0.8}
                            >
                              <MaterialIcons name="domain-add" size={28} color={theme.colors.primary} />
                            </TouchableOpacity>
                            <View style={[styles.radialLabel, { marginTop: 8 }]}><Text style={styles.radialLabelText}>Mülk</Text></View>
                          </Animated.View>

                          <Animated.View style={[styles.radialItemContainer, animatedRightBtn]}>
                            <TouchableOpacity
                              style={styles.radialBtn}
                              onPress={() => { toggleFab(); router.push('/agent/create-user?type=tenant'); }}
                              activeOpacity={0.8}
                            >
                              <MaterialIcons name="group-add" size={24} color={theme.colors.primary} />
                            </TouchableOpacity>
                            <View style={styles.radialLabel}><Text style={styles.radialLabelText}>Kiracı</Text></View>
                          </Animated.View>
                        </>
                      )}

                      {isTenant && (
                        <>
                          <Animated.View style={[styles.radialItemContainer, animatedLeftBtn]}>
                            <TouchableOpacity
                              style={styles.radialBtn}
                              onPress={() => { toggleFab(); router.push('/tenant/maintenance-request'); }}
                              activeOpacity={0.8}
                            >
                              <MaterialIcons name="build" size={24} color={theme.colors.primary} />
                            </TouchableOpacity>
                            <View style={styles.radialLabel}><Text style={styles.radialLabelText}>Arıza Bildir</Text></View>
                          </Animated.View>

                          <Animated.View style={[styles.radialItemContainer, animatedRightBtn]}>
                            <TouchableOpacity
                              style={styles.radialBtn}
                              onPress={() => { toggleFab(); router.push('/tenant/upload-receipt'); }}
                              activeOpacity={0.8}
                            >
                              <MaterialIcons name="receipt" size={24} color={theme.colors.primary} />
                            </TouchableOpacity>
                            <View style={styles.radialLabel}><Text style={styles.radialLabelText}>Ödeme Bildir</Text></View>
                          </Animated.View>
                        </>
                      )}
                    </View>
                  )}

                  <TouchableOpacity style={styles.fab} onPress={toggleFab} activeOpacity={0.9}>
                    <Animated.View style={animatedMainFab}>
                      <MaterialIcons name="add" size={32} color="#FFF" />
                    </Animated.View>
                  </TouchableOpacity>
                </View>
              </View>

              {navItems.slice(2).map((item) => (
                <AnimatedNavButton
                  key={item.path}
                  active={matchActivePath(pathname, item.path)}
                  label={item.label}
                  icon={item.icon}
                  onPress={() => router.replace(item.path as never)}
                />
              ))}
            </>
          ) : (
            navItems.map((item) => (
              <AnimatedNavButton
                key={item.path}
                active={matchActivePath(pathname, item.path)}
                label={item.label}
                icon={item.icon}
                onPress={() => router.replace(item.path as never)}
              />
            ))
          )}
        </View>
      </View>
    </>
  );
}

export const GLOBAL_NAV_BASE_HEIGHT = 80;

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 12,
    zIndex: 100,
  },
  navContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(93, 64, 55, 0.1)',
    backgroundColor: 'rgba(255, 252, 248, 0.85)',
    paddingHorizontal: 6,
    paddingVertical: 8,
    ...theme.shadows.lg,
  },
  navButton: {
    flex: 1,
    alignItems: 'center',
  },
  navInner: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    gap: 3,
  },
  navLabel: {
    fontSize: 10,
    fontWeight: '700',
  },
  fabPlaceholder: {
    width: 64,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabWrapper: {
    position: 'absolute',
    bottom: 10,
    alignItems: 'center',
  },
  fab: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: theme.colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: '#FFF',
    ...theme.shadows.md,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 24, 41, 0.5)',
    zIndex: 90,
  },
  radialContainer: {
    position: 'absolute',
    bottom: 40,
    alignItems: 'center',
    justifyContent: 'center',
    width: 0,
    height: 0,
  },
  radialItemContainer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radialBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FFF',
    justifyContent: 'center',
    alignItems: 'center',
    ...theme.shadows.md,
  },
  radialLabel: {
    backgroundColor: 'rgba(15, 24, 41, 0.6)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    marginTop: 6,
  },
  radialLabelText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '700',
  },
});
