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

// ═══ COLORS (matching HTML design) ═══
const c = {
  primary: '#FF5722',
  softBrown: '#5D4037',
  cream: '#FDFBF7',
  cardBg: '#FFFFFF',
  textMuted: '#5D4037',
  border: 'rgba(93,64,55,0.08)',
  badgeRented: '#FF5722',
  badgeVacant: '#22C55E',
  badgeMaintenance: '#F59E0B',
};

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
    } catch (err) {
      console.error('Load properties error:', err);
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
      case 'occupied': return c.badgeRented;
      case 'vacant': return c.badgeVacant;
      case 'maintenance': return c.badgeMaintenance;
      default: return c.textMuted;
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
              <MaterialIcons name="star" size={14} color={c.primary} />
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
                <MaterialIcons name="location-on" size={14} color={c.textMuted + '99'} />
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
                  color={c.softBrown + 'B3'}
                />
              </View>
              <View>
                <Text style={s.infoLabel}>KİRACI</Text>
                <Text style={[s.infoValue, !isOccupied && { color: c.textMuted + '66' }]}>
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
                  color={c.softBrown + 'B3'}
                />
              </View>
              <View>
                <Text style={s.infoLabel}>
                  {isMaintenance ? 'SERVİS TARİHİ' : isOccupied ? 'SONRAKİ ÖDEME' : 'HAZIR'}
                </Text>
                <Text style={[
                  s.infoValue,
                  isOccupied && { color: c.primary },
                  !isOccupied && !isMaintenance && { color: '#22C55E' },
                  isMaintenance && { color: c.badgeMaintenance },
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
                <MaterialIcons name="square-foot" size={18} color={c.textMuted + '99'} />
                <Text style={s.metaText}>120m²</Text>
              </View>
              <View style={s.metaItem}>
                <MaterialIcons name="king-bed" size={18} color={c.textMuted + '99'} />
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
              <MaterialIcons name="keyboard-arrow-right" size={16} color={c.primary} />
            </TouchableOpacity>
            {canEditProperties && (
              <TouchableOpacity
                style={s.editBtn}
                onPress={() => router.push(`/agent/edit-property?id=${item.id}` as any)}
              >
                <MaterialIcons name="edit" size={15} color={c.softBrown} />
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
      <StatusBar barStyle="dark-content" backgroundColor={c.cream} />

      {/* ═══ HEADER ═══ */}
      <View style={[s.header, { paddingTop: insets.top + 8 }]}>
        <View style={s.headerTop}>
          <View style={s.headerLeft}>
            <TouchableOpacity onPress={() => router.back()} style={s.headerIconBtn}>
              <MaterialIcons name="menu" size={24} color={c.softBrown} />
            </TouchableOpacity>
            <Text style={s.headerTitle}>Portföy</Text>
          </View>
          <View style={s.headerRight}>
            <TouchableOpacity style={s.headerIconBtn}>
              <MaterialIcons name="search" size={24} color={c.softBrown} />
            </TouchableOpacity>
            <TouchableOpacity style={s.notifBtn}>
              <MaterialIcons name="notifications" size={22} color={c.primary} />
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
            <MaterialIcons name="sort" size={16} color={c.softBrown + '99'} />
            <Text style={s.sortText}>Kira Ödeme Tarihine Göre</Text>
          </View>
          <MaterialIcons name="expand-more" size={20} color={c.softBrown + '66'} />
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
            <MaterialIcons name="apartment" size={48} color={c.textMuted + '66'} />
          </View>
          <Text style={s.emptyText}>
            {activeFilter === 'all' ? 'Henüz mülk yok' : `${FILTERS.find(f => f.key === activeFilter)?.label} mülk bulunamadı`}
          </Text>
          <Text style={s.emptySubtext}>
            {activeFilter === 'all' ? 'İlk mülkünüzü ekleyerek başlayın' : 'Filtrelerinizi değiştirmeyi deneyin'}
          </Text>
          {activeFilter === 'all' && (
            <TouchableOpacity style={s.emptyButton} onPress={() => router.push('/agent/create-property')}>
              <MaterialIcons name="add" size={20} color="#FFF" />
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
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={c.primary} />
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
  container: { flex: 1, backgroundColor: c.cream },


  // HEADER
  header: {
    backgroundColor: c.cream + 'CC',
    borderBottomWidth: 1,
    borderBottomColor: c.border,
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
  headerTitle: { fontSize: 22, fontWeight: '700', color: c.softBrown, letterSpacing: -0.5 },
  notifBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: c.primary + '15',
    alignItems: 'center', justifyContent: 'center',
  },

  // FILTERS
  filterScroll: { paddingHorizontal: 16, gap: 10, paddingBottom: 14 },
  filterChip: {
    height: 36,
    paddingHorizontal: 18,
    borderRadius: 9999,
    backgroundColor: c.cardBg,
    borderWidth: 1,
    borderColor: c.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterChipActive: {
    backgroundColor: c.primary,
    borderColor: c.primary,
    shadowColor: c.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  filterText: { fontSize: 13, fontWeight: '500', color: c.softBrown },
  filterTextActive: { color: '#FFF', fontWeight: '600' },

  // SORT
  sortBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  sortLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sortText: { fontSize: 11, fontWeight: '600', color: c.softBrown + '99', textTransform: 'uppercase', letterSpacing: 0.5 },

  // LIST
  listContent: { padding: 16, paddingBottom: 20, gap: 20 },

  // CARD
  card: {
    backgroundColor: c.cardBg,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: c.border,
    shadowColor: '#000',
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
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  statusBadgeText: {
    color: '#FFF',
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
    backgroundColor: 'rgba(255,255,255,0.92)',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  ratingText: { fontSize: 12, fontWeight: '700', color: c.softBrown },

  // CARD CONTENT
  cardContent: { padding: 18 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 },
  cardTitle: { fontSize: 18, fontWeight: '700', color: c.softBrown, flex: 1, marginRight: 12 },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 4 },
  locationText: { fontSize: 13, color: c.textMuted + '99' },
  priceCol: { alignItems: 'flex-end' },
  priceText: { fontSize: 20, fontWeight: '900', color: c.primary },
  priceUnit: { fontSize: 12, fontWeight: '400', color: c.textMuted + '99' },

  // INFO GRID
  infoGrid: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 16,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: c.border,
  },
  infoItem: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  infoIcon: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: c.softBrown + '08',
    alignItems: 'center', justifyContent: 'center',
  },
  infoLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: c.softBrown + '66',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  infoValue: { fontSize: 13, fontWeight: '600', color: c.softBrown },

  // BOTTOM
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  metaRow: { flexDirection: 'row', gap: 16 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 13, fontWeight: '500', color: c.textMuted + '99' },
  detailsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: c.primary + '0D',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 9999,
  },
  detailsBtnText: { fontSize: 13, fontWeight: '700', color: c.primary },
  editBtn: {
    marginLeft: 10,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: c.softBrown + '14',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: c.border,
  },

  // EMPTY
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  emptyIcon: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: c.softBrown + '0A',
    justifyContent: 'center', alignItems: 'center', marginBottom: 16,
  },
  emptyText: { fontSize: 18, fontWeight: '600', color: c.softBrown, marginBottom: 4 },
  emptySubtext: { fontSize: 14, color: c.textMuted + '99', marginBottom: 24 },
  emptyButton: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: c.primary, borderRadius: 12,
    paddingVertical: 12, paddingHorizontal: 20,
    shadowColor: c.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4,
  },
  emptyButtonText: { color: '#FFF', fontSize: 16, fontWeight: '600' },

});



