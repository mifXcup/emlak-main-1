import React, { useState, useCallback, useMemo, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  Modal, Pressable, Image, ScrollView, RefreshControl
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { supabase } from '../../services/supabase';
import { createThemedStyles, useAppTheme } from '../../app/theme';
import { tr } from '../../app/translations';
import { PROPERTY_IMAGES, formatRentDay, formatCurrency } from '../../utils/propertyHelpers';
import { useUserData } from '../../hooks/useUserData';
import ShimmerPlaceholder from './ShimmerPlaceholder';
import AnimatedHeaderFlatList from './AnimatedHeaderFlatList';
import AnimatedScreen from './AnimatedScreen';
import OfficeAvatarMenu from './OfficeAvatarMenu';
import { canManageOfficeRecords, getOfficeOwnerId, hasFullEmployeeAccess } from '../../utils/employeeAccess';

type FilterType = 'all' | 'occupied' | 'vacant' | 'maintenance';
type SortType = 'newest' | 'price_asc' | 'price_desc' | 'alphabetical';

const SORT_OPTIONS: { key: SortType; label: string }[] = [
  { key: 'newest', label: 'Yeni Eklenen' },
  { key: 'price_asc', label: 'Kira ↑ (Düşükten)' },
  { key: 'price_desc', label: 'Kira ↓ (Yüksekten)' },
  { key: 'alphabetical', label: 'Alfabetik' },
];

const ROLE_TITLE: Record<string, string> = {
  agent: 'Portföyüm',
  employee: 'Portföyüm',
  landlord: 'Mülklerim',
  tenant: 'Evim',
};

function getStatusColor(theme: ReturnType<typeof useAppTheme>, status: string) {
  switch (status) {
    case 'occupied': return theme.colors.primary;
    case 'vacant': return theme.colors.success;
    case 'maintenance': return theme.colors.warning;
    default: return theme.colors.textSecondary;
  }
}

export default function PropertiesScreen() {
  const { userData, loading: userLoading } = useUserData();
  const theme = useAppTheme();
  const s = useStyles();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [properties, setProperties] = useState<any[]>([]);
  const [activeFilter, setActiveFilter] = useState<FilterType>('all');
  const [sortBy, setSortBy] = useState<SortType>('newest');
  const [showSortModal, setShowSortModal] = useState(false);

  const userRole = userData?.role || 'tenant';
  const canEditProperties = canManageOfficeRecords(userData);
  const officeOwnerId = getOfficeOwnerId(userData);

  const loadProperties = useCallback(async () => {
    if (!userData) return;
    try {
      // Joins with users table using explicit foreign key names to disambiguate.
      // Relationship names are based on standard PostgreSQL naming: table_column_fkey
      let query = supabase
        .from('properties')
        .select(`
          *,
          landlord:users!properties_landlord_id_fkey(id, full_name, email, phone),
          tenant:users!properties_tenant_id_fkey(id, full_name, email, phone),
          agent:users!properties_agent_id_fkey(id, full_name, email, phone)
        `)
        .order('created_at', { ascending: false });

      if (userRole === 'landlord') {
        query = query.eq('landlord_id', userData.id);
      } else if (userRole === 'tenant') {
        query = query.eq('tenant_id', userData.id);
      } else if (userRole === 'employee') {
        query = hasFullEmployeeAccess(userData)
          ? query.eq('agent_id', officeOwnerId || userData.id)
          : query.eq('employee_id', userData.id);
      } else if (userRole === 'agent') {
        query = query.eq('agent_id', userData.id);
      }

      const { data, error } = await query;
      if (error) throw error;
      setProperties(data || []);
    } catch (err) {
      console.error('Error loading properties:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [officeOwnerId, userData, userRole]);

  // userData hazır olduğunda yükle (uygulama yeniden başlatma sonrası AsyncStorage gecikmesi için)
  useEffect(() => {
    if (!userLoading && userData?.id) {
      loadProperties();
    }
  }, [loadProperties, userLoading, userData?.id]);

  // Ekrana odaklanıldığında da yenile
  useFocusEffect(
    useCallback(() => {
      if (!userLoading && userData?.id) {
        loadProperties();
      }
    }, [loadProperties, userLoading, userData?.id])
  );

  const handleRefresh = () => {
    setRefreshing(true);
    loadProperties();
  };

  const displayProperties = useMemo(() => {
    let list = properties.filter(
      p => activeFilter === 'all' || p.status === activeFilter
    );
    switch (sortBy) {
      case 'price_asc':
        list = [...list].sort((a, b) => ((a.monthly_rent || a.rent_amount || 0) - (b.monthly_rent || b.rent_amount || 0)));
        break;
      case 'price_desc':
        list = [...list].sort((a, b) => ((b.monthly_rent || b.rent_amount || 0) - (a.monthly_rent || a.rent_amount || 0)));
        break;
      case 'alphabetical':
        list = [...list].sort((a, b) =>
          (a.address || '').localeCompare(b.address || '', 'tr')
        );
        break;
      default:
        list = [...list].sort(
          (a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
    }
    return list;
  }, [properties, activeFilter, sortBy]);

  const renderProperty = ({ item, index }: { item: any; index: number }) => {
    const isOccupied = item.status === 'occupied';
    const isMaintenance = item.status === 'maintenance';
    const tenantName = item.tenant?.full_name || item.tenant_name || null;

    const statusLabelLocal = tr.properties[item.status as keyof typeof tr.properties] || item.status;

    return (
      <TouchableOpacity
        style={s.card}
        onPress={() => router.push(`/${userRole}/property-detail?id=${item.id}` as any)}
        activeOpacity={0.9}
      >
        <View style={[s.cardImageWrap, isMaintenance && { opacity: 0.7 }]}>
          <Image
            source={{ uri: item.images?.[0] || PROPERTY_IMAGES[index % PROPERTY_IMAGES.length] }}
            style={s.cardImage}
            resizeMode="cover"
          />
          <View style={[s.statusBadge, { backgroundColor: getStatusColor(theme, item.status) }]}>
            <Text style={s.statusBadgeText}>{statusLabelLocal}</Text>
          </View>
          {isOccupied && (
            <View style={s.ratingBadge}>
              <MaterialIcons name="star" size={14} color={theme.colors.primary} />
              <Text style={s.ratingText}>{(4.5 + (index % 5) * 0.1).toFixed(1)}</Text>
            </View>
          )}
        </View>

        <View style={s.cardContent}>
          <View style={s.titleRow}>
            <View style={{ flex: 1 }}>
              <Text style={s.cardTitle} numberOfLines={1}>
                {item.description || item.address}
              </Text>
              <View style={s.locationRow}>
                <MaterialIcons name="location-on" size={14} color={theme.colors.textMuted} />
                <Text style={s.locationText}>
                  {item.city || '—'} / {item.district || '—'}
                </Text>
              </View>
            </View>
            <View style={s.priceCol}>
              <Text style={s.priceText}>
                {formatCurrency(item.monthly_rent)}
                <Text style={s.priceUnit}>/ay</Text>
              </Text>
            </View>
          </View>

          <View style={s.infoGrid}>
            <View style={s.infoItem}>
              <View style={s.infoIcon}>
                <MaterialIcons
                  name={isOccupied ? 'person' : 'person-add'}
                  size={20}
                  color={theme.colors.textSecondary}
                />
              </View>
              <View>
                <Text style={s.infoLabel}>KİRACI</Text>
                <Text style={[s.infoValue, !isOccupied && { color: theme.colors.textMuted }]}>
                  {isOccupied ? (tenantName || 'Kiracı mevcut') : 'Kiracı aranıyor'}
                </Text>
              </View>
            </View>

            <View style={s.infoItem}>
              <View style={s.infoIcon}>
                <MaterialIcons
                  name={isMaintenance ? 'build' : isOccupied ? 'calendar-today' : 'verified'}
                  size={20}
                  color={theme.colors.textSecondary}
                />
              </View>
              <View>
                <Text style={s.infoLabel}>
                  {isMaintenance ? 'SERVİS TARİHİ' : isOccupied ? 'SONRAKİ ÖDEME' : 'HAZIR'}
                </Text>
                <Text style={[
                  s.infoValue,
                  isOccupied && { color: theme.colors.primary },
                  !isOccupied && !isMaintenance && { color: theme.colors.success },
                  isMaintenance && { color: theme.colors.warning },
                ]}>
                  {isMaintenance
                    ? 'Bakım devam ediyor'
                    : isOccupied && item.rent_day
                      ? formatRentDay(item.rent_day)
                      : !isOccupied
                        ? 'Hemen girilebilir'
                        : '-'}
                </Text>
              </View>
            </View>
          </View>

          <View style={s.bottomRow}>
            <View style={s.metaRow}>
              <View style={s.metaItem}>
                <MaterialIcons name="square-foot" size={18} color={theme.colors.textMuted} />
                <Text style={s.metaText}>{item.area || '120'}m²</Text>
              </View>
              <View style={s.metaItem}>
                <MaterialIcons name="king-bed" size={18} color={theme.colors.textMuted} />
                <Text style={s.metaText}>
                  {item.description?.includes('3+1') ? '3+1'
                    : item.description?.includes('2+1') ? '2+1' : '1+1'}
                </Text>
              </View>
            </View>
            <View style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
              <TouchableOpacity
                style={s.detailsBtn}
                onPress={() => router.push(`/${userRole}/property-detail?id=${item.id}` as any)}
              >
                <Text style={s.detailsBtnText}>Detaylar</Text>
                <MaterialIcons name="keyboard-arrow-right" size={16} color={theme.colors.primary} />
              </TouchableOpacity>
              {canEditProperties && (
                <TouchableOpacity
                  style={s.editBtn}
                  onPress={() => router.push(`/agent/edit-property?id=${item.id}` as any)}
                >
                  <MaterialIcons name="edit" size={15} color={theme.colors.textSecondary} />
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const FILTERS: { key: FilterType; label: string }[] = [
    { key: 'all', label: 'Tümü' },
    { key: 'occupied', label: 'Kirada' },
    { key: 'vacant', label: 'Boş' },
    { key: 'maintenance', label: 'Bakımda' },
  ];

  if (userLoading) return null;

  return (
    <AnimatedScreen type="fade">
      <View style={s.container}>
        <AnimatedHeaderFlatList
          headerHeight={110}
          glassHeader
          headerContent={
            <View style={{ width: '100%' }}>
              <View style={s.headerTop}>
                <View style={s.headerLeft}>
                  <Text style={s.headerTitle}>{ROLE_TITLE[userRole] ?? 'Mülkler'}</Text>
                </View>
                <View style={s.headerRight}>
                  <TouchableOpacity style={s.headerIconBtn} onPress={() => setShowSortModal(true)}>
                    <MaterialIcons name="sort" size={24} color={theme.colors.textSecondary} />
                  </TouchableOpacity>
                  {canEditProperties && (
                    <TouchableOpacity style={s.addBtn} onPress={() => router.push('/agent/create-property')}>
                      <MaterialIcons name="add" size={24} color={theme.colors.textInverse} />
                    </TouchableOpacity>
                  )}
                  {(userRole === 'agent' || userRole === 'employee') && <OfficeAvatarMenu />}
                </View>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={s.filterScroll}
              >
                {FILTERS.map(f => (
                  <TouchableOpacity
                    key={f.key}
                    style={[s.filterChip, activeFilter === f.key && s.filterChipActive]}
                    onPress={() => setActiveFilter(f.key)}
                    activeOpacity={0.8}
                  >
                    <Text style={[s.filterText, activeFilter === f.key && s.filterTextActive]}>
                      {f.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          }
          data={displayProperties}
          renderItem={renderProperty}
          keyExtractor={(item) => item.id?.toString()}
          contentContainerStyle={s.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={theme.colors.primary} />
          }
          ListHeaderComponent={
            loading ? (
              <View style={{ gap: 20 }}>
                {[1, 2, 3].map(i => (
                  <View key={i} style={s.card}>
                    <ShimmerPlaceholder width="100%" height={220} borderRadius={0} />
                    <View style={s.cardContent}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 }}>
                        <View style={{ width: '60%' }}>
                          <ShimmerPlaceholder height={20} width="90%" borderRadius={4} style={{ marginBottom: 8 }} />
                          <ShimmerPlaceholder height={14} width="50%" borderRadius={4} />
                        </View>
                        <ShimmerPlaceholder height={24} width={80} borderRadius={4} />
                      </View>
                      <ShimmerPlaceholder height={70} width="100%" borderRadius={8} style={{ marginBottom: 16 }} />
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <ShimmerPlaceholder height={20} width={100} borderRadius={4} />
                        <ShimmerPlaceholder height={30} width={80} borderRadius={15} />
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            ) : null
          }
          ListEmptyComponent={
            !loading && displayProperties.length === 0 ? (
              <View style={s.emptyContainer}>
                <MaterialIcons name="apartment" size={48} color={theme.colors.textMuted} />
                <Text style={s.emptyText}>Mülk bulunamadı</Text>
                <Text style={s.emptySubtext}>Filtrelerinizi değiştirmeyi deneyin</Text>
              </View>
            ) : null
          }
        />

        <Modal visible={showSortModal} transparent animationType="slide" onRequestClose={() => setShowSortModal(false)}>
          <Pressable style={s.modalOverlay} onPress={() => setShowSortModal(false)}>
            <View style={s.modalContent}>
              <Text style={s.modalTitle}>Sırala</Text>
              {SORT_OPTIONS.map(s_opt => (
                <TouchableOpacity
                  key={s_opt.key}
                  style={[s.sortOption, sortBy === s_opt.key && s.sortOptionActive]}
                  onPress={() => { setSortBy(s_opt.key); setShowSortModal(false); }}
                >
                  <Text style={[s.sortOptionText, sortBy === s_opt.key && { color: theme.colors.primary }]}>
                    {s_opt.label}
                  </Text>
                  {sortBy === s_opt.key && <Ionicons name="checkmark" size={18} color={theme.colors.primary} />}
                </TouchableOpacity>
              ))}
            </View>
          </Pressable>
        </Modal>
      </View>
    </AnimatedScreen>
  );
}

const useStyles = createThemedStyles((theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  headerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 },
  headerLeft: { flexDirection: 'row', alignItems: 'center' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerIconBtn: { padding: 8 },
  headerTitle: { fontSize: 22, fontWeight: '700', color: theme.colors.textSecondary },
  addBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center' },
  filterScroll: { paddingHorizontal: 16, gap: 10, paddingBottom: 14 },
  filterChip: { height: 36, paddingHorizontal: 18, borderRadius: 18, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, justifyContent: 'center', alignItems: 'center' },
  filterChipActive: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  filterText: { fontSize: 13, fontWeight: '500', color: theme.colors.textSecondary },
  filterTextActive: { color: theme.colors.white, fontWeight: '600' },
  listContent: { padding: 16, paddingBottom: 100, gap: 20 },
  card: { backgroundColor: theme.colors.surface, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: theme.colors.border, ...theme.shadows.sm },
  cardImageWrap: { width: '100%', aspectRatio: 16 / 10 },
  cardImage: { width: '100%', height: '100%' },
  statusBadge: { position: 'absolute', top: 14, left: 14, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 15 },
  statusBadgeText: { color: theme.colors.white, fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  ratingBadge: { position: 'absolute', bottom: 14, right: 14, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: theme.colors.surface, paddingHorizontal: 8, paddingVertical: 5, borderRadius: 8, ...theme.shadows.sm },
  ratingText: { fontSize: 12, fontWeight: '700', color: theme.colors.textSecondary },
  cardContent: { padding: 18 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 },
  cardTitle: { fontSize: 18, fontWeight: '700', color: theme.colors.textSecondary, flex: 1, marginRight: 12 },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 4 },
  locationText: { fontSize: 13, color: theme.colors.textMuted },
  priceCol: { alignItems: 'flex-end' },
  priceText: { fontSize: 20, fontWeight: '900', color: theme.colors.primary },
  priceUnit: { fontSize: 12, fontWeight: '400', color: theme.colors.textMuted },
  infoGrid: { flexDirection: 'row', gap: 16, marginTop: 16, paddingVertical: 16, borderTopWidth: 1, borderBottomWidth: 1, borderColor: theme.colors.border },
  infoItem: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  infoIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: theme.colors.surface2, alignItems: 'center', justifyContent: 'center' },
  infoLabel: { fontSize: 9, fontWeight: '700', color: theme.colors.textMuted, textTransform: 'uppercase' },
  infoValue: { fontSize: 13, fontWeight: '600', color: theme.colors.textSecondary },
  bottomRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16 },
  metaRow: { flexDirection: 'row', gap: 16 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 13, fontWeight: '500', color: theme.colors.textMuted },
  detailsBtn: { flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: theme.colors.primaryLight, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 15 },
  detailsBtnText: { fontSize: 13, fontWeight: '700', color: theme.colors.primary },
  editBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: theme.colors.surface2, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: theme.colors.border },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  emptyText: { fontSize: 18, fontWeight: '600', color: theme.colors.textSecondary, marginTop: 12 },
  emptySubtext: { fontSize: 14, color: theme.colors.textMuted },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: theme.colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, paddingBottom: 40 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: theme.colors.textPrimary, marginBottom: 20 },
  sortOption: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  sortOptionActive: { backgroundColor: theme.colors.primaryLight, marginHorizontal: -24, paddingHorizontal: 24 },
  sortOptionText: { fontSize: 16, fontWeight: '500', color: theme.colors.textPrimary },
}));
