import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  FlatList,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { theme, badgeStyles } from '../theme';
import { tr } from '../translations';
import { supabase } from '../../services/supabase';

type FilterType = 'all' | 'pending' | 'approved' | 'rejected';

export default function TenantReceiptsScreen() {
  const [loading, setLoading] = useState(true);
  const [receipts, setReceipts] = useState<any[]>([]);
  const [activeFilter, setActiveFilter] = useState<FilterType>('all');

  useFocusEffect(
    useCallback(() => {
      loadReceipts();
    }, [])
  );

  const loadReceipts = async () => {
    setLoading(true);
    try {
      const userStr = await AsyncStorage.getItem('user_data');
      if (!userStr) return;
      const user = JSON.parse(userStr);

      const { data: prop } = await supabase
        .from('properties')
        .select('id')
        .eq('tenant_id', user.id)
        .single();

      if (!prop) {
        setReceipts([]);
        setLoading(false);
        return;
      }

      const { data: recs } = await supabase
        .from('receipts')
        .select('*')
        .eq('property_id', prop.id)
        .order('created_at', { ascending: false });

      setReceipts(recs || []);
    } catch (error) {
      console.error('Load receipts error:', error);
    } finally {
      setLoading(false);
    }
  };

  const filtered = useMemo(() => {
    if (activeFilter === 'all') return receipts;
    return receipts.filter(r => r.status === activeFilter);
  }, [receipts, activeFilter]);

  const FILTERS: { key: FilterType; label: string }[] = [
    { key: 'all',      label: 'Tümü' },
    { key: 'pending',  label: 'Bekliyor' },
    { key: 'approved', label: 'Onaylandı' },
    { key: 'rejected', label: 'Reddedildi' },
  ];

  const statusLabel = (status: string) => {
    if (status === 'pending')  return 'Bekliyor';
    if (status === 'approved') return 'Onaylandı';
    if (status === 'rejected') return 'Reddedildi';
    return status;
  };

  const typeLabel = (type: string) => {
    if (type === 'rent') return 'Kira';
    if (type === 'dues') return 'Aidat';
    return 'Diğer';
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Belgelerim</Text>
        <TouchableOpacity
          style={styles.uploadBtn}
          onPress={() => router.push('/tenant/upload-receipt')}
          accessibilityLabel="Makbuz yükle"
        >
          <Ionicons name="cloud-upload-outline" size={18} color={theme.colors.textInverse} />
          <Text style={styles.uploadBtnText}>Yükle</Text>
        </TouchableOpacity>
      </View>

      {/* Filter Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {FILTERS.map(f => (
          <TouchableOpacity
            key={f.key}
            style={[styles.chip, activeFilter === f.key && styles.chipActive]}
            onPress={() => setActiveFilter(f.key)}
            accessibilityLabel={f.label}
          >
            <Text style={[styles.chipText, activeFilter === f.key && styles.chipTextActive]}>
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {loading ? (
        <ActivityIndicator style={{ flex: 1 }} color={theme.colors.primary} />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="document-outline" size={56} color={theme.colors.textMuted} />
              <Text style={styles.emptyText}>Henüz belge yok</Text>
              <Text style={styles.emptySubtext}>Makbuz yüklemek için yukarıdaki butonu kullanın</Text>
            </View>
          }
          renderItem={({ item }) => {
            const badge = (badgeStyles as any)[item.status] || badgeStyles.pending;
            return (
              <View style={styles.receiptCard}>
                {/* Sol ikon */}
                <View style={styles.receiptIcon}>
                  <Ionicons name="receipt-outline" size={22} color={theme.colors.primary} />
                </View>
                {/* İçerik */}
                <View style={styles.receiptContent}>
                  <Text style={styles.receiptMonth}>{item.month || '—'}</Text>
                  <Text style={styles.receiptAmount}>
                    ₺{Number(item.amount || 0).toLocaleString('tr-TR')}
                  </Text>
                  <View style={styles.typeBadge}>
                    <Text style={styles.typeBadgeText}>{typeLabel(item.receipt_type)}</Text>
                  </View>
                </View>
                {/* Sağ: durum */}
                <View style={[
                  styles.statusBadge,
                  { backgroundColor: badge.background, borderColor: badge.border },
                ]}>
                  <Text style={[styles.statusText, { color: badge.text }]}>
                    {statusLabel(item.status)}
                  </Text>
                </View>
              </View>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  headerTitle: {
    fontSize: theme.fontSize.xxl,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
  },
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.round,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    gap: theme.spacing.sm,
  },
  uploadBtnText: {
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.textInverse,
  },
  filterRow: {
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  chip: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.borderRadius.round,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  chipActive: {
    backgroundColor: theme.colors.primaryLight,
    borderColor: theme.colors.primary,
  },
  chipText: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.textSecondary,
  },
  chipTextActive: {
    color: theme.colors.primary,
  },
  listContent: {
    padding: theme.spacing.xl,
    paddingBottom: 120,
  },
  empty: {
    alignItems: 'center',
    paddingTop: theme.spacing.xxxl * 2,
    gap: theme.spacing.md,
  },
  emptyText: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.textPrimary,
  },
  emptySubtext: {
    fontSize: theme.fontSize.md,
    color: theme.colors.textMuted,
    textAlign: 'center',
  },
  receiptCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    gap: theme.spacing.md,
    ...theme.shadows.sm,
  },
  receiptIcon: {
    width: 44,
    height: 44,
    borderRadius: theme.borderRadius.round,
    backgroundColor: theme.colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  receiptContent: {
    flex: 1,
    gap: theme.spacing.xs,
  },
  receiptMonth: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.textPrimary,
  },
  receiptAmount: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.primary,
  },
  typeBadge: {
    alignSelf: 'flex-start',
    backgroundColor: theme.colors.surface2,
    borderRadius: theme.borderRadius.sm,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
  },
  typeBadgeText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSecondary,
    fontWeight: theme.fontWeight.medium,
  },
  statusBadge: {
    borderWidth: 1,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
  },
  statusText: {
    fontSize: theme.fontSize.xs,
    fontWeight: theme.fontWeight.semibold,
  },
});
