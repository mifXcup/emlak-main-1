import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../app/theme';
import { tr } from '../../app/translations';
import { useUserData, signOut } from '../../hooks/useUserData';

// ─── Rol etiketleri ───────────────────────────────────────────────────────────
const ROLE_LABELS: Record<string, string> = {
  agent:    tr.users.agent,
  landlord: tr.users.landlord,
  tenant:   tr.users.tenant,
};

// ─── Rol bazlı hızlı erişim linkleri ─────────────────────────────────────────
interface QuickLink {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  route: string;
}

const QUICK_LINKS: Record<string, QuickLink | null> = {
  agent:    { icon: 'construct-outline', label: 'Mülk Arızaları', route: '/agent/maintenance' },
  landlord: null,
  tenant:   { icon: 'home-outline', label: 'Evime Dön', route: '/tenant/dashboard' },
};

// ─── Baş harfleri al ─────────────────────────────────────────────────────────
const getInitials = (name: string): string =>
  name
    ?.split(' ')
    .map(w => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase() || '?';

// ═══════════════════════════════════════════════════════════════════════════════
// SHARED SETTINGS SCREEN
// Tüm roller bu bileşeni kullanır. Rol farkları:
//   - Rol etiketi (Emlakçı / Ev Sahibi / Kiracı)
//   - Hızlı erişim linki (agent → bakım, tenant → ev, landlord → yok)
// ═══════════════════════════════════════════════════════════════════════════════
export default function SettingsScreen() {
  const { userData } = useUserData();
  const role = userData?.role ?? 'tenant';
  const quickLink = QUICK_LINKS[role] ?? null;

  const handleLogout = () => {
    Alert.alert(tr.auth.logout, tr.auth.logoutConfirm, [
      { text: tr.auth.cancel, style: 'cancel' },
      {
        text: tr.auth.logout,
        style: 'destructive',
        onPress: async () => {
          await signOut();
          await AsyncStorage.clear();
          router.replace('/');
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Profil</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Avatar Kartı */}
        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {getInitials(userData?.full_name || '')}
            </Text>
          </View>
          <Text style={styles.fullName}>{userData?.full_name || '—'}</Text>
          <Text style={styles.username}>{userData?.email || '—'}</Text>
          <View style={styles.roleBadge}>
            <Text style={styles.roleText}>{ROLE_LABELS[role] ?? role}</Text>
          </View>
        </View>

        {/* Bilgi Satırları */}
        <View style={styles.infoSection}>
          {[
            { label: 'Ad Soyad', value: userData?.full_name },
            { label: 'E-posta', value: userData?.email },
            { label: 'Rol', value: ROLE_LABELS[role] ?? role },
          ].map((row, idx, arr) => (
            <View
              key={row.label}
              style={[styles.infoRow, idx === arr.length - 1 && styles.infoRowLast]}
            >
              <Text style={styles.infoLabel}>{row.label}</Text>
              <Text style={styles.infoValue}>{row.value || '—'}</Text>
            </View>
          ))}
        </View>

        {/* Rol bazlı hızlı erişim */}
        {quickLink && (
          <TouchableOpacity
            style={styles.quickLinkButton}
            onPress={() => router.push(quickLink.route as any)}
            accessibilityLabel={quickLink.label}
          >
            <Ionicons name={quickLink.icon} size={20} color={theme.colors.primary} />
            <Text style={styles.quickLinkText}>{quickLink.label}</Text>
            <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} />
          </TouchableOpacity>
        )}

        {/* Çıkış Butonu */}
        <TouchableOpacity
          style={styles.logoutButton}
          onPress={handleLogout}
          activeOpacity={0.85}
          accessibilityLabel={tr.auth.logout}
        >
          <Ionicons name="log-out-outline" size={20} color={theme.colors.textInverse} />
          <Text style={styles.logoutText}>{tr.auth.logout}</Text>
        </TouchableOpacity>

        <Text style={styles.versionText}>{tr.settings.version} 1.0.0</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },

  header: {
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    backgroundColor: theme.colors.background,
  },
  headerTitle: {
    fontSize: theme.fontSize.xxl,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
  },

  scrollContent: {
    padding: theme.spacing.xl,
    paddingBottom: 120,
  },

  // Profil kartı
  profileCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing.xxl,
    alignItems: 'center',
    marginBottom: theme.spacing.xl,
    ...theme.shadows.md,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: theme.colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  avatarText: {
    fontSize: theme.fontSize.xl,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textInverse,
  },
  fullName: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing.xs,
  },
  username: {
    fontSize: theme.fontSize.md,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing.md,
  },
  roleBadge: {
    backgroundColor: theme.colors.primaryLight,
    borderColor: theme.colors.primary,
    borderWidth: 1,
    borderRadius: theme.borderRadius.round,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
  },
  roleText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.primary,
    fontWeight: theme.fontWeight.semibold,
  },

  // Bilgi satırları
  infoSection: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    marginBottom: theme.spacing.xl,
    ...theme.shadows.sm,
    overflow: 'hidden',
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  infoRowLast: {
    borderBottomWidth: 0,
  },
  infoLabel: {
    fontSize: theme.fontSize.md,
    color: theme.colors.textSecondary,
  },
  infoValue: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.medium,
    color: theme.colors.textPrimary,
  },

  // Hızlı erişim
  quickLinkButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.lg,
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.lg,
    marginBottom: theme.spacing.xl,
    gap: theme.spacing.md,
    ...theme.shadows.sm,
  },
  quickLinkText: {
    flex: 1,
    fontSize: theme.fontSize.base,
    color: theme.colors.primary,
    fontWeight: theme.fontWeight.semibold,
  },

  // Çıkış
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.error,
    borderRadius: theme.borderRadius.lg,
    paddingVertical: theme.spacing.lg,
    marginBottom: theme.spacing.xl,
    ...theme.shadows.sm,
  },
  logoutText: {
    fontSize: theme.fontSize.base,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.textInverse,
  },

  versionText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textMuted,
    textAlign: 'center',
    paddingVertical: theme.spacing.md,
  },
});
