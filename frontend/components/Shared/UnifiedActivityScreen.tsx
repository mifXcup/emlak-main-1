import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';

import { createThemedStyles, getBadgeStyles, useAppTheme } from '../../app/theme';
import { useUserData } from '../../hooks/useUserData';
import AnimatedScreen from './AnimatedScreen';
import BottomSheetModal from './BottomSheetModal';
import { MaintenanceDetailView } from './MaintenanceDetailView';
import { ReceiptDetailView } from './ReceiptDetailView';
import { listMaintenance, listReceipts } from '../../services/appApi';
import { formatCurrency } from '../../utils/propertyHelpers';

type ActivityTab = 'maintenance' | 'receipts';
type MaintenanceFilter = 'all' | 'pending' | 'in_progress' | 'completed' | 'rejected';
type ReceiptFilter = 'all' | 'pending' | 'approved' | 'rejected' | 'withdrawn';
type SortOrder = 'newest' | 'oldest' | 'amount';

const MAINTENANCE_LABELS: Record<MaintenanceFilter, string> = {
  all: 'Tumu',
  pending: 'Bekleyen',
  in_progress: 'Devam Eden',
  completed: 'Tamamlanan',
  rejected: 'Reddedilen',
};

const RECEIPT_LABELS: Record<ReceiptFilter, string> = {
  all: 'Tumu',
  pending: 'Bekleyen',
  approved: 'Onayli',
  rejected: 'Reddedilen',
  withdrawn: 'Geri Alinan',
};

function getMaintenanceStatus(theme: ReturnType<typeof useAppTheme>) {
  return {
    pending: { label: 'Bekliyor', bg: theme.colors.warningLight, text: theme.colors.warningText, icon: 'schedule' },
    in_progress: { label: 'Devam Ediyor', bg: theme.colors.infoLight, text: theme.colors.infoText, icon: 'autorenew' },
    completed: { label: 'Tamamlandi', bg: theme.colors.successLight, text: theme.colors.successText, icon: 'check-circle' },
    rejected: { label: 'Reddedildi', bg: theme.colors.errorLight, text: theme.colors.errorText, icon: 'cancel' },
  } as const;
}

const RECEIPT_TYPE_LABELS: Record<string, string> = {
  rent: 'Kira Odemesi',
  dues: 'Aidat Odemesi',
  other: 'Diger Odeme',
};

const RECEIPT_STATUS_LABELS: Record<string, string> = {
  pending: 'Bekleyen',
  approved: 'Onaylandi',
  rejected: 'Reddedildi',
  withdrawn: 'Geri Alindi',
};

export default function UnifiedActivityScreen({ defaultTab = 'maintenance' }: { defaultTab?: ActivityTab }) {
  const theme = useAppTheme();
  const s = useStyles();
  const { userData, loading: userLoading } = useUserData();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();
  const badgeStyles = getBadgeStyles(theme);

  const [activeTab, setActiveTab] = useState<ActivityTab>((params.tab as ActivityTab) || defaultTab);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [maintenanceData, setMaintenanceData] = useState<any[]>([]);
  const [receiptsData, setReceiptsData] = useState<any[]>([]);
  const [mFilter, setMFilter] = useState<MaintenanceFilter>('all');
  const [rFilter, setRFilter] = useState<ReceiptFilter>('all');
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');
  const [showSortMenu, setShowSortMenu] = useState(false);
  const [selectedMaintenanceId, setSelectedMaintenanceId] = useState<string | null>(null);
  const [selectedReceiptId, setSelectedReceiptId] = useState<string | null>(null);

  const isTenant = userData?.role === 'tenant';

  useEffect(() => {
    const openId = params.openId as string | undefined;
    const openType = params.openType as string | undefined;

    if (openId && openType === 'maintenance') {
      setActiveTab('maintenance');
      setSelectedMaintenanceId(openId);
    } else if (openId && openType === 'receipt') {
      setActiveTab('receipts');
      setSelectedReceiptId(openId);
    }
  }, [params.openId, params.openType]);

  const loadData = useCallback(async () => {
    if (!userData) {
      return;
    }

    setLoading(true);
    try {
      const [maintenanceResponse, receiptsResponse] = await Promise.all([
        listMaintenance(),
        listReceipts(),
      ]);

      setMaintenanceData(
        (maintenanceResponse.maintenance_requests || []).map((item: any) => ({
          ...item,
          property_address: [item.property_address, item.property_city, item.property_district]
            .filter(Boolean)
            .join(', ') || 'Bilinmeyen mulk',
        }))
      );

      setReceiptsData(
        (receiptsResponse.receipts || []).map((item: any) => ({
          ...item,
          property_address: [item.property_address, item.property_city, item.property_district]
            .filter(Boolean)
            .join(', ') || 'Bilinmeyen mulk',
        }))
      );
    } catch (error) {
      console.error('Activity load error:', error);
      setMaintenanceData([]);
      setReceiptsData([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [userData]);

  useEffect(() => {
    if (!userLoading && userData) {
      loadData();
    }
  }, [loadData, userData, userLoading]);

  const filteredData = useMemo(() => {
    const base = activeTab === 'maintenance' ? [...maintenanceData] : [...receiptsData];

    const filtered =
      activeTab === 'maintenance'
        ? base.filter((item) => mFilter === 'all' || item.status === mFilter)
        : base.filter((item) => rFilter === 'all' || item.status === rFilter);

    filtered.sort((a, b) => {
      const timeA = new Date(a.created_at).getTime();
      const timeB = new Date(b.created_at).getTime();

      if (sortOrder === 'oldest') {
        return timeA - timeB;
      }
      if (activeTab === 'receipts' && sortOrder === 'amount') {
        return Number(b.amount || 0) - Number(a.amount || 0);
      }
      return timeB - timeA;
    });

    return filtered;
  }, [activeTab, maintenanceData, mFilter, rFilter, receiptsData, sortOrder]);

  const renderMaintenanceItem = (item: any) => {
    const statusMap = getMaintenanceStatus(theme);
    const status = statusMap[item.status as keyof typeof statusMap] || statusMap.pending;
    const photoCount = Array.isArray(item.photo_urls) ? item.photo_urls.length : 0;

    return (
      <TouchableOpacity style={s.card} activeOpacity={0.7} onPress={() => setSelectedMaintenanceId(item.id)}>
        <View style={s.cardHeader}>
          <View style={s.headerMain}>
            <Text style={s.cardTitle} numberOfLines={1}>{item.title || 'Bakim Talebi'}</Text>
            <Text style={s.cardSub} numberOfLines={1}>{item.property_address}</Text>
          </View>
          <View style={[s.statusBadge, { backgroundColor: status.bg }]}>
            <MaterialIcons name={status.icon as any} size={10} color={status.text} style={{ marginRight: 3 }} />
            <Text style={[s.statusText, { color: status.text }]}>{status.label}</Text>
          </View>
        </View>

        {!!item.description && <Text style={s.cardDesc} numberOfLines={2}>{item.description}</Text>}

        <View style={s.cardFooter}>
          <Text style={s.dateText}>{new Date(item.created_at).toLocaleDateString('tr-TR')}</Text>
          {photoCount > 0 && (
            <View style={s.photoMeta}>
              <MaterialIcons name="photo-library" size={14} color={theme.colors.textMuted} />
              <Text style={s.dateText}>{photoCount}</Text>
            </View>
          )}
          <View style={s.chevronRow}>
            <MaterialIcons name="chevron-right" size={16} color={theme.colors.textMuted} />
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderReceiptItem = (item: any) => {
    const badge = (badgeStyles as any)[item.status] || badgeStyles.pending;
    return (
      <TouchableOpacity style={s.card} activeOpacity={0.7} onPress={() => setSelectedReceiptId(item.id)}>
        <View style={s.cardHeader}>
          <View style={s.headerMain}>
            <Text style={s.cardTitle}>{RECEIPT_TYPE_LABELS[item.receipt_type] || 'Odeme'}</Text>
            <Text style={s.cardSub}>{item.month || '-'}</Text>
          </View>
          <View style={[s.statusBadge, { backgroundColor: badge.background, borderColor: badge.border, borderWidth: 1 }]}>
            <Text style={[s.statusText, { color: badge.text }]}>{RECEIPT_STATUS_LABELS[item.status] || item.status}</Text>
          </View>
        </View>

        <View style={s.amountRow}>
          <Text style={s.amountValue}>{formatCurrency(Number(item.amount || 0))}</Text>
          <Text style={s.receiptUploader}>{item.uploader_name || 'Sistem'}</Text>
        </View>

        <View style={s.cardFooter}>
          <Text style={s.cardSub} numberOfLines={1}>{item.property_address}</Text>
          <View style={s.chevronRow}>
            <Text style={s.dateText}>{new Date(item.created_at).toLocaleDateString('tr-TR')}</Text>
            <MaterialIcons name="chevron-right" size={16} color={theme.colors.textMuted} />
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <AnimatedScreen type="fade">
      <View style={[s.container, { paddingTop: insets.top }]}>
        <StatusBar barStyle={theme.colors.background === '#0C121C' ? 'light-content' : 'dark-content'} />

        <View style={s.header}>
          <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
            <MaterialIcons name="arrow-back" size={24} color={theme.colors.textPrimary} />
          </TouchableOpacity>
          <Text style={s.headerTitle}>Aktiviteler</Text>
          <TouchableOpacity onPress={() => setShowSortMenu((prev) => !prev)} style={s.sortBtn}>
            <MaterialIcons name="sort" size={24} color={theme.colors.primary} />
          </TouchableOpacity>
        </View>

        <View style={s.tabBar}>
          <TouchableOpacity style={[s.tab, activeTab === 'maintenance' && s.tabActive]} onPress={() => setActiveTab('maintenance')}>
            <Text style={[s.tabLabel, activeTab === 'maintenance' && s.tabLabelActive]}>Talepler</Text>
            {activeTab === 'maintenance' && <View style={s.tabIndicator} />}
          </TouchableOpacity>
          <TouchableOpacity style={[s.tab, activeTab === 'receipts' && s.tabActive]} onPress={() => setActiveTab('receipts')}>
            <Text style={[s.tabLabel, activeTab === 'receipts' && s.tabLabelActive]}>Odemeler</Text>
            {activeTab === 'receipts' && <View style={s.tabIndicator} />}
          </TouchableOpacity>
        </View>

        <View style={s.filterArea}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chipRow}>
            {activeTab === 'maintenance'
              ? (Object.keys(MAINTENANCE_LABELS) as MaintenanceFilter[]).map((item) => (
                  <TouchableOpacity
                    key={item}
                    style={[s.chip, mFilter === item && s.chipActive]}
                    onPress={() => setMFilter(item)}
                  >
                    <Text style={[s.chipLabel, mFilter === item && s.chipLabelActive]}>
                      {MAINTENANCE_LABELS[item]}
                    </Text>
                  </TouchableOpacity>
                ))
              : (Object.keys(RECEIPT_LABELS) as ReceiptFilter[]).map((item) => (
                  <TouchableOpacity
                    key={item}
                    style={[s.chip, rFilter === item && s.chipActive]}
                    onPress={() => setRFilter(item)}
                  >
                    <Text style={[s.chipLabel, rFilter === item && s.chipLabelActive]}>
                      {RECEIPT_LABELS[item]}
                    </Text>
                  </TouchableOpacity>
                ))}
          </ScrollView>
        </View>

        {showSortMenu && (
          <View style={s.sortMenu}>
            {(['newest', 'oldest', 'amount'] as SortOrder[])
              .filter((item) => activeTab === 'receipts' || item !== 'amount')
              .map((item) => (
                <TouchableOpacity
                  key={item}
                  style={s.sortMenuItem}
                  onPress={() => {
                    setSortOrder(item);
                    setShowSortMenu(false);
                  }}
                >
                  <MaterialIcons
                    name={sortOrder === item ? 'radio-button-checked' : 'radio-button-unchecked'}
                    size={18}
                    color={theme.colors.primary}
                  />
                  <Text style={s.sortMenuLabel}>
                    {item === 'newest' ? 'En yeni' : item === 'oldest' ? 'En eski' : 'Tutara gore'}
                  </Text>
                </TouchableOpacity>
              ))}
          </View>
        )}

        {loading ? (
          <ActivityIndicator style={{ flex: 1 }} size="large" color={theme.colors.primary} />
        ) : (
          <FlatList
            data={filteredData}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) =>
              activeTab === 'maintenance' ? renderMaintenanceItem(item) : renderReceiptItem(item)
            }
            contentContainerStyle={s.listContent}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} />}
            ListEmptyComponent={
              <View style={s.emptyBox}>
                <MaterialIcons name="inbox" size={60} color={theme.colors.border} />
                <Text style={s.emptyTitle}>Kayit bulunamadi</Text>
                <Text style={s.emptySub}>Bu filtre icin aktivite yok.</Text>
              </View>
            }
          />
        )}

        {isTenant && (
          <TouchableOpacity
            style={s.fab}
            onPress={() =>
              router.push(activeTab === 'maintenance' ? '/tenant/maintenance-request' : '/tenant/upload-receipt')
            }
          >
            <MaterialIcons name="add" size={24} color="white" />
          </TouchableOpacity>
        )}

        <BottomSheetModal
          visible={!!selectedMaintenanceId}
          onClose={() => {
            setSelectedMaintenanceId(null);
            loadData();
          }}
        >
          {selectedMaintenanceId && (
            <MaintenanceDetailView
              requestId={selectedMaintenanceId}
              onClose={() => {
                setSelectedMaintenanceId(null);
                loadData();
              }}
            />
          )}
        </BottomSheetModal>

        <BottomSheetModal
          visible={!!selectedReceiptId}
          onClose={() => {
            setSelectedReceiptId(null);
            loadData();
          }}
        >
          {selectedReceiptId && (
            <ReceiptDetailView
              receiptId={selectedReceiptId}
              onClose={() => {
                setSelectedReceiptId(null);
                loadData();
              }}
            />
          )}
        </BottomSheetModal>
      </View>
    </AnimatedScreen>
  );
}

const useStyles = createThemedStyles((theme) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.colors.background },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      paddingVertical: 12,
    },
    headerTitle: { fontSize: 20, fontWeight: '700', color: theme.colors.textPrimary },
    backBtn: { width: 40, height: 40, justifyContent: 'center' },
    sortBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'flex-end' },
    tabBar: {
      flexDirection: 'row',
      marginHorizontal: 20,
      marginBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border,
    },
    tab: { flex: 1, alignItems: 'center', paddingVertical: 12, position: 'relative' },
    tabActive: {},
    tabLabel: { fontSize: 16, color: theme.colors.textMuted, fontWeight: '600' },
    tabLabelActive: { color: theme.colors.primary, fontWeight: '700' },
    tabIndicator: {
      position: 'absolute',
      bottom: -1,
      width: '60%',
      height: 3,
      backgroundColor: theme.colors.primary,
      borderTopLeftRadius: 3,
      borderTopRightRadius: 3,
    },
    filterArea: { marginBottom: 8 },
    chipRow: { paddingHorizontal: 20, gap: 8, paddingBottom: 8 },
    chip: {
      paddingHorizontal: 16,
      paddingVertical: 6,
      borderRadius: 20,
      backgroundColor: theme.colors.surface2,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    chipActive: { backgroundColor: theme.colors.primaryLight, borderColor: theme.colors.primary },
    chipLabel: { fontSize: 13, color: theme.colors.textSecondary },
    chipLabelActive: { color: theme.colors.primary, fontWeight: '600' },
    sortMenu: {
      backgroundColor: theme.colors.surface,
      marginHorizontal: 20,
      borderRadius: 12,
      padding: 8,
      marginBottom: 12,
      ...theme.shadows.md,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    sortMenuItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 10,
      paddingHorizontal: 8,
    },
    sortMenuLabel: { fontSize: 14, color: theme.colors.textPrimary, fontWeight: '500' },
    listContent: { paddingHorizontal: 16, paddingBottom: 100 },
    card: {
      backgroundColor: theme.colors.surface,
      borderRadius: 16,
      padding: 16,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: theme.colors.border,
      ...theme.shadows.sm,
    },
    cardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: 10,
    },
    headerMain: { flex: 1, marginRight: 8 },
    cardTitle: { fontSize: 16, fontWeight: '700', color: theme.colors.textPrimary },
    cardSub: { fontSize: 13, color: theme.colors.textMuted, marginTop: 2 },
    statusBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
    },
    statusText: { fontSize: 11, fontWeight: '700' },
    cardDesc: { fontSize: 14, color: theme.colors.textSecondary, marginBottom: 12, lineHeight: 20 },
    cardFooter: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 8,
    },
    dateText: { fontSize: 12, color: theme.colors.textMuted },
    chevronRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
    photoMeta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    amountRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'baseline',
      marginBottom: 12,
      backgroundColor: theme.colors.primaryLight,
      padding: 12,
      borderRadius: 12,
    },
    amountValue: { fontSize: 20, fontWeight: '800', color: theme.colors.primary },
    receiptUploader: { fontSize: 11, color: theme.colors.textPrimary, opacity: 0.6 },
    emptyBox: { alignItems: 'center', paddingVertical: 80 },
    emptyTitle: {
      fontSize: 18,
      fontWeight: '700',
      color: theme.colors.textSecondary,
      marginTop: 12,
    },
    emptySub: { fontSize: 14, color: theme.colors.textMuted, marginTop: 4 },
    fab: {
      position: 'absolute',
      right: 20,
      bottom: 70,
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: theme.colors.primary,
      justifyContent: 'center',
      alignItems: 'center',
      ...theme.shadows.lg,
      zIndex: 100,
    },
  })
);
