import React, { useState, useCallback, useMemo } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  ActivityIndicator, StatusBar, Modal, Pressable, Image, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../services/supabase';
import { theme } from '../theme';
import { tr } from '../translations';
import { PROPERTY_IMAGES, getStatusLabel } from '../../utils/propertyHelpers';

// PROPERTY_IMAGES, getStatusLabel → utils/propertyHelpers.ts'den import ediliyor
const getPropertyImage = (index: number): string =>
  PROPERTY_IMAGES[index % PROPERTY_IMAGES.length];

const formatCurrency = (amount: number): string =>
  `₺${Number(amount || 0).toLocaleString('tr-TR')}`;

type FilterType = 'all' | 'occupied' | 'vacant';
type SortType = 'newest' | 'price_asc' | 'price_desc' | 'alphabetical';

const FILTERS: { key: FilterType; label: string }[] = [
  { key: 'all', label: 'Tümü' },
  { key: 'occupied', label: 'Kiralık' },
  { key: 'vacant', label: 'Boş' },
];

const SORT_OPTIONS: { key: SortType; label: string }[] = [
  { key: 'newest', label: 'Yeni Eklenen' },
  { key: 'price_asc', label: 'Kira ↑ (Düşükten)' },
  { key: 'price_desc', label: 'Kira ↓ (Yüksekten)' },
  { key: 'alphabetical', label: 'Alfabetik' },
];

export default function LandlordPropertiesScreen() {
  const [loading, setLoading] = useState(true);
  const [properties, setProperties] = useState<any[]>([]);
  const [activeFilter, setActiveFilter] = useState<FilterType>('all');
  const [sortBy, setSortBy] = useState<SortType>('newest');
  const [showSortModal, setShowSortModal] = useState(false);

  const loadProperties = async () => {
    try {
      const userStr = await AsyncStorage.getItem('user_data');
      if (!userStr) {
        setLoading(false);
        return;
      }
      const user = JSON.parse(userStr);

      const { data, error } = await supabase
        .from('properties')
        .select('*, tenant:users!properties_tenant_id_fkey(full_name)')
        .eq('landlord_id', user.id)
        .order('created_at', { ascending: false });

      if (error) {
        // Fallback — basit sorgu
        const { data: simpleData } = await supabase
          .from('properties')
          .select('*')
          .eq('landlord_id', user.id)
          .order('created_at', { ascending: false });
        setProperties(simpleData || []);
      } else {
        setProperties(data || []);
      }
    } catch (err) {
      console.error('Load landlord properties error:', err);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      loadProperties();
    }, [])
  );

  const displayProperties = useMemo(() => {
    let list = properties.filter(
      p => activeFilter === 'all' || p.status === activeFilter
    );
    switch (sortBy) {
      case 'price_asc':
        list = [...list].sort((a, b) => (a.monthly_rent || 0) - (b.monthly_rent || 0));
        break;
      case 'price_desc':
        list = [...list].sort((a, b) => (b.monthly_rent || 0) - (a.monthly_rent || 0));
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

  const getStatusBadgeStyle = (status: string) => {
    switch (status) {
      case 'occupied':
        return {
          bg: theme.colors.successLight,
          text: theme.colors.successText,
        };
      case 'vacant':
        return {
          bg: theme.colors.warningLight,
          text: theme.colors.warningText,
        };
      default:
        return {
          bg: theme.colors.surface2,
          text: theme.colors.textSecondary,
        };
    }
  };

  const renderProperty = ({ item, index }: { item: any; index: number }) => {
    const isOccupied = item.status === 'occupied';
    const badgeStyle = getStatusBadgeStyle(item.status);
    const tenantName =
      item.tenant?.full_name || item.tenant_name || null;

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => router.push(`/landlord/property-detail?id=${item.id}` as any)}
        activeOpacity={0.85}
        accessibilityLabel={`${item.address} mülk detayı`}
      >
        {/* Görsel */}
        <View style={styles.cardImageWrap}>
          <Image
            source={{ uri: getPropertyImage(index) }}
            style={styles.cardImage}
            resizeMode="cover"
          />
          {/* Durum rozeti */}
          <View style={[styles.statusBadge, { backgroundColor: badgeStyle.bg }]}>
            <Text style={[styles.statusBadgeText, { color: badgeStyle.text }]}>
              {getStatusLabel(item.status)}
            </Text>
          </View>
        </View>

        {/* İçerik */}
        <View style={styles.cardContent}>
          {/* Başlık + Fiyat */}
          <View style={styles.titleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle} numberOfLines={1}>
                {item.description || item.address}
              </Text>
              <View style={styles.locationRow}>
                <Ionicons name="location-outline" size={13} color={theme.colors.textMuted} />
                <Text style={styles.locationText}>
                  {item.city || '—'} / {item.district || '—'}
                </Text>
              </View>
            </View>
            <View style={styles.priceCol}>
              <Text style={styles.priceText}>
                {formatCurrency(item.monthly_rent)}
              </Text>
              <Text style={styles.priceUnit}>/ay</Text>
            </View>
          </View>

          {/* Kiracı bilgisi */}
          <View style={styles.tenantRow}>
            <Ionicons
              name={isOccupied ? 'person' : 'person-add-outline'}
              size={15}
              color={
                isOccupied ? theme.colors.success : theme.colors.textMuted
              }
            />
            <Text
              style={[
                styles.tenantText,
                { color: isOccupied ? theme.colors.successText : theme.colors.textMuted },
              ]}
            >
              {isOccupied
                ? tenantName || 'Kiracı mevcut'
                : 'Kiracı aranıyor'}
            </Text>
          </View>

          {/* Alt satır */}
          <View style={styles.bottomRow}>
            {item.rent_day ? (
              <Text style={styles.rentDayText}>
                Her ayın {item.rent_day}. günü
              </Text>
            ) : (
              <View />
            )}
            <View style={styles.detailsBtn}>
              <Text style={styles.detailsBtnText}>Detaylar</Text>
              <Ionicons name="chevron-forward" size={14} color={theme.colors.primary} />
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Mülklerim</Text>
        <TouchableOpacity
          onPress={() => setShowSortModal(true)}
          style={styles.sortButton}
          accessibilityLabel="Sırala"
        >
          <Ionicons name="funnel-outline" size={20} color={theme.colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Filtre Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {FILTERS.map(f => (
          <TouchableOpacity
            key={f.key}
            style={[styles.chip, activeFilter === f.key && styles.chipActive]}
            onPress={() => setActiveFilter(f.key)}
            activeOpacity={0.8}
            accessibilityLabel={f.label}
          >
            <Text
              style={[
                styles.chipText,
                activeFilter === f.key && styles.chipTextActive,
              ]}
            >
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Sayım */}
      <Text style={styles.countText}>{displayProperties.length} mülk</Text>

      {loading ? (
        <ActivityIndicator
          style={{ flex: 1 }}
          size="large"
          color={theme.colors.primary}
        />
      ) : (
        <FlatList
          data={displayProperties}
          keyExtractor={item => item.id?.toString()}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons
                name="business-outline"
                size={56}
                color={theme.colors.textMuted}
              />
              <Text style={styles.emptyTitle}>Mülk bulunamadı</Text>
              <Text style={styles.emptySubtext}>
                {activeFilter !== 'all'
                  ? 'Filtrelerinizi değiştirmeyi deneyin'
                  : 'Henüz size atanmış mülk bulunmuyor'}
              </Text>
            </View>
          }
          renderItem={renderProperty}
        />
      )}

      {/* Sıralama Modal */}
      <Modal
        visible={showSortModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowSortModal(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setShowSortModal(false)}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Sırala</Text>
            {SORT_OPTIONS.map(s => (
              <TouchableOpacity
                key={s.key}
                style={[
                  styles.sortOption,
                  sortBy === s.key && styles.sortOptionActive,
                ]}
                onPress={() => {
                  setSortBy(s.key);
                  setShowSortModal(false);
                }}
                accessibilityLabel={s.label}
              >
                <Text
                  style={[
                    styles.sortOptionText,
                    sortBy === s.key && { color: theme.colors.primary },
                  ]}
                >
                  {s.label}
                </Text>
                {sortBy === s.key && (
                  <Ionicons
                    name="checkmark"
                    size={18}
                    color={theme.colors.primary}
                  />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    backgroundColor: theme.colors.background,
  },
  headerTitle: {
    fontSize: theme.fontSize.xxl,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
  },
  sortButton: {
    width: 40,
    height: 40,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Filtreler
  filterRow: {
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  chip: {
    height: 36,
    paddingHorizontal: theme.spacing.lg,
    borderRadius: theme.borderRadius.round,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  chipText: {
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.medium,
    color: theme.colors.textSecondary,
  },
  chipTextActive: {
    color: theme.colors.textInverse,
    fontWeight: theme.fontWeight.semibold,
  },

  // Sayım
  countText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textMuted,
    paddingHorizontal: theme.spacing.xl,
    paddingBottom: theme.spacing.sm,
    fontWeight: theme.fontWeight.medium,
  },

  // Liste
  listContent: {
    padding: theme.spacing.xl,
    paddingBottom: 120,
    gap: theme.spacing.lg,
  },

  // Kart
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadows.md,
  },
  cardImageWrap: {
    width: '100%',
    aspectRatio: 16 / 10,
    overflow: 'hidden',
    position: 'relative',
  },
  cardImage: {
    width: '100%',
    height: '100%',
  },
  statusBadge: {
    position: 'absolute',
    top: theme.spacing.md,
    left: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.borderRadius.round,
  },
  statusBadgeText: {
    fontSize: theme.fontSize.xs,
    fontWeight: theme.fontWeight.bold,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },

  // Kart içeriği
  cardContent: {
    padding: theme.spacing.lg,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: theme.spacing.sm,
  },
  cardTitle: {
    fontSize: theme.fontSize.base,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
    flex: 1,
    marginRight: theme.spacing.sm,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: theme.spacing.xs,
  },
  locationText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textMuted,
  },
  priceCol: {
    alignItems: 'flex-end',
  },
  priceText: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.primary,
  },
  priceUnit: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    fontWeight: theme.fontWeight.normal,
  },

  // Kiracı
  tenantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    paddingVertical: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    marginTop: theme.spacing.sm,
  },
  tenantText: {
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.medium,
  },

  // Alt satır
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: theme.spacing.sm,
  },
  rentDayText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    fontWeight: theme.fontWeight.medium,
  },
  detailsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: theme.colors.primaryLight,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.borderRadius.round,
  },
  detailsBtnText: {
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.primary,
  },

  // Boş durum
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.xxxl * 2,
    gap: theme.spacing.md,
  },
  emptyTitle: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.textSecondary,
  },
  emptySubtext: {
    fontSize: theme.fontSize.md,
    color: theme.colors.textMuted,
    textAlign: 'center',
    paddingHorizontal: theme.spacing.xl,
  },

  // Sıralama Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(44, 24, 16, 0.4)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.borderRadius.xl,
    borderTopRightRadius: theme.borderRadius.xl,
    padding: theme.spacing.xxl,
    paddingBottom: theme.spacing.xxxl,
    ...theme.shadows.lg,
  },
  modalTitle: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing.lg,
  },
  sortOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: theme.spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  sortOptionActive: {
    backgroundColor: theme.colors.primaryLight,
    marginHorizontal: -theme.spacing.xxl,
    paddingHorizontal: theme.spacing.xxl,
    borderRadius: theme.borderRadius.sm,
  },
  sortOptionText: {
    fontSize: theme.fontSize.base,
    fontWeight: theme.fontWeight.medium,
    color: theme.colors.textPrimary,
  },
});
