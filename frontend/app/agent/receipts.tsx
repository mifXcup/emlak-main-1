import React, { useEffect, useState } from 'react';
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
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { theme, badgeStyles } from '../theme';
import { tr } from '../translations';
import { supabase } from '../../services/supabase';

type FilterType = 'all' | 'pending' | 'approved' | 'rejected';

export default function ReceiptsListScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [receipts, setReceipts] = useState<any[]>([]);
  const [filter, setFilter] = useState<FilterType>('pending');
  const [userRole, setUserRole] = useState<string>('agent');

  useEffect(() => {
    loadReceipts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  const loadReceipts = async () => {
    try {
      const userStr = await AsyncStorage.getItem('user_data');
      if (!userStr) throw new Error(tr.auth.enterBoth);
      const user = JSON.parse(userStr);
      setUserRole(user.role);

      let propertiesQuery = supabase.from('properties').select('id,address,city,district');
      if (user.role === 'agent' || user.role === 'employee') propertiesQuery = propertiesQuery.eq('agent_id', user.id);
      if (user.role === 'landlord') propertiesQuery = propertiesQuery.eq('landlord_id', user.id);
      if (user.role === 'tenant')   propertiesQuery = propertiesQuery.eq('tenant_id', user.id);

      const { data: properties, error: propertyErr } = await propertiesQuery;
      if (propertyErr) throw propertyErr;

      const propertyIds = (properties || []).map((p: any) => p.id);
      if (propertyIds.length === 0) {
        setReceipts([]);
        return;
      }

      const propertyMap = new Map(
        (properties || []).map((p: any) => [p.id, `${p.address}, ${p.city}/${p.district}`])
      );

      let query = supabase
        .from('receipts')
        .select('*')
        .in('property_id', propertyIds)
        .order('created_at', { ascending: false });

      if (filter !== 'all') query = query.eq('status', filter);

      const { data, error } = await query;
      if (error) throw error;

      const enriched = (data || []).map((item: any) => ({
        ...item,
        property_address: propertyMap.get(item.property_id) || tr.receipts.unknownProperty,
      }));

      setReceipts(enriched);
    } catch {
      Alert.alert(tr.common.error, tr.errors.loadFailed);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    loadReceipts();
  };

  // Sadece agent ve landlord onaylayabilir/reddedebilir
  const canReview = userRole === 'agent' || userRole === 'employee' || userRole === 'landlord';

  const handleUpdateStatus = async (receiptId: string, status: 'approved' | 'rejected') => {
    const title = status === 'approved' ? tr.receipts.approve : tr.receipts.reject;
    const message = status === 'approved' ? tr.receipts.approveConfirm : tr.receipts.rejectConfirm;

    Alert.alert(title, message, [
      { text: tr.common.cancel, style: 'cancel' },
      {
        text: title,
        onPress: async () => {
          try {
            const userStr = await AsyncStorage.getItem('user_data');
            if (!userStr) throw new Error(tr.auth.enterBoth);
            const user = JSON.parse(userStr);

            const { error } = await supabase
              .from('receipts')
              .update({
                status,
                reviewed_by: user.id,
                reviewer_name: user.full_name,
                updated_at: new Date().toISOString(),
              })
              .eq('id', receiptId);

            if (error) throw error;

            // Makbuz onaylandıysa takvim etkinliğini "paid" olarak işaretle
            if (status === 'approved') {
              const receipt = receipts.find(r => r.id === receiptId);
              if (receipt) {
                await supabase
                  .from('calendar_events')
                  .update({ status: 'paid' })
                  .eq('property_id', receipt.property_id)
                  .eq('event_type', receipt.receipt_type)
                  .gte('event_date', `${receipt.month}-01`)
                  .lte('event_date', `${receipt.month}-31`);
                // Hata olursa sessiz geç — receipts zaten güncellendi
              }
            }

            Alert.alert(tr.common.success, tr.receipts.receiptUploaded);
            loadReceipts();
          } catch {
            Alert.alert(tr.common.error, tr.errors.saveFailed);
          }
        },
      },
    ]);
  };

  const renderDocument = (item: any) => {
    if (!item.document_url) return null;
    const doc = String(item.document_url);
    const isImage = /\.(jpg|jpeg|png|webp)(\?|$)/i.test(doc);
    if (isImage) {
      return <Image source={{ uri: doc }} style={styles.receiptImage} resizeMode="cover" />;
    }
    return (
      <View style={styles.pdfPlaceholder}>
        <Ionicons name="document-text" size={48} color={theme.colors.textMuted} />
        <Text style={styles.pdfText}>{tr.receipts.pdfDocument}</Text>
      </View>
    );
  };

  const renderReceipt = ({ item }: { item: any }) => {
    const badge = (badgeStyles as any)[item.status] || badgeStyles.pending;
    return (
      <View style={styles.receiptCard}>
        <View style={styles.receiptHeader}>
          <View style={styles.receiptIcon}>
            <Ionicons name="receipt" size={24} color={theme.colors.primary} />
          </View>
          <View style={[styles.statusBadge, { backgroundColor: badge.background, borderColor: badge.border }]}>
            <Text style={[styles.statusText, { color: badge.text }]}>
              {tr.receipts[item.status as keyof typeof tr.receipts] || item.status}
            </Text>
          </View>
        </View>

        <Text style={styles.receiptProperty}>{item.property_address}</Text>
        <Text style={styles.receiptUploader}>{tr.receipts.uploadedBy}: {item.uploader_name}</Text>

        <View style={styles.receiptDetails}>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{tr.receipts.type}:</Text>
            <Text style={styles.detailValue}>
              {tr.receipts[item.receipt_type as keyof typeof tr.receipts] || item.receipt_type}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{tr.receipts.amount}:</Text>
            <Text style={styles.detailValue}>₺{item.amount}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{tr.receipts.month}:</Text>
            <Text style={styles.detailValue}>{item.month}</Text>
          </View>
        </View>

        {item.document_url && <View style={styles.documentPreview}>{renderDocument(item)}</View>}

        {/* Onay/Red butonları sadece agent ve landlord için göster */}
        {canReview && item.status === 'pending' && (
          <View style={styles.actions}>
            <TouchableOpacity
              style={[styles.actionButton, styles.approveButton]}
              onPress={() => handleUpdateStatus(item.id, 'approved')}
            >
              <Ionicons name="checkmark-circle" size={20} color={theme.colors.textInverse} />
              <Text style={styles.actionButtonText}>{tr.receipts.approve}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionButton, styles.rejectButton]}
              onPress={() => handleUpdateStatus(item.id, 'rejected')}
            >
              <Ionicons name="close-circle" size={20} color={theme.colors.textInverse} />
              <Text style={styles.actionButtonText}>{tr.receipts.reject}</Text>
            </TouchableOpacity>
          </View>
        )}

        {item.reviewer_name && (
          <Text style={styles.reviewerText}>
            {tr.receipts.reviewedByLabel}: {item.reviewer_name}
          </Text>
        )}
      </View>
    );
  };

  const FILTERS: { key: FilterType; label: string }[] = [
    { key: 'all',      label: tr.common.all },
    { key: 'pending',  label: tr.receipts.pending ?? 'Beklemede' },
    { key: 'approved', label: tr.receipts.approved ?? 'Onaylandı' },
    { key: 'rejected', label: tr.receipts.rejected ?? 'Reddedildi' },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{tr.receipts.title}</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.filterContainer}>
        {FILTERS.map((f) => (
          <TouchableOpacity
            key={f.key}
            style={[styles.filterButton, filter === f.key && styles.filterButtonActive]}
            onPress={() => setFilter(f.key)}
          >
            <Text style={[styles.filterText, filter === f.key && styles.filterTextActive]}>
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : receipts.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="receipt-outline" size={64} color={theme.colors.textMuted} />
          <Text style={styles.emptyText}>{tr.receipts.noReceipts}</Text>
        </View>
      ) : (
        <FlatList
          data={receipts}
          renderItem={renderReceipt}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={theme.colors.primary} />
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.lg,
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  backButton: { padding: theme.spacing.xs },
  headerTitle: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
  },

  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  filterButton: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.borderRadius.round,
    backgroundColor: theme.colors.surface2,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  filterButtonActive: {
    backgroundColor: theme.colors.primaryLight,
    borderColor: theme.colors.primary,
  },
  filterText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    fontWeight: theme.fontWeight.semibold,
  },
  filterTextActive: { color: theme.colors.primary },

  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  emptyText: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
    marginTop: theme.spacing.lg,
  },
  listContent: { padding: theme.spacing.lg },

  receiptCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadows.sm,
  },
  receiptHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  receiptIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: theme.colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statusBadge: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
  },
  statusText: {
    fontSize: theme.fontSize.xs,
    fontWeight: theme.fontWeight.semibold,
    textTransform: 'capitalize',
  },
  receiptProperty: {
    fontSize: theme.fontSize.base,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing.xs,
  },
  receiptUploader: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing.md,
  },
  receiptDetails: { gap: theme.spacing.xs },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between' },
  detailLabel: { fontSize: theme.fontSize.md, color: theme.colors.textMuted },
  detailValue: {
    fontSize: theme.fontSize.md,
    color: theme.colors.textPrimary,
    fontWeight: theme.fontWeight.semibold,
    textTransform: 'capitalize',
  },

  documentPreview: {
    marginTop: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    overflow: 'hidden',
    backgroundColor: theme.colors.surface2,
  },
  receiptImage: { width: '100%', height: 200 },
  pdfPlaceholder: { width: '100%', height: 150, justifyContent: 'center', alignItems: 'center' },
  pdfText: { fontSize: theme.fontSize.sm, color: theme.colors.textMuted, marginTop: theme.spacing.sm },

  actions: { flexDirection: 'row', gap: theme.spacing.md, marginTop: theme.spacing.md },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    gap: theme.spacing.xs,
  },
  approveButton: { backgroundColor: theme.colors.success },
  rejectButton: { backgroundColor: theme.colors.error },
  actionButtonText: {
    color: theme.colors.textInverse,
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.semibold,
  },
  reviewerText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    marginTop: theme.spacing.sm,
    fontStyle: 'italic',
  },
});
