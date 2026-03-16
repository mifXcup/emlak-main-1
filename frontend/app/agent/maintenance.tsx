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
import { router, usePathname } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { theme, badgeStyles, priorityStyles } from '../theme';
import { tr } from '../translations';
import { supabase } from '../../services/supabase';

export default function MaintenanceListScreen() {
  const pathname = usePathname();
  const [loading, setLoading] = useState(true);

  const goBack = () => {
    if (pathname.includes('/agent/')) {
      router.replace('/agent/dashboard');
    } else if (pathname.includes('/landlord/')) {
      router.replace('/landlord/dashboard');
    } else if (pathname.includes('/tenant/')) {
      router.replace('/tenant/dashboard');
    } else {
      if (router.canGoBack()) router.back();
      else router.replace('/');
    }
  };
  const [refreshing, setRefreshing] = useState(false);
  const [requests, setRequests] = useState<any[]>([]);
  const [filter, setFilter] = useState<'all' | 'pending' | 'in_progress' | 'completed'>('pending');

  useEffect(() => {
    loadRequests();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  const loadRequests = async () => {
    try {
      const userStr = await AsyncStorage.getItem('user_data');
      if (!userStr) throw new Error('Oturum bulunamadı');
      const user = JSON.parse(userStr);

      let propertiesQuery = supabase.from('properties').select('id,address,city,district');
      if (user.role === 'agent') propertiesQuery = propertiesQuery.eq('agent_id', user.id);
      if (user.role === 'landlord') propertiesQuery = propertiesQuery.eq('landlord_id', user.id);
      if (user.role === 'tenant') propertiesQuery = propertiesQuery.eq('tenant_id', user.id);

      const { data: properties, error: propertyErr } = await propertiesQuery;
      if (propertyErr) throw propertyErr;

      const propertyIds = (properties || []).map((p: any) => p.id);
      if (propertyIds.length === 0) {
        setRequests([]);
        return;
      }

      const propertyMap = new Map((properties || []).map((p: any) => [p.id, `${p.address}, ${p.city}/${p.district}`]));

      let query = supabase
        .from('maintenance_requests')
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

      setRequests(enriched);
    } catch (error: any) {
      console.error('Load requests error:', error);
      Alert.alert(tr.common.error, error?.message || 'Bakım talepleri yüklenemedi');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    loadRequests();
  };

  const handleUpdateStatus = async (requestId: string, status: string) => {
    try {
      const { error } = await supabase
        .from('maintenance_requests')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', requestId);

      if (error) throw error;

      Alert.alert(tr.common.success, 'Durum güncellendi');
      loadRequests();
    } catch (error: any) {
      Alert.alert(tr.common.error, error?.message || 'Durum güncellenemedi');
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed': return { label: 'Tamamlandı', style: badgeStyles.completed };
      case 'in_progress': return { label: 'Devam Ediyor', style: badgeStyles.in_progress };
      case 'pending': return { label: 'Beklemede', style: badgeStyles.pending };
      case 'rejected': return { label: 'Reddedildi', style: badgeStyles.rejected };
      default: return { label: status, style: badgeStyles.pending };
    }
  };

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'high': return { label: 'Yüksek', style: priorityStyles.high };
      case 'medium': return { label: 'Orta', style: priorityStyles.medium };
      case 'low': return { label: 'Düşük', style: priorityStyles.low };
      default: return { label: priority, style: priorityStyles.medium };
    }
  };

  const filters = [
    { key: 'all', label: tr.common.all },
    { key: 'pending', label: tr.maintenance.pending },
    { key: 'in_progress', label: tr.maintenance.inProgress },
    { key: 'completed', label: tr.maintenance.completed },
  ];

  const renderPhoto = (photo: string, index: number) => {
    const isUrl = photo.startsWith('http://') || photo.startsWith('https://');
    return (
      <Image
        key={index}
        source={{ uri: isUrl ? photo : `data:image/jpeg;base64,${photo}` }}
        style={styles.photo}
        resizeMode="cover"
      />
    );
  };

  const renderRequest = ({ item }: { item: any }) => {
    const statusBadge = getStatusBadge(item.status);
    const priorityBadge = getPriorityBadge(item.priority);

    return (
      <View style={styles.requestCard}>
        <View style={styles.cardHeader}>
          <View style={styles.requestIcon}>
            <Ionicons name="construct" size={22} color={theme.colors.primary} />
          </View>
          <View style={styles.badges}>
            <View style={[styles.badge, { backgroundColor: priorityBadge.style.background, borderColor: priorityBadge.style.border }]}>
              <Text style={[styles.badgeText, { color: priorityBadge.style.text }]}>{priorityBadge.label}</Text>
            </View>
            <View style={[styles.badge, { backgroundColor: statusBadge.style.background, borderColor: statusBadge.style.border }]}>
              <Text style={[styles.badgeText, { color: statusBadge.style.text }]}>{statusBadge.label}</Text>
            </View>
          </View>
        </View>

        <Text style={styles.requestTitle}>{item.title}</Text>
        <Text style={styles.requestProperty}>{item.property_address}</Text>
        <Text style={styles.requestDescription}>{item.description}</Text>

        <View style={styles.requestMeta}>
          <Ionicons name="person-outline" size={14} color={theme.colors.textMuted} />
          <Text style={styles.requestCreator}>Bildiren: {item.creator_name}</Text>
        </View>

        {item.photo_urls && item.photo_urls.length > 0 && (
          <View style={styles.photosContainer}>{item.photo_urls.slice(0, 3).map((photo: string, index: number) => renderPhoto(photo, index))}</View>
        )}

        {item.status === 'pending' && (
          <View style={styles.actions}>
            <TouchableOpacity style={[styles.actionButton, styles.primaryAction]} onPress={() => handleUpdateStatus(item.id, 'in_progress')}>
              <Ionicons name="play" size={16} color={theme.colors.textInverse} />
              <Text style={styles.primaryActionText}>İşleme Al</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.actionButton, styles.outlineAction]} onPress={() => handleUpdateStatus(item.id, 'rejected')}>
              <Text style={styles.outlineActionText}>{tr.receipts.reject}</Text>
            </TouchableOpacity>
          </View>
        )}

        {item.status === 'in_progress' && (
          <TouchableOpacity style={[styles.actionButton, styles.successAction]} onPress={() => handleUpdateStatus(item.id, 'completed')}>
            <Ionicons name="checkmark" size={16} color={theme.colors.textInverse} />
            <Text style={styles.primaryActionText}>Tamamlandı Olarak İşaretle</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor={theme.colors.primary} />

      <View style={styles.header}>
        <TouchableOpacity onPress={goBack} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.textInverse} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{tr.maintenance.title}</Text>
        {/* Sadece agent ve tenant arıza bildirebilir; landlord sadece görüntüler */}
        {pathname.includes('/tenant/') ? (
          <TouchableOpacity onPress={() => router.push('/tenant/maintenance-request')} style={styles.addButton}>
            <Ionicons name="add" size={24} color={theme.colors.textInverse} />
          </TouchableOpacity>
        ) : pathname.includes('/agent/') ? (
          <TouchableOpacity onPress={() => router.push('/agent/create-maintenance')} style={styles.addButton}>
            <Ionicons name="add" size={24} color={theme.colors.textInverse} />
          </TouchableOpacity>
        ) : (
          <View style={{ width: 40 }} />
        )}
      </View>

      <View style={styles.filterContainer}>
        {filters.map((f) => (
          <TouchableOpacity key={f.key} style={[styles.filterChip, filter === f.key && styles.filterChipActive]} onPress={() => setFilter(f.key as any)}>
            <Text style={[styles.filterText, filter === f.key && styles.filterTextActive]}>{f.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : requests.length === 0 ? (
        <View style={styles.emptyContainer}>
          <View style={styles.emptyIcon}>
            <Ionicons name="construct-outline" size={48} color={theme.colors.textMuted} />
          </View>
          <Text style={styles.emptyText}>{filter !== 'all' ? `${filters.find((f) => f.key === filter)?.label} talep yok` : 'Talep bulunamadı'}</Text>
        </View>
      ) : (
        <FlatList
          data={requests}
          renderItem={renderRequest}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={theme.colors.primary} />}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingVertical: 16, backgroundColor: theme.colors.primary,
  },
  backButton: { padding: 4 },
  addButton: { padding: 4 },
  headerTitle: { fontSize: 18, fontWeight: '700', color: theme.colors.textInverse },
  filterContainer: {
    flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 12, gap: 8,
    backgroundColor: theme.colors.surface, borderBottomWidth: 1, borderBottomColor: theme.colors.border,
  },
  filterChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: theme.colors.surface2 },
  filterChipActive: { backgroundColor: theme.colors.primaryLight, borderWidth: 1, borderColor: theme.colors.primary },
  filterText: { fontSize: 13, color: theme.colors.textSecondary, fontWeight: '500' },
  filterTextActive: { color: theme.colors.primary, fontWeight: '600' },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  emptyIcon: {
    width: 80, height: 80, borderRadius: 40, backgroundColor: theme.colors.surface2,
    justifyContent: 'center', alignItems: 'center', marginBottom: 16,
  },
  emptyText: { fontSize: 16, fontWeight: '600', color: theme.colors.textPrimary },
  listContent: { padding: 16 },
  requestCard: {
    backgroundColor: theme.colors.surface, borderRadius: theme.borderRadius.lg, padding: 16, marginBottom: 12,
    borderWidth: 1, borderColor: theme.colors.border, ...theme.shadows.sm,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  requestIcon: {
    width: 44, height: 44, borderRadius: theme.borderRadius.md, backgroundColor: theme.colors.primaryLight,
    justifyContent: 'center', alignItems: 'center',
  },
  badges: { flexDirection: 'row', gap: 6 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4, borderWidth: 1 },
  badgeText: { fontSize: 11, fontWeight: '600' },
  requestTitle: { fontSize: 16, fontWeight: '600', color: theme.colors.textPrimary, marginBottom: 4 },
  requestProperty: { fontSize: 13, color: theme.colors.textSecondary, marginBottom: 8 },
  requestDescription: { fontSize: 14, color: theme.colors.textPrimary, lineHeight: 20, marginBottom: 8 },
  requestMeta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 12 },
  requestCreator: { fontSize: 12, color: theme.colors.textMuted },
  photosContainer: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  photo: { width: 80, height: 80, borderRadius: 8 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: theme.colors.border },
  actionButton: {
    flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
    paddingVertical: 10, borderRadius: theme.borderRadius.md, gap: 6,
  },
  primaryAction: { backgroundColor: theme.colors.primary },
  successAction: { backgroundColor: theme.colors.success, marginTop: 8 },
  outlineAction: { backgroundColor: 'transparent', borderWidth: 1, borderColor: theme.colors.border },
  primaryActionText: { color: theme.colors.textInverse, fontSize: 14, fontWeight: '600' },
  outlineActionText: { color: theme.colors.textSecondary, fontSize: 14, fontWeight: '600' },
});


