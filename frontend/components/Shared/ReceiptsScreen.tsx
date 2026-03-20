import React, { useEffect, useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, FlatList,
  ActivityIndicator, Alert, StatusBar, RefreshControl, Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { theme, badgeStyles } from '../../app/theme';
import { tr } from '../../app/translations';
import { supabase } from '../../services/supabase';
import { useUserData } from '../../hooks/useUserData';

type ReceiptFilter = 'all' | 'pending' | 'approved' | 'rejected';

export default function ReceiptsScreen() {
  const { userData, loading: userLoading } = useUserData();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [receipts, setReceipts] = useState<any[]>([]);
  const [filter, setFilter] = useState<ReceiptFilter>('pending');

  const userRole = userData?.role || 'tenant';
  const canReview = userRole === 'agent' || userRole === 'employee' || userRole === 'landlord';

  const loadReceipts = async () => {
    if (!userData) return;
    try {
      let propertiesQuery = supabase.from('properties').select('id,address,city,district');
      if (userRole === 'agent' || userRole === 'employee') propertiesQuery = propertiesQuery.eq('agent_id', userData.id);
      else if (userRole === 'landlord') propertiesQuery = propertiesQuery.eq('landlord_id', userData.id);
      else if (userRole === 'tenant') propertiesQuery = propertiesQuery.eq('tenant_id', userData.id);

      const { data: properties, error: pErr } = await propertiesQuery;
      if (pErr) throw pErr;

      const propertyIds = (properties || []).map(p => p.id);
      if (propertyIds.length === 0) {
        setReceipts([]);
        return;
      }

      const propertyMap = new Map((properties || []).map(p => [p.id, `${p.address}, ${p.city}/${p.district}`]));

      let query = supabase
        .from('receipts')
        .select('*')
        .in('property_id', propertyIds)
        .order('created_at', { ascending: false });

      if (filter !== 'all') query = query.eq('status', filter);

      const { data, error } = await query;
      if (error) throw error;

      const enriched = (data || []).map(item => ({
        ...item,
        property_address: propertyMap.get(item.property_id) || tr.receipts.unknownProperty,
      }));
      setReceipts(enriched);
    } catch (err) {
      console.error('Error loading receipts:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (!userLoading && userData) {
      loadReceipts();
    }
  }, [userLoading, userData, filter]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadReceipts();
  };

  const handleUpdateStatus = async (receiptId: string, status: 'approved' | 'rejected') => {
    Alert.alert(tr.receipts.approve, tr.receipts.approveConfirm, [
      { text: tr.common.cancel, style: 'cancel' },
      {
        text: tr.common.ok,
        onPress: async () => {
          try {
            await supabase.from('receipts').update({
              status,
              reviewed_by: userData?.id,
              reviewer_name: userData?.full_name,
              updated_at: new Date().toISOString()
            }).eq('id', receiptId);
            loadReceipts();
          } catch (err) {
            Alert.alert(tr.common.error, 'Güncelleme başarısız');
          }
        }
      }
    ]);
  };

  const renderReceipt = ({ item }: { item: any }) => {
    const badge = (badgeStyles as any)[item.status] || badgeStyles.pending;
    const statusLabel = tr.receipts[item.status as keyof typeof tr.receipts] || item.status;

    return (
      <View style={s.receiptCard}>
        <View style={s.receiptHeader}>
          <View style={s.receiptIcon}><Ionicons name="receipt" size={24} color={theme.colors.primary} /></View>
          <View style={[s.statusBadge, { backgroundColor: badge.background, borderColor: badge.border }]}>
            <Text style={[s.statusText, { color: badge.text }]}>{statusLabel}</Text>
          </View>
        </View>
        <Text style={s.receiptProperty}>{item.property_address}</Text>
        <Text style={s.receiptUploader}>{item.uploader_name} / ₺{item.amount}</Text>
        {item.document_url && <Image source={{ uri: item.document_url }} style={s.receiptImage} resizeMode="cover" />}
        {canReview && item.status === 'pending' && (
          <View style={s.actions}>
            <TouchableOpacity style={[s.actionButton, s.approveButton]} onPress={() => handleUpdateStatus(item.id, 'approved')}>
              <Text style={s.actionText}>{tr.receipts.approve}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.actionButton, s.rejectButton]} onPress={() => handleUpdateStatus(item.id, 'rejected')}>
              <Text style={s.actionText}>{tr.receipts.reject}</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={s.container}>
      <StatusBar barStyle="dark-content" />
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()}><Ionicons name="arrow-back" size={24} /></TouchableOpacity>
        <Text style={s.headerTitle}>{tr.receipts.title}</Text>
        {userRole === 'tenant' ? (
          <TouchableOpacity onPress={() => router.push('/tenant/upload-receipt')}><Ionicons name="add" size={24} /></TouchableOpacity>
        ) : <View style={{width: 24}} />}
      </View>
      <View style={s.filterContainer}>
        {['all', 'pending', 'approved', 'rejected'].map(f => (
          <TouchableOpacity key={f} style={[s.filterButton, filter === f && s.filterButtonActive]} onPress={() => setFilter(f as any)}>
            <Text style={[s.filterText, filter === f && s.filterTextActive]}>{f}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {loading ? <ActivityIndicator style={{flex: 1}} /> : (
        <FlatList
          data={receipts}
          renderItem={renderReceipt}
          contentContainerStyle={{padding: 16}}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadReceipts} />}
        />
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  headerTitle: { fontSize: 18, fontWeight: '700' },
  filterContainer: { flexDirection: 'row', padding: 12, gap: 8, backgroundColor: theme.colors.surface },
  filterButton: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: theme.colors.surface2 },
  filterButtonActive: { backgroundColor: theme.colors.primaryLight },
  filterText: { fontSize: 12 },
  filterTextActive: { color: theme.colors.primary, fontWeight: '600' },
  receiptCard: { backgroundColor: theme.colors.surface, borderRadius: 12, padding: 16, marginBottom: 12, ...theme.shadows.sm },
  receiptHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  receiptIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: theme.colors.primaryLight, justifyContent: 'center', alignItems: 'center' },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4, borderWidth: 1 },
  statusText: { fontSize: 10, fontWeight: '600' },
  receiptProperty: { fontSize: 15, fontWeight: '700', marginBottom: 4 },
  receiptUploader: { fontSize: 13, color: theme.colors.textSecondary, marginBottom: 12 },
  receiptImage: { width: '100%', height: 180, borderRadius: 8, marginBottom: 12 },
  actions: { flexDirection: 'row', gap: 8, borderTopWidth: 1, borderTopColor: theme.colors.border, paddingTop: 12 },
  actionButton: { flex: 1, paddingVertical: 10, borderRadius: 6, alignItems: 'center' },
  approveButton: { backgroundColor: theme.colors.success },
  rejectButton: { backgroundColor: theme.colors.error },
  actionText: { color: theme.colors.textInverse, fontWeight: '600' }
});
