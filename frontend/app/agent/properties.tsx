import React, { useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, FlatList, Image,
  StatusBar, RefreshControl, ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../../services/supabase';
import ShimmerPlaceholder from '../../components/Shared/ShimmerPlaceholder';
import { PROPERTY_IMAGES, getStatusLabel, formatRentDay } from '../../utils/propertyHelpers';
import { theme } from '../theme';

// PROPERTY_IMAGES → utils/propertyHelpers.ts'den import ediliyor

type FilterType = 'all' | 'occupied' | 'vacant' | 'maintenance';

const FILTERS: { key: FilterType; label: string }[] = [
  { key: 'all', label: 'Tüm Mülkler' },
  { key: 'occupied', label: 'Kirada' },
  { key: 'vacant', label: 'Boş' },
  { key: 'maintenance', label: 'Bakımda' },
];

export default function PropertiesListScreen() {
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [properties, setProperties] = useState<any[]>([]);
  const [activeFilter, setActiveFilter] = useState<FilterType>('all');
  const [userRole, setUserRole] = useState<string>('agent');
  const canEditProperties = userRole !== 'tenant';

  useFocusEffect(
    useCallback(() => {
      loadProperties();
    }, [])
  );

  const loadProperties = async () => {
    try {
      // Kullanıcı bilgilerini al
      const userStr = await AsyncStorage.getItem('user_data');
      const user = userStr ? JSON.parse(userStr) : null;
      if (user) {
        setUserRole(user.role);      }

      let query = supabase
        .from('properties')
        .select('*, landlord:users!properties_landlord_id_fkey(full_name), tenant:users!properties_tenant_id_fkey(full_name)')
        .order('created_at', { ascending: false });

      // Ev sahibi sadece kendi mülklerini görsün
      if (user?.role === 'landlord') {
        query = query.eq('landlord_id', user.id);
      }

      const { data, error } = await query;

      if (error) {
        // Fallback — basit sorgu
        let fallback = supabase.from('properties').select('*').order('created_at', { ascending: false });
        if (user?.role === 'landlord') {
          fallback = fallback.eq('landlord_id', user.id);
        }
        const { data: simpleData } = await fallback;
        setProperties(simpleData || []);
      } else {
        setProperties(data || []);
      }
    } catch {
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    loadProperties();
  };

  // ═══ FILTER ═══

  // ═══ FILTER ═══
  const filteredProperties = activeFilter === 'all'
    ? properties
    : properties.filter(p => p.status === activeFilter);

  // getStatusLabel → utils/propertyHelpers.ts'den import ediliyor

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'occupied': return theme.colors.primary;
      case 'vacant': return theme.colors.success;
      case 'maintenance': return theme.colors.warning;
      default: return theme.colors.textSecondary;
    }
  };

  // getPropertyImage + formatRentDay → utils/propertyHelpers.ts'den import ediliyor

  // ═══ PROPERTY CARD ═══
  const renderProperty = ({ item, index }: { item: any; index: number }) => {
    const isOccupied = item.status === 'occupied';
    const isMaintenance = item.status === 'maintenance';

    return (
      <TouchableOpacity
        style={s.card}
        onPress={() => router.push(`/agent/property-detail?id=${item.id}` as any)}
        activeOpacity={0.9}
      >
        {/* Image */}
        <View style={[s.cardImageWrap, isMaintenance && { opacity: 0.7 }]}>
          <Image
            source={{ uri: PROPERTY_IMAGES[index % PROPERTY_IMAGES.length] }}
            style={s.cardImage}
            resizeMode="cover"
          />
          {/* Status Badge */}
          <View style={[s.statusBadge, { backgroundColor: getStatusColor(item.status) }]}>
            <Text style={s.statusBadgeText}>{getStatusLabel(item.status)}</Text>
          </View>
          {/* Rating */}
          {isOccupied && (
            <View style={s.ratingBadge}>
              <MaterialIcons name="star" size={14} color={theme.colors.primary} />
              <Text style={s.ratingText}>{(4.5 + Math.random() * 0.5).toFixed(1)}</Text>
            </View>
          )}
        </View>

        {/* Content */}
        <View style={s.cardContent}>
          {/* Title + Price Row */}
          <View style={s.titleRow}>
            <View style={{ flex: 1 }}>
              <Text style={s.cardTitle} numberOfLines={1}>
                {item.description || item.address}
              </Text>
              <View style={s.locationRow}>
                <MaterialIcons name="location-on" size={14} color={theme.colors.textMuted} />
                <Text style={s.locationText}>
                  {item.city || 'Düzce'} / {item.district || 'Merkez'}
                </Text>
              </View>
            </View>
            <View style={s.priceCol}>
              <Text style={s.priceText}>
                ₺{item.monthly_rent?.toLocaleString('tr-TR')}
                <Text style={s.priceUnit}>/ay</Text>
              </Text>
            </View>
          </View>

          {/* Info Grid */}
          <View style={s.infoGrid}>
            {/* Tenant */}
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
                  {isOccupied
                    ? (item.tenant?.full_name || 'Kiracı mevcut')
                    : 'Kiracı aranıyor'}
                </Text>
              </View>
            </View>

            {/* Next Payment / Status */}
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

          {/* Bottom Row */}
          <View style={s.bottomRow}>
            <View style={s.metaRow}>
              <View style={s.metaItem}>
                <MaterialIcons name="square-foot" size={18} color={theme.colors.textMuted} />
                <Text style={s.metaText}>120m²</Text>
              </View>
              <View style={s.metaItem}>
                <MaterialIcons name="king-bed" size={18} color={theme.colors.textMuted} />
                <Text style={s.metaText}>
                  {item.description?.includes('3+1') ? '3+1'
                    : item.description?.includes('2+1') ? '2+1' : '1+1'}
                </Text>
              </View>
            </View>
            <TouchableOpacity
              style={s.detailsBtn}
              onPress={() => router.push(`/agent/property-detail?id=${item.id}` as any)}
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
      </TouchableOpacity>
    );
  };

  // ═══ LOADING ═══
  // Loading state moved inside the main return for Skeleton view

  return (
    <View style={s.container}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />

      {/* ═══ HEADER ═══ */}
      <View style={[s.header, { paddingTop: insets.top + 8 }]}>
        <View style={s.headerTop}>
          <View style={s.headerLeft}>
            <TouchableOpacity onPress={() => router.back()} style={s.headerIconBtn}>
              <MaterialIcons name="menu" size={24} color={theme.colors.textSecondary} />
            </TouchableOpacity>
            <Text style={s.headerTitle}>Portföy</Text>
          </View>
          <View style={s.headerRight}>
            <TouchableOpacity style={s.headerIconBtn}>
              <MaterialIcons name="search" size={24} color={theme.colors.textSecondary} />
            </TouchableOpacity>
            <TouchableOpacity style={s.notifBtn}>
              <MaterialIcons name="notifications" size={22} color={theme.colors.primary} />
            </TouchableOpacity>
          </View>
        </View>

        {/* ═══ FILTER CHIPS ═══ */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.filterScroll}
        >
          {FILTERS.map(f => (
            <TouchableOpacity
              key={f.key}
              style={[
                s.filterChip,
                activeFilter === f.key && s.filterChipActive,
              ]}
              onPress={() => setActiveFilter(f.key)}
              activeOpacity={0.8}
            >
              <Text style={[
                s.filterText,
                activeFilter === f.key && s.filterTextActive,
              ]}>
                {f.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* ═══ SORT BAR ═══ */}
        <View style={s.sortBar}>
          <View style={s.sortLeft}>
            <MaterialIcons name="sort" size={16} color={theme.colors.textMuted} />
            <Text style={s.sortText}>Kira Ödeme Tarihine Göre</Text>
          </View>
          <MaterialIcons name="expand-more" size={20} color={theme.colors.textMuted} />
        </View>
      </View>

      {/* ═══ PROPERTY LIST ═══ */}
      {loading ? (
        <ScrollView contentContainerStyle={s.listContent} showsVerticalScrollIndicator={false}>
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
        </ScrollView>
      ) : filteredProperties.length === 0 ? (
        <View style={s.emptyContainer}>
          <View style={s.emptyIcon}>
            <MaterialIcons name="apartment" size={48} color={theme.colors.textMuted} />
          </View>
          <Text style={s.emptyText}>
            {activeFilter === 'all' ? 'Henüz mülk yok' : `${FILTERS.find(f => f.key === activeFilter)?.label} mülk bulunamadı`}
          </Text>
          <Text style={s.emptySubtext}>
            {activeFilter === 'all' ? 'İlk mülkünüzü ekleyerek başlayın' : 'Filtrelerinizi değiştirmeyi deneyin'}
          </Text>
          {activeFilter === 'all' && (
            <TouchableOpacity style={s.emptyButton} onPress={() => router.push('/agent/create-property')}>
              <MaterialIcons name="add" size={20} color={theme.colors.white} />
              <Text style={s.emptyButtonText}>Mülk Oluştur</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : (
        <FlatList
          data={filteredProperties}
          renderItem={renderProperty}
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

// ═══════════════════════════════════════════════════════════════
// STYLES
// ═══════════════════════════════════════════════════════════════

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },


  // HEADER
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
  headerTitle: { fontSize: 22, fontWeight: '700', color: theme.colors.textSecondary, letterSpacing: -0.5 },
  notifBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: theme.colors.primaryLight,
    alignItems: 'center', justifyContent: 'center',
  },

  // FILTERS
  filterScroll: { paddingHorizontal: 16, gap: 10, paddingBottom: 14 },
  filterChip: {
    height: 36,
    paddingHorizontal: 18,
    borderRadius: 9999,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterChipActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
    shadowColor: theme.colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  filterText: { fontSize: 13, fontWeight: '500', color: theme.colors.textSecondary },
  filterTextActive: { color: theme.colors.white, fontWeight: '600' },

  // SORT
  sortBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  sortLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sortText: { fontSize: 11, fontWeight: '600', color: theme.colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5 },

  // LIST
  listContent: { padding: 16, paddingBottom: 20, gap: 20 },

  // CARD
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: theme.colors.border,
    shadowColor: theme.colors.dark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  cardImageWrap: {
    width: '100%',
    aspectRatio: 16 / 10,
    overflow: 'hidden',
  },
  cardImage: {
    width: '100%',
    height: '100%',
  },
  statusBadge: {
    position: 'absolute',
    top: 14,
    left: 14,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 9999,
    shadowColor: theme.colors.dark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  statusBadgeText: {
    color: theme.colors.white,
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1.5,
  },
  ratingBadge: {
    position: 'absolute',
    bottom: 14,
    right: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.surface,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    shadowColor: theme.colors.dark,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  ratingText: { fontSize: 12, fontWeight: '700', color: theme.colors.textSecondary },

  // CARD CONTENT
  cardContent: { padding: 18 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 },
  cardTitle: { fontSize: 18, fontWeight: '700', color: theme.colors.textSecondary, flex: 1, marginRight: 12 },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 4 },
  locationText: { fontSize: 13, color: theme.colors.textMuted },
  priceCol: { alignItems: 'flex-end' },
  priceText: { fontSize: 20, fontWeight: '900', color: theme.colors.primary },
  priceUnit: { fontSize: 12, fontWeight: '400', color: theme.colors.textMuted },

  // INFO GRID
  infoGrid: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 16,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: theme.colors.border,
  },
  infoItem: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  infoIcon: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: theme.colors.surface2,
    alignItems: 'center', justifyContent: 'center',
  },
  infoLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: theme.colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  infoValue: { fontSize: 13, fontWeight: '600', color: theme.colors.textSecondary },

  // BOTTOM
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  metaRow: { flexDirection: 'row', gap: 16 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 13, fontWeight: '500', color: theme.colors.textMuted },
  detailsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: theme.colors.primaryLight,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 9999,
  },
  detailsBtnText: { fontSize: 13, fontWeight: '700', color: theme.colors.primary },
  editBtn: {
    marginLeft: 10,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: theme.colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },

  // EMPTY
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  emptyIcon: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: theme.colors.surface2,
    justifyContent: 'center', alignItems: 'center', marginBottom: 16,
  },
  emptyText: { fontSize: 18, fontWeight: '600', color: theme.colors.textSecondary, marginBottom: 4 },
  emptySubtext: { fontSize: 14, color: theme.colors.textMuted, marginBottom: 24 },
  emptyButton: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: theme.colors.primary, borderRadius: 12,
    paddingVertical: 12, paddingHorizontal: 20,
    shadowColor: theme.colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4,
  },
  emptyButtonText: { color: theme.colors.white, fontSize: 16, fontWeight: '600' },

});



