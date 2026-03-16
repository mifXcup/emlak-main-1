import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  ActivityIndicator,
  Alert,
  StatusBar,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { supabase } from '../../services/supabase';
import { theme, badgeStyles } from '../theme';
import { tr } from '../translations';

export default function LandlordArchive() {
  const [loading, setLoading] = useState(true);
  const [receipts, setReceipts] = useState<any[]>([]);
  const [filtered, setFiltered] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'payments' | 'documents'>('payments');
  const [activeFilter, setActiveFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [monthlySummary, setMonthlySummary] = useState({ total: 0, pending: 0 });

  useFocusEffect(
    useCallback(() => {
      loadArchive();
    }, [])
  );

  useEffect(() => {
    let result = receipts;
    if (activeTab === 'documents') result = result.filter((r: any) => r.document_url);
    if (activeFilter !== 'all') result = result.filter((r: any) => r.status === activeFilter);
    if (searchQuery) {
      result = result.filter(
        (r: any) =>
          r.property_address?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          r.uploader_name?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    setFiltered(result);
  }, [receipts, activeFilter, activeTab, searchQuery]);

  const loadArchive = async () => {
    try {
      setLoading(true);
      const userStr = await AsyncStorage.getItem('user_data');
      if (!userStr) return;
      const user = JSON.parse(userStr);

      const { data: properties } = await supabase
        .from('properties')
        .select('id, address, city')
        .eq('landlord_id', user.id);

      if (!properties?.length) {
        setLoading(false);
        return;
      }

      const propertyIds = properties.map((p: any) => p.id);
      const propertyMap = new Map(
        properties.map((p: any) => [p.id, `${p.address}, ${p.city}`])
      );

      const { data: allReceipts } = await supabase
        .from('receipts')
        .select('*')
        .in('property_id', propertyIds)
        .order('created_at', { ascending: false });

      const enriched = (allReceipts || []).map((item: any) => ({
        ...item,
        property_address: propertyMap.get(item.property_id) || item.property_id,
      }));

      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
      const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59).toISOString();

      const thisMonth = enriched.filter(
        (r: any) => r.created_at >= startOfMonth && r.created_at <= endOfMonth
      );
      const monthlyTotal = thisMonth
        .filter((r: any) => r.status === 'approved')
        .reduce((s: number, r: any) => s + (Number(r.amount) || 0), 0);
      const pendingCount = enriched.filter((r: any) => r.status === 'pending').length;

      setMonthlySummary({ total: monthlyTotal, pending: pendingCount });
      setReceipts(enriched);
    } catch (error) {
      console.error('Archive load error:', error);
      Alert.alert(tr.common.error, tr.errors.loadFailed);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (receiptId: string, newStatus: 'approved' | 'rejected') => {
    const label = newStatus === 'approved' ? 'Onayla' : 'Reddet';
    Alert.alert(label, `Bu makbuzu ${label.toLowerCase()}mak istediğinize emin misiniz?`, [
      { text: tr.auth.cancel, style: 'cancel' },
      {
        text: label,
        style: newStatus === 'rejected' ? 'destructive' : 'default',
        onPress: async () => {
          try {
            const { error } = await supabase
              .from('receipts')
              .update({ status: newStatus, updated_at: new Date().toISOString() })
              .eq('id', receiptId);
            if (error) throw error;
            loadArchive();
          } catch (error) {
            Alert.alert(tr.common.error, tr.errors.saveFailed);
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Arşiv</Text>
        <Ionicons name="search-outline" size={24} color={theme.colors.textPrimary} />
      </View>

      {/* Finansal Özet Kartı */}
      <View style={styles.summaryCard}>
        <View>
          <Text style={styles.summaryLabel}>Bu Ay Onaylanan</Text>
          <Text style={styles.summaryAmount}>
            ₺{monthlySummary.total.toLocaleString('tr-TR')}
          </Text>
        </View>
        <View style={styles.pendingBadge}>
          <Text style={styles.pendingText}>{monthlySummary.pending} Bekliyor</Text>
        </View>
      </View>

      {/* Tab Bar */}
      <View style={styles.tabBar}>
        {[
          { key: 'payments', label: 'Ödemeler' },
          { key: 'documents', label: 'Belgeler' },
        ].map((tab) => (
          <TouchableOpacity
            key={tab.key}
            style={[styles.tab, activeTab === tab.key && styles.tabActive]}
            onPress={() => setActiveTab(tab.key as 'payments' | 'documents')}
            accessibilityLabel={tab.label}
          >
            <Text style={[styles.tabText, activeTab === tab.key && styles.tabTextActive]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Arama */}
      <View style={styles.searchContainer}>
        <Ionicons name="search-outline" size={16} color={theme.colors.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Adres veya isim ara..."
          placeholderTextColor={theme.colors.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
          accessibilityLabel="Arama kutusu"
        />
      </View>

      {/* Filter Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {[
          { key: 'all', label: 'Tümü' },
          { key: 'pending', label: 'Bekliyor' },
          { key: 'approved', label: 'Onaylandı' },
          { key: 'rejected', label: 'Reddedildi' },
        ].map((f) => (
          <TouchableOpacity
            key={f.key}
            style={[styles.chip, activeFilter === f.key && styles.chipActive]}
            onPress={() => setActiveFilter(f.key as 'all' | 'pending' | 'approved' | 'rejected')}
            accessibilityLabel={f.label}
          >
            <Text style={[styles.chipText, activeFilter === f.key && styles.chipTextActive]}>
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* List */}
      {loading ? (
        <ActivityIndicator style={styles.activityIndicator} color={theme.colors.primary} />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="folder-open-outline" size={48} color={theme.colors.textMuted} />
              <Text style={styles.emptyText}>Kayıt bulunamadı</Text>
            </View>
          }
          renderItem={({ item }) => {
            const badge = (badgeStyles as any)[item.status] || badgeStyles.pending;
            return (
              <View style={styles.receiptCard}>
                {/* Sol ikon */}
                <View style={styles.receiptIconContainer}>
                  <Ionicons name="receipt-outline" size={22} color={theme.colors.primary} />
                </View>

                {/* İçerik */}
                <View style={styles.receiptContent}>
                  <Text style={styles.receiptMonth}>{item.month || '—'}</Text>
                  <Text style={styles.receiptAddress} numberOfLines={1}>
                    {item.property_address || item.property_id}
                  </Text>
                  <Text style={styles.receiptAmount}>
                    ₺{Number(item.amount || 0).toLocaleString('tr-TR')}
                  </Text>
                </View>

                {/* Durum + aksiyonlar */}
                <View style={styles.receiptRight}>
                  <View
                    style={[
                      styles.statusBadge,
                      { backgroundColor: badge.background, borderColor: badge.border },
                    ]}
                  >
                    <Text style={[styles.statusText, { color: badge.text }]}>
                      {item.status === 'pending'
                        ? 'Bekliyor'
                        : item.status === 'approved'
                        ? 'Onaylandı'
                        : 'Reddedildi'}
                    </Text>
                  </View>
                  {item.status === 'pending' && (
                    <View style={styles.actionRow}>
                      <TouchableOpacity
                        style={styles.approveBtn}
                        onPress={() => handleUpdateStatus(item.id, 'approved')}
                        accessibilityLabel="Onayla"
                      >
                        <Ionicons name="checkmark" size={16} color={theme.colors.success} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.rejectBtn}
                        onPress={() => handleUpdateStatus(item.id, 'rejected')}
                        accessibilityLabel="Reddet"
                      >
                        <Ionicons name="close" size={16} color={theme.colors.error} />
                      </TouchableOpacity>
                    </View>
                  )}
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
  },
  headerTitle: {
    fontSize: theme.fontSize.xxl,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
  },
  summaryCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    margin: theme.spacing.xl,
    backgroundColor: theme.colors.dark,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing.xxl,
    ...theme.shadows.lg,
  },
  summaryLabel: {
    fontSize: theme.fontSize.sm,
    color: 'rgba(255,252,248,0.6)',
    fontWeight: theme.fontWeight.medium,
    marginBottom: theme.spacing.xs,
  },
  summaryAmount: {
    fontSize: theme.fontSize.xxxl,
    color: theme.colors.primary,
    fontWeight: theme.fontWeight.bold,
  },
  pendingBadge: {
    backgroundColor: theme.colors.warningLight,
    borderRadius: theme.borderRadius.round,
    paddingVertical: theme.spacing.xs,
    paddingHorizontal: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.warning,
  },
  pendingText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.warningText,
    fontWeight: theme.fontWeight.semibold,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    paddingHorizontal: theme.spacing.xl,
  },
  tab: {
    flex: 1,
    paddingVertical: theme.spacing.md,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: theme.colors.primary,
  },
  tabText: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.medium,
    color: theme.colors.textMuted,
  },
  tabTextActive: {
    color: theme.colors.primary,
    fontWeight: theme.fontWeight.semibold,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    marginHorizontal: theme.spacing.xl,
    marginTop: theme.spacing.lg,
    marginBottom: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    gap: theme.spacing.sm,
    ...theme.shadows.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: theme.fontSize.md,
    color: theme.colors.textPrimary,
    paddingVertical: 0,
  },
  filterRow: {
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.sm,
    gap: theme.spacing.sm,
  },
  chip: {
    backgroundColor: theme.colors.surface2,
    borderRadius: theme.borderRadius.round,
    paddingVertical: theme.spacing.xs,
    paddingHorizontal: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  chipActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  chipText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    fontWeight: theme.fontWeight.medium,
  },
  chipTextActive: {
    color: theme.colors.textInverse,
    fontWeight: theme.fontWeight.semibold,
  },
  activityIndicator: {
    flex: 1,
  },
  listContent: {
    padding: theme.spacing.xl,
    paddingBottom: 120,
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.xxxl,
    gap: theme.spacing.md,
  },
  emptyText: {
    fontSize: theme.fontSize.base,
    color: theme.colors.textMuted,
    fontWeight: theme.fontWeight.medium,
  },
  receiptCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
    gap: theme.spacing.md,
    ...theme.shadows.sm,
  },
  receiptIconContainer: {
    width: 44,
    height: 44,
    borderRadius: theme.borderRadius.round,
    backgroundColor: theme.colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  receiptContent: {
    flex: 1,
    gap: 2,
  },
  receiptMonth: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    fontWeight: theme.fontWeight.medium,
  },
  receiptAddress: {
    fontSize: theme.fontSize.md,
    color: theme.colors.textPrimary,
    fontWeight: theme.fontWeight.semibold,
  },
  receiptAmount: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.primary,
    fontWeight: theme.fontWeight.bold,
  },
  receiptRight: {
    alignItems: 'flex-end',
    gap: theme.spacing.xs,
  },
  statusBadge: {
    borderWidth: 1,
    borderRadius: theme.borderRadius.sm,
    paddingVertical: 2,
    paddingHorizontal: theme.spacing.xs,
  },
  statusText: {
    fontSize: theme.fontSize.xs,
    fontWeight: theme.fontWeight.semibold,
  },
  actionRow: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
  },
  approveBtn: {
    width: 28,
    height: 28,
    borderRadius: theme.borderRadius.round,
    backgroundColor: theme.colors.successLight,
    borderWidth: 1,
    borderColor: theme.colors.success,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rejectBtn: {
    width: 28,
    height: 28,
    borderRadius: theme.borderRadius.round,
    backgroundColor: theme.colors.errorLight,
    borderWidth: 1,
    borderColor: theme.colors.error,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
