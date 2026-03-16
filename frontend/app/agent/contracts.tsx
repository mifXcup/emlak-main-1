import React, { useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, FlatList,
  StatusBar, RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { tr } from '../translations';
import { supabase } from '../../services/supabase';
import { theme, badgeStyles } from '../theme';

export default function ContractsScreen() {
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [contracts, setContracts] = useState<any[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const toggleExpand = (id: string) => setExpandedId(prev => prev === id ? null : id);

  useFocusEffect(
    useCallback(() => {
      loadContracts();
    }, [])
  );

  const loadContracts = async () => {
    try {
      const { data, error } = await supabase
        .from('properties')
        .select(`
          *,
          tenant:users!properties_tenant_id_fkey(full_name, phone, username),
          receipts(id, amount, status, receipt_type, month, created_at),
          maintenance_requests(id, title, status, priority, created_at)
        `)
        .eq('status', 'occupied')
        .order('created_at', { ascending: false });

      if (!error) {
        setContracts(data || []);
      }
    } catch (err) {
      console.error('Load contracts error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    loadContracts();
  };

  const getReceiptStatusLabel = (status: string) => {
    if (status === 'approved') return 'Onaylandı';
    if (status === 'rejected') return 'Reddedildi';
    return 'Bekliyor';
  };

  const getMaintenanceStatusLabel = (status: string) => {
    if (status === 'completed') return 'Tamamlandı';
    if (status === 'in_progress') return 'Devam Ediyor';
    return 'Bekliyor';
  };

  // ─── CONTRACT CARD ───
  const renderContract = ({ item }: { item: any }) => (
    <View style={s.card}>
      <View style={s.cardHeader}>
        <View style={s.cardHeaderLeft}>
          <Text style={s.cardTitle} numberOfLines={1}>
            {item.description || item.address || tr.agent.property}
          </Text>
          <View style={s.locationRow}>
            <MaterialIcons name="location-on" size={14} color={theme.colors.textMuted} />
            <Text style={s.locationText}>
              {item.city || 'Düzce'} / {item.district || 'Merkez'}
            </Text>
          </View>
        </View>
        <View style={s.priceCol}>
          <Text style={s.priceText}>₺{item.monthly_rent?.toLocaleString('tr-TR')}</Text>
          <Text style={s.priceUnit}>/ay</Text>
        </View>
      </View>

      <View style={s.divider} />

      <View style={s.infoGrid}>
        <View style={s.infoItem}>
          <View style={s.infoIcon}>
            <MaterialIcons name="person" size={20} color={theme.colors.textSecondary} />
          </View>
          <View>
            <Text style={s.infoLabel}>{tr.users.tenant.toUpperCase()}</Text>
            <Text style={s.infoValue}>{item.tenant?.full_name || 'Bilgi yok'}</Text>
          </View>
        </View>
        <View style={s.infoItem}>
          <View style={s.infoIcon}>
            <MaterialIcons name="schedule" size={20} color={theme.colors.textSecondary} />
          </View>
          <View>
            <Text style={s.infoLabel}>{tr.properties.duration.toUpperCase()}</Text>
            <Text style={s.infoValue}>
              {item.contract_duration ? `${item.contract_duration} Ay` : '-'}
            </Text>
          </View>
        </View>
      </View>

      <View style={s.infoGrid}>
        <View style={s.infoItem}>
          <View style={s.infoIcon}>
            <MaterialIcons name="calendar-today" size={20} color={theme.colors.textSecondary} />
          </View>
          <View>
            <Text style={s.infoLabel}>{tr.propertyWizard.paymentDay.toUpperCase()}</Text>
            <Text style={[s.infoValue, { color: theme.colors.primary }]}>
              {item.rent_due_day ? tr.properties.paymentDayInfo.replace('{day}', item.rent_due_day.toString()) : '-'}
            </Text>
          </View>
        </View>
        <View style={s.infoItem}>
          <View style={s.infoIcon}>
            <MaterialIcons name="verified" size={20} color={theme.colors.success} />
          </View>
          <View>
            <Text style={s.infoLabel}>{tr.properties.status.toUpperCase()}</Text>
            <Text style={[s.infoValue, { color: theme.colors.success }]}>{tr.properties.active}</Text>
          </View>
        </View>
      </View>

      <TouchableOpacity
        style={s.expandToggle}
        onPress={() => toggleExpand(item.id)}
        activeOpacity={0.7}
      >
        <Text style={s.expandToggleText}>
          {expandedId === item.id ? 'Geçmişi Gizle' : 'Geçmişi Göster'}
        </Text>
        <MaterialIcons
          name={expandedId === item.id ? 'expand-less' : 'expand-more'}
          size={20}
          color={theme.colors.primary}
        />
      </TouchableOpacity>

      {expandedId === item.id && (
        <View style={s.historySection}>
          <Text style={s.historyTitle}>Makbuz Geçmişi</Text>
          {(item.receipts || []).length === 0 ? (
            <Text style={s.historyEmpty}>Makbuz bulunamadı</Text>
          ) : (
            (item.receipts || []).slice(0, 5).map((r: any) => {
              const bs = badgeStyles[r.status as keyof typeof badgeStyles] || badgeStyles.pending;
              const iconColor = r.status === 'approved' ? theme.colors.success
                : r.status === 'rejected' ? theme.colors.error
                : theme.colors.warning;
              return (
                <View key={r.id} style={s.historyItem}>
                  <MaterialIcons name="receipt" size={16} color={iconColor} />
                  <Text style={s.historyItemText}>
                    {r.receipt_type === 'rent' ? 'Kira' : r.receipt_type === 'dues' ? 'Aidat' : 'Diğer'}
                    {r.amount ? ` — ₺${r.amount.toLocaleString('tr-TR')}` : ''}
                  </Text>
                  <View style={[s.historyBadge, { backgroundColor: bs.background }]}>
                    <Text style={[s.historyBadgeText, { color: bs.text }]}>
                      {getReceiptStatusLabel(r.status)}
                    </Text>
                  </View>
                </View>
              );
            })
          )}

          <Text style={[s.historyTitle, { marginTop: 12 }]}>Bakım Geçmişi</Text>
          {(item.maintenance_requests || []).length === 0 ? (
            <Text style={s.historyEmpty}>Bakım talebi bulunamadı</Text>
          ) : (
            (item.maintenance_requests || []).slice(0, 5).map((m: any) => {
              const bs = badgeStyles[m.status as keyof typeof badgeStyles] || badgeStyles.pending;
              const iconColor = m.status === 'completed' ? theme.colors.success
                : m.status === 'in_progress' ? theme.colors.info
                : theme.colors.warning;
              return (
                <View key={m.id} style={s.historyItem}>
                  <MaterialIcons name="build" size={16} color={iconColor} />
                  <Text style={s.historyItemText} numberOfLines={1}>{m.title}</Text>
                  <View style={[s.historyBadge, { backgroundColor: bs.background }]}>
                    <Text style={[s.historyBadgeText, { color: bs.text }]}>
                      {getMaintenanceStatusLabel(m.status)}
                    </Text>
                  </View>
                </View>
              );
            })
          )}
        </View>
      )}
    </View>
  );

  return (
    <View style={s.container}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />

      {/* ─── HEADER ─── */}
      <View style={[s.header, { paddingTop: insets.top + 8 }]}>
        <View style={s.headerTop}>
          <View style={s.headerLeft}>
            <TouchableOpacity onPress={() => router.back()} style={s.headerIconBtn}>
              <MaterialIcons name="arrow-back" size={24} color={theme.colors.textPrimary} />
            </TouchableOpacity>
            <Text style={s.headerTitle}>{tr.menu.contracts}</Text>
          </View>
          <View style={s.headerRight}>
            <TouchableOpacity style={s.notifBtn}>
              <MaterialIcons name="notifications" size={22} color={theme.colors.primary} />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* ─── CONTRACT LIST ─── */}
      {contracts.length === 0 && !loading ? (
        <View style={s.emptyContainer}>
          <View style={s.emptyIcon}>
            <MaterialIcons name="description" size={48} color={theme.colors.textMuted} />
          </View>
          <Text style={s.emptyText}>{tr.properties.noContracts}</Text>
          <Text style={s.emptySubtext}>{tr.properties.tenantAssignedInfo}</Text>
        </View>
      ) : (
        <FlatList
          data={contracts}
          renderItem={renderContract}
          keyExtractor={(item) => item.id?.toString()}
          contentContainerStyle={s.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={theme.colors.primary} />
          }
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },

  header: {
    backgroundColor: theme.colors.background,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerIconBtn: { padding: 8 },
  headerTitle: { fontSize: 22, fontWeight: '700', color: theme.colors.textPrimary, letterSpacing: -0.5 },
  notifBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: theme.colors.primaryLight,
    alignItems: 'center', justifyContent: 'center',
  },

  listContent: { padding: 16, paddingBottom: 120, gap: 16 },

  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadows.sm,
    padding: 18,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  cardHeaderLeft: { flex: 1, marginRight: 12 },
  cardTitle: { fontSize: 18, fontWeight: '700', color: theme.colors.textPrimary },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 4 },
  locationText: { fontSize: 13, color: theme.colors.textMuted },
  priceCol: { alignItems: 'flex-end' },
  priceText: { fontSize: 20, fontWeight: '900', color: theme.colors.primary },
  priceUnit: { fontSize: 12, fontWeight: '400', color: theme.colors.textMuted },

  divider: { height: 1, backgroundColor: theme.colors.border, marginBottom: 14 },

  infoGrid: { flexDirection: 'row', gap: 16, marginBottom: 14 },
  infoItem: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  infoIcon: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: theme.colors.surface2,
    alignItems: 'center', justifyContent: 'center',
  },
  infoLabel: {
    fontSize: 9, fontWeight: '700', color: theme.colors.textMuted,
    textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 2,
  },
  infoValue: { fontSize: 13, fontWeight: '600', color: theme.colors.textPrimary },

  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  emptyIcon: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: theme.colors.surface2,
    justifyContent: 'center', alignItems: 'center', marginBottom: 16,
  },
  emptyText: { fontSize: 18, fontWeight: '600', color: theme.colors.textPrimary, marginBottom: 4 },
  emptySubtext: { fontSize: 14, color: theme.colors.textMuted, marginBottom: 24 },

  expandToggle: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 4, paddingTop: 12, borderTopWidth: 1, borderTopColor: theme.colors.border, marginTop: 4,
  },
  expandToggleText: { fontSize: 13, fontWeight: '600', color: theme.colors.primary },

  historySection: {
    marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: theme.colors.border,
  },
  historyTitle: {
    fontSize: 11, fontWeight: '700', color: theme.colors.textSecondary,
    textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8,
  },
  historyEmpty: { fontSize: 13, color: theme.colors.textMuted, fontStyle: 'italic', marginBottom: 4 },
  historyItem: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  historyItemText: { flex: 1, fontSize: 13, color: theme.colors.textPrimary, fontWeight: '500' },
  historyBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  historyBadgeText: { fontSize: 10, fontWeight: '700' },
});
