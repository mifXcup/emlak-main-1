import React, { useEffect, useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, FlatList,
  ActivityIndicator, Alert, StatusBar, RefreshControl, Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { theme, badgeStyles, priorityStyles } from '../../app/theme';
import { tr } from '../../app/translations';
import { supabase } from '../../services/supabase';
import { useUserData } from '../../hooks/useUserData';

type MaintenanceFilter = 'all' | 'pending' | 'in_progress' | 'completed';

export default function MaintenanceScreen() {
  const { userData, loading: userLoading } = useUserData();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [requests, setRequests] = useState<any[]>([]);
  const [filter, setFilter] = useState<MaintenanceFilter>('pending');

  const userRole = userData?.role || 'tenant';
  const isAgentOrEmployee = userRole === 'agent' || userRole === 'employee';

  const loadRequests = async () => {
    if (!userData) return;
    try {
      let propertiesQuery = supabase.from('properties').select('id,address,city,district');
      if (isAgentOrEmployee) propertiesQuery = propertiesQuery.eq('agent_id', userData.id);
      else if (userRole === 'landlord') propertiesQuery = propertiesQuery.eq('landlord_id', userData.id);
      else if (userRole === 'tenant') propertiesQuery = propertiesQuery.eq('tenant_id', userData.id);

      const { data: properties, error: pErr } = await propertiesQuery;
      if (pErr) throw pErr;

      const propertyIds = (properties || []).map(p => p.id);
      if (propertyIds.length === 0) {
        setRequests([]);
        return;
      }

      const propertyMap = new Map((properties || []).map(p => [p.id, `${p.address}, ${p.city}/${p.district}`]));

      let query = supabase
        .from('maintenance_requests')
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
      setRequests(enriched);
    } catch (err) {
      console.error('Error loading maintenance:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (!userLoading && userData) {
      loadRequests();
    }
  }, [userLoading, userData, filter]);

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
    } catch (err: any) {
      Alert.alert(tr.common.error, err.message || 'Hata oluştu');
    }
  };

  const renderRequest = ({ item }: { item: any }) => {
    const statusBadge = (badgeStyles as any)[item.status] || badgeStyles.pending;
    const priorityBadge = (priorityStyles as any)[item.priority] || priorityStyles.medium;

    const statusLabel = tr.maintenance[item.status as keyof typeof tr.maintenance] || item.status;
    const priorityLabel = tr.maintenance[item.priority as keyof typeof tr.maintenance] || item.priority;

    return (
      <View style={s.requestCard}>
        <View style={s.cardHeader}>
          <View style={s.requestIcon}><Ionicons name="construct" size={22} color={theme.colors.primary} /></View>
          <View style={s.badges}>
            <View style={[s.badge, { backgroundColor: priorityBadge.background, borderColor: priorityBadge.border }]}>
              <Text style={[s.badgeText, { color: priorityBadge.text }]}>{priorityLabel}</Text>
            </View>
            <View style={[s.badge, { backgroundColor: statusBadge.background, borderColor: statusBadge.border }]}>
              <Text style={[s.badgeText, { color: statusBadge.text }]}>{statusLabel}</Text>
            </View>
          </View>
        </View>
        <Text style={s.requestTitle}>{item.title}</Text>
        <Text style={s.requestProperty}>{item.property_address}</Text>
        <Text style={s.requestDescription}>{item.description}</Text>

        {isAgentOrEmployee && (
          <View style={s.actions}>
            {item.status === 'pending' && (
              <>
                <TouchableOpacity style={[s.actionButton, s.primaryAction]} onPress={() => handleUpdateStatus(item.id, 'in_progress')}>
                  <Text style={s.actionText}>İşleme Al</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[s.actionButton, s.rejectButton]} onPress={() => handleUpdateStatus(item.id, 'rejected')}>
                  <Text style={s.actionText}>{tr.receipts.reject}</Text>
                </TouchableOpacity>
              </>
            )}
            {item.status === 'in_progress' && (
              <TouchableOpacity style={[s.actionButton, s.successAction]} onPress={() => handleUpdateStatus(item.id, 'completed')}>
                <Text style={s.actionText}>{tr.maintenance.markComplete}</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <StatusBar barStyle="dark-content" />
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()}><Ionicons name="arrow-back" size={24} /></TouchableOpacity>
        <Text style={s.headerTitle}>{tr.maintenance.title}</Text>
        {userRole !== 'landlord' ? (
          <TouchableOpacity onPress={() => router.push(`/${userRole === 'tenant' ? 'tenant/maintenance-request' : 'agent/create-maintenance'}` as any)}>
            <Ionicons name="add" size={24} />
          </TouchableOpacity>
        ) : <View style={{width: 24}} />}
      </View>
      <View style={s.filterContainer}>
        {['all', 'pending', 'in_progress', 'completed'].map(f => (
          <TouchableOpacity key={f} style={[s.filterChip, filter === f && s.filterChipActive]} onPress={() => setFilter(f as any)}>
            <Text style={[s.filterText, filter === f && s.filterTextActive]}>{f}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {loading ? <ActivityIndicator style={{flex: 1}} /> : (
        <FlatList
          data={requests}
          renderItem={renderRequest}
          contentContainerStyle={{padding: 16}}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
        />
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, backgroundColor: theme.colors.surface },
  headerTitle: { fontSize: 18, fontWeight: '700' },
  filterContainer: { flexDirection: 'row', padding: 12, gap: 8, backgroundColor: theme.colors.surface },
  filterChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: theme.colors.surface2 },
  filterChipActive: { backgroundColor: theme.colors.primaryLight },
  filterText: { fontSize: 12 },
  filterTextActive: { color: theme.colors.primary, fontWeight: '600' },
  requestCard: { backgroundColor: theme.colors.surface, borderRadius: 12, padding: 16, marginBottom: 12, ...theme.shadows.sm },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  requestIcon: { width: 40, height: 40, borderRadius: 8, backgroundColor: theme.colors.primaryLight, justifyContent: 'center', alignItems: 'center' },
  badges: { flexDirection: 'row', gap: 6 },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4, borderWidth: 1 },
  badgeText: { fontSize: 10, fontWeight: '600' },
  requestTitle: { fontSize: 16, fontWeight: '600', marginBottom: 4 },
  requestProperty: { fontSize: 13, color: theme.colors.textSecondary, marginBottom: 8 },
  requestDescription: { fontSize: 14, color: theme.colors.textPrimary, marginBottom: 12 },
  actions: { flexDirection: 'row', gap: 8, borderTopWidth: 1, borderTopColor: theme.colors.border, paddingTop: 12 },
  actionButton: { flex: 1, paddingVertical: 8, borderRadius: 6, alignItems: 'center' },
  primaryAction: { backgroundColor: theme.colors.primary },
  rejectButton: { backgroundColor: theme.colors.error },
  successAction: { backgroundColor: theme.colors.success },
  actionText: { color: theme.colors.textInverse, fontWeight: '600' }
});
