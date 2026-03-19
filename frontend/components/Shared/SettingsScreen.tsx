import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  StatusBar,
  TextInput,
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../app/theme';
import { tr } from '../../app/translations';
import { useUserData, signOut } from '../../hooks/useUserData';
import { supabase } from '../../services/supabase';
import { adminCreateUser, adminListUsers } from '../../services/supabaseAdmin';

// ─── Rol etiketleri ───────────────────────────────────────────────────────────
const ROLE_LABELS: Record<string, string> = {
  agent:    tr.users.agent,
  landlord: tr.users.landlord,
  tenant:   tr.users.tenant,
  employee: 'Çalışan',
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
  employee: { icon: 'construct-outline', label: 'Mülk Arızaları', route: '/agent/maintenance' },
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
// ═══════════════════════════════════════════════════════════════════════════════
export default function SettingsScreen() {
  const { userData } = useUserData();
  const role = userData?.role ?? 'tenant';
  const quickLink = QUICK_LINKS[role] ?? null;
  const isAgent = role === 'agent';

  const [activeTab, setActiveTab] = useState<'profile' | 'employees'>('profile');

  // ─── Employee state ───────────────────────────────────────────────
  const [employees, setEmployees] = useState<any[]>([]);
  const [empLoading, setEmpLoading] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [empFullName, setEmpFullName] = useState('');
  const [empEmail, setEmpEmail] = useState('');
  const [empPhone, setEmpPhone] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (isAgent && activeTab === 'employees') {
      loadEmployees();
    }
  }, [activeTab, isAgent]);

  const loadEmployees = async () => {
    setEmpLoading(true);
    try {
      const data = await adminListUsers('employee', userData?.id);
      setEmployees(data);
    } catch (e) {
      Alert.alert(tr.common.error, tr.errors.loadFailed);
    } finally {
      setEmpLoading(false);
    }
  };

  const handleCreateEmployee = async () => {
    if (!empFullName.trim() || !empEmail.trim()) {
      Alert.alert(tr.common.error, 'Ad Soyad ve E-posta zorunludur.');
      return;
    }
    setCreating(true);
    try {
      await adminCreateUser({
        email: empEmail.trim().toLowerCase(),
        password: '1234',
        role: 'employee',
        full_name: empFullName.trim(),
        phone: empPhone.trim() || null,
        created_by: userData?.id || '',
      });
      setEmpFullName('');
      setEmpEmail('');
      setEmpPhone('');
      setShowAddForm(false);
      await loadEmployees();
      Alert.alert(tr.common.success, `Çalışan oluşturuldu.\n${empEmail.trim().toLowerCase()} / Şifre: 1234`);
    } catch (e: any) {
      Alert.alert(tr.common.error, e.message || tr.errors.loadFailed);
    } finally {
      setCreating(false);
    }
  };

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

  // ─── Profile Tab ──────────────────────────────────────────────────
  const renderProfile = () => (
    <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
      {/* Avatar Kartı */}
      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{getInitials(userData?.full_name || '')}</Text>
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
          <View key={row.label} style={[styles.infoRow, idx === arr.length - 1 && styles.infoRowLast]}>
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
      <TouchableOpacity style={styles.logoutButton} onPress={handleLogout} activeOpacity={0.85}>
        <Ionicons name="log-out-outline" size={20} color={theme.colors.textInverse} />
        <Text style={styles.logoutText}>{tr.auth.logout}</Text>
      </TouchableOpacity>

      <Text style={styles.versionText}>{tr.settings.version} 1.0.0</Text>
    </ScrollView>
  );

  // ─── Employees Tab ────────────────────────────────────────────────
  const renderEmployees = () => (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Add Button */}
        <TouchableOpacity
          style={styles.addEmpBtn}
          onPress={() => setShowAddForm(v => !v)}
          activeOpacity={0.8}
        >
          <Ionicons name={showAddForm ? 'close' : 'person-add-outline'} size={20} color={theme.colors.textInverse} />
          <Text style={styles.addEmpBtnText}>{showAddForm ? 'İptal' : 'Çalışan Ekle'}</Text>
        </TouchableOpacity>

        {/* Add Form */}
        {showAddForm && (
          <View style={styles.addFormCard}>
            <Text style={styles.addFormTitle}>Yeni Çalışan</Text>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Ad Soyad *</Text>
              <TextInput
                style={styles.fieldInput}
                placeholder="Örn: Ahmet Yılmaz"
                placeholderTextColor={theme.colors.textMuted}
                value={empFullName}
                onChangeText={setEmpFullName}
                autoFocus
              />
            </View>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>E-posta *</Text>
              <TextInput
                style={styles.fieldInput}
                placeholder="ornek@email.com"
                placeholderTextColor={theme.colors.textMuted}
                value={empEmail}
                onChangeText={setEmpEmail}
                keyboardType="email-address"
                autoCapitalize="none"
              />
              <Text style={styles.fieldHint}>Varsayılan şifre: 1234</Text>
            </View>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Telefon</Text>
              <TextInput
                style={styles.fieldInput}
                placeholder="+90 5XX XXX XX XX"
                placeholderTextColor={theme.colors.textMuted}
                value={empPhone}
                onChangeText={setEmpPhone}
                keyboardType="phone-pad"
              />
            </View>
            <TouchableOpacity
              style={[styles.createEmpBtn, creating && { opacity: 0.6 }]}
              onPress={handleCreateEmployee}
              disabled={creating}
              activeOpacity={0.8}
            >
              {creating ? (
                <ActivityIndicator color={theme.colors.textInverse} />
              ) : (
                <>
                  <Ionicons name="checkmark-circle" size={20} color={theme.colors.textInverse} />
                  <Text style={styles.createEmpBtnText}>Oluştur</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* Employee List */}
        {empLoading ? (
          <ActivityIndicator color={theme.colors.primary} style={{ marginTop: 32 }} />
        ) : employees.length === 0 ? (
          <View style={styles.emptyEmp}>
            <Ionicons name="people-outline" size={48} color={theme.colors.textMuted} />
            <Text style={styles.emptyEmpText}>Henüz çalışan yok</Text>
            <Text style={styles.emptyEmpSub}>Yukarıdan yeni çalışan ekleyebilirsiniz</Text>
          </View>
        ) : (
          employees.map(emp => (
            <View key={emp.id} style={styles.empCard}>
              <View style={styles.empAvatar}>
                <Text style={styles.empAvatarText}>{getInitials(emp.full_name || '')}</Text>
              </View>
              <View style={styles.empInfo}>
                <Text style={styles.empName}>{emp.full_name}</Text>
                <Text style={styles.empEmail}>{emp.email}</Text>
                {emp.phone && (
                  <View style={styles.empPhoneRow}>
                    <Ionicons name="call-outline" size={13} color={theme.colors.textMuted} />
                    <Text style={styles.empPhone}>{emp.phone}</Text>
                  </View>
                )}
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>{isAgent && activeTab === 'employees' ? 'Çalışanlar' : 'Profil'}</Text>
      </View>

      {/* Tabs — sadece agent */}
      {isAgent && (
        <View style={styles.tabBar}>
          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'profile' && styles.tabBtnActive]}
            onPress={() => setActiveTab('profile')}
            activeOpacity={0.8}
          >
            <Ionicons name="person-outline" size={16} color={activeTab === 'profile' ? theme.colors.primary : theme.colors.textMuted} />
            <Text style={[styles.tabBtnText, activeTab === 'profile' && styles.tabBtnTextActive]}>Profil</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'employees' && styles.tabBtnActive]}
            onPress={() => setActiveTab('employees')}
            activeOpacity={0.8}
          >
            <Ionicons name="people-outline" size={16} color={activeTab === 'employees' ? theme.colors.primary : theme.colors.textMuted} />
            <Text style={[styles.tabBtnText, activeTab === 'employees' && styles.tabBtnTextActive]}>Çalışanlar</Text>
          </TouchableOpacity>
        </View>
      )}

      {isAgent && activeTab === 'employees' ? renderEmployees() : renderProfile()}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: theme.colors.background },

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

  // Tab bar
  tabBar: {
    flexDirection: 'row',
    paddingHorizontal: theme.spacing.xl,
    paddingTop: 12,
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    gap: 8,
  },
  tabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: theme.borderRadius.round,
    backgroundColor: theme.colors.surface,
  },
  tabBtnActive: {
    backgroundColor: theme.colors.primaryLight,
  },
  tabBtnText: {
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.textMuted,
  },
  tabBtnTextActive: {
    color: theme.colors.primary,
  },

  scrollContent: { padding: theme.spacing.xl, paddingBottom: 120 },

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
    width: 72, height: 72, borderRadius: 36,
    backgroundColor: theme.colors.primary,
    justifyContent: 'center', alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  avatarText: { fontSize: theme.fontSize.xl, fontWeight: theme.fontWeight.bold, color: theme.colors.textInverse },
  fullName: { fontSize: theme.fontSize.lg, fontWeight: theme.fontWeight.bold, color: theme.colors.textPrimary, marginBottom: theme.spacing.xs },
  username: { fontSize: theme.fontSize.md, color: theme.colors.textSecondary, marginBottom: theme.spacing.md },
  roleBadge: {
    backgroundColor: theme.colors.primaryLight,
    borderColor: theme.colors.primary, borderWidth: 1,
    borderRadius: theme.borderRadius.round,
    paddingHorizontal: theme.spacing.md, paddingVertical: theme.spacing.xs,
  },
  roleText: { fontSize: theme.fontSize.sm, color: theme.colors.primary, fontWeight: theme.fontWeight.semibold },

  // Bilgi satırları
  infoSection: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    marginBottom: theme.spacing.xl,
    ...theme.shadows.sm,
    overflow: 'hidden',
  },
  infoRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: theme.spacing.xl, paddingVertical: theme.spacing.lg,
    borderBottomWidth: 1, borderBottomColor: theme.colors.border,
  },
  infoRowLast: { borderBottomWidth: 0 },
  infoLabel: { fontSize: theme.fontSize.md, color: theme.colors.textSecondary },
  infoValue: { fontSize: theme.fontSize.md, fontWeight: theme.fontWeight.medium, color: theme.colors.textPrimary },

  // Hızlı erişim
  quickLinkButton: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.lg,
    paddingHorizontal: theme.spacing.xl, paddingVertical: theme.spacing.lg,
    marginBottom: theme.spacing.xl, gap: theme.spacing.md,
    ...theme.shadows.sm,
  },
  quickLinkText: { flex: 1, fontSize: theme.fontSize.base, color: theme.colors.primary, fontWeight: theme.fontWeight.semibold },

  // Çıkış
  logoutButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: theme.spacing.sm, backgroundColor: theme.colors.error,
    borderRadius: theme.borderRadius.lg, paddingVertical: theme.spacing.lg,
    marginBottom: theme.spacing.xl, ...theme.shadows.sm,
  },
  logoutText: { fontSize: theme.fontSize.base, fontWeight: theme.fontWeight.semibold, color: theme.colors.textInverse },

  versionText: { fontSize: theme.fontSize.sm, color: theme.colors.textMuted, textAlign: 'center', paddingVertical: theme.spacing.md },

  // Employees tab
  addEmpBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: theme.colors.primary, borderRadius: theme.borderRadius.lg,
    paddingVertical: 14, marginBottom: 16, ...theme.shadows.md,
  },
  addEmpBtnText: { fontSize: 16, fontWeight: '700', color: theme.colors.textInverse },

  addFormCard: {
    backgroundColor: theme.colors.surface, borderRadius: theme.borderRadius.lg,
    padding: 18, borderWidth: 1, borderColor: theme.colors.border,
    marginBottom: 20, ...theme.shadows.sm,
  },
  addFormTitle: { fontSize: 16, fontWeight: '700', color: theme.colors.textPrimary, marginBottom: 16 },

  fieldGroup: { marginBottom: 16 },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: theme.colors.textPrimary, marginBottom: 6 },
  fieldInput: {
    backgroundColor: theme.colors.background, borderWidth: 1, borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.md, paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 15, color: theme.colors.textPrimary,
  },
  fieldHint: { fontSize: 11, color: theme.colors.textMuted, marginTop: 4 },

  createEmpBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: theme.colors.success, borderRadius: theme.borderRadius.md,
    paddingVertical: 14, marginTop: 4,
  },
  createEmpBtnText: { fontSize: 15, fontWeight: '700', color: theme.colors.textInverse },

  emptyEmp: { alignItems: 'center', paddingVertical: 48, gap: 8 },
  emptyEmpText: { fontSize: 16, fontWeight: '600', color: theme.colors.textPrimary },
  emptyEmpSub: { fontSize: 13, color: theme.colors.textSecondary, textAlign: 'center' },

  empCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: theme.colors.surface, borderRadius: theme.borderRadius.lg,
    padding: 14, marginBottom: 10, borderWidth: 1, borderColor: theme.colors.border,
    ...theme.shadows.sm,
  },
  empAvatar: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: theme.colors.primaryLight,
    justifyContent: 'center', alignItems: 'center', marginRight: 12,
  },
  empAvatarText: { fontSize: 15, fontWeight: '700', color: theme.colors.primary },
  empInfo: { flex: 1 },
  empName: { fontSize: 15, fontWeight: '600', color: theme.colors.textPrimary, marginBottom: 2 },
  empEmail: { fontSize: 13, color: theme.colors.textSecondary, marginBottom: 2 },
  empPhoneRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  empPhone: { fontSize: 12, color: theme.colors.textMuted },
});
