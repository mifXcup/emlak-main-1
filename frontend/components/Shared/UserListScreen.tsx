import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  Alert,
  StatusBar,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../app/theme';
import { tr } from '../../app/translations';
import { supabase } from '../../services/supabase';

type UserRole = 'tenant' | 'landlord';

interface Props {
  role: UserRole;
}

const CONFIG: Record<UserRole, {
  headerTitle: string;
  createRoute: string;
  emptyText: string;
  emptySub: string;
  emptyButtonText: string;
  emptyIcon: keyof typeof Ionicons.glyphMap;
}> = {
  tenant: {
    headerTitle: tr.users.tenant,
    createRoute: '/agent/create-user?type=tenant',
    emptyText: tr.properties.noTenants,
    emptySub: tr.users.noTenantsSub,
    emptyButtonText: tr.users.addTenant,
    emptyIcon: 'person-outline',
  },
  landlord: {
    headerTitle: tr.users.landlord,
    createRoute: '/agent/create-user?type=landlord',
    emptyText: tr.users.noLandlords,
    emptySub: tr.users.noLandlordsSub,
    emptyButtonText: tr.users.addLandlord,
    emptyIcon: 'people-outline',
  },
};

/**
 * Kiracı ve Ev Sahibi listeleri için ortak ekran.
 * Tek fark: supabase filtresi ve başlık metinleri.
 */
export default function UserListScreen({ role }: Props) {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [users, setUsers] = useState<any[]>([]);

  const cfg = CONFIG[role];

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('role', role);

      if (error) throw error;
      setUsers(data || []);
    } catch (error) {
      console.error(`Load ${role}s error:`, error);
      Alert.alert(tr.common.error, tr.errors.loadFailed);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    loadUsers();
  };

  const renderUser = ({ item }: { item: any }) => (
    <View style={styles.userCard}>
      <View style={styles.userIcon}>
        <Ionicons name="person" size={24} color={theme.colors.primary} />
      </View>
      <View style={styles.userInfo}>
        <Text style={styles.userName}>{item.full_name}</Text>
        <Text style={styles.userUsername}>@{item.username}</Text>
        {item.phone && (
          <View style={styles.phoneRow}>
            <Ionicons name="call-outline" size={14} color={theme.colors.textMuted} />
            <Text style={styles.userPhone}>{item.phone}</Text>
          </View>
        )}
        {/* Kiracıya özel: atanmış mülk adresi */}
        {role === 'tenant' && item.property_address && (
          <View style={styles.propertyRow}>
            <View style={[styles.propertyDot, { backgroundColor: theme.colors.success }]} />
            <Ionicons name="home-outline" size={14} color={theme.colors.success} />
            <Text style={styles.propertyText}>{item.property_address}</Text>
          </View>
        )}
      </View>
      <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor={theme.colors.primary} />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.textInverse} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{cfg.headerTitle}</Text>
        <TouchableOpacity
          onPress={() => router.push(cfg.createRoute as any)}
          style={styles.addButton}
        >
          <Ionicons name="add" size={24} color={theme.colors.textInverse} />
        </TouchableOpacity>
      </View>

      {users.length === 0 ? (
        <View style={styles.emptyContainer}>
          <View style={styles.emptyIcon}>
            <Ionicons name={cfg.emptyIcon} size={48} color={theme.colors.textMuted} />
          </View>
          <Text style={styles.emptyText}>{cfg.emptyText}</Text>
          <Text style={styles.emptySubtext}>{cfg.emptySub}</Text>
          <TouchableOpacity
            style={styles.emptyButton}
            onPress={() => router.push(cfg.createRoute as any)}
          >
            <Ionicons name="add" size={20} color={theme.colors.textInverse} />
            <Text style={styles.emptyButtonText}>{cfg.emptyButtonText}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={users}
          renderItem={renderUser}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={theme.colors.primary}
            />
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.colors.background },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.lg,
    backgroundColor: theme.colors.primary,
  },
  backButton: { padding: theme.spacing.xs },
  addButton: { padding: theme.spacing.xs },
  headerTitle: { fontSize: theme.fontSize.lg, fontWeight: theme.fontWeight.bold, color: theme.colors.textInverse },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  emptyIcon: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: theme.colors.surface2,
    justifyContent: 'center', alignItems: 'center', marginBottom: 16,
  },
  emptyText: { fontSize: theme.fontSize.lg, fontWeight: theme.fontWeight.semibold, color: theme.colors.textPrimary, marginBottom: 4 },
  emptySubtext: { fontSize: theme.fontSize.md, color: theme.colors.textSecondary, marginBottom: 24 },
  emptyButton: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: theme.colors.primary, borderRadius: theme.borderRadius.md,
    paddingVertical: 12, paddingHorizontal: 20, gap: 8,
  },
  emptyButtonText: { color: theme.colors.textInverse, fontSize: theme.fontSize.base, fontWeight: theme.fontWeight.semibold },
  listContent: { padding: theme.spacing.lg },
  userCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.lg, marginBottom: 12,
    borderWidth: 1, borderColor: theme.colors.border,
    ...theme.shadows.sm,
  },
  userIcon: {
    width: 48, height: 48, borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.primaryLight,
    justifyContent: 'center', alignItems: 'center', marginRight: 14,
  },
  userInfo: { flex: 1 },
  userName: { fontSize: theme.fontSize.base, fontWeight: theme.fontWeight.semibold, color: theme.colors.textPrimary, marginBottom: 2 },
  userUsername: { fontSize: theme.fontSize.sm, color: theme.colors.textSecondary, marginBottom: 4 },
  phoneRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 4 },
  userPhone: { fontSize: theme.fontSize.sm, color: theme.colors.textMuted },
  propertyRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  propertyDot: { width: 6, height: 6, borderRadius: 3 },
  propertyText: { fontSize: theme.fontSize.xs, color: theme.colors.successText, fontWeight: theme.fontWeight.medium },
});
