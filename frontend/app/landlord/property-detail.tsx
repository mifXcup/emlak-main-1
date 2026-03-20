import React, { useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  ActivityIndicator, StatusBar, Image, Share, FlatList, Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { tr } from '../translations';
import { supabase } from '../../services/supabase';
import { theme, badgeStyles, priorityStyles } from '../theme';

// Landlord view — canEditProperty her zaman false
const canEditProperty = false;

const SCREEN_WIDTH = Dimensions.get('window').width;

const AMENITY_ICONS: Record<string, string> = {
  wifi: 'wifi',
  parking: 'local-parking',
  pool: 'pool',
  gym: 'fitness-center',
  elevator: 'elevator',
  balcony: 'balcony',
  security: 'security',
  generator: 'bolt',
};

const AMENITY_LABELS: Record<string, string> = {
  wifi: 'Wi-Fi',
  parking: 'Otopark',
  pool: 'Havuz',
  gym: 'Spor Salonu',
  elevator: 'Asansör',
  balcony: 'Balkon',
  security: 'Güvenlik',
  generator: 'Jeneratör',
};

export default function LandlordPropertyDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [property, setProperty] = useState<any>(null);
  const [tenant, setTenant] = useState<any>(null);
  const [landlord, setLandlord] = useState<any>(null);
  const [maintenanceHistory, setMaintenanceHistory] = useState<any[]>([]);
  const [carouselIndex, setCarouselIndex] = useState(0);

  const loadData = useCallback(async () => {
    try {
      if (!id) return;

      const { data: prop, error } = await supabase
        .from('properties')
        .select('*')
        .eq('id', id)
        .single();

      if (error || !prop) throw error;
      setProperty(prop);

      // Ev sahibi
      if (prop.landlord_id) {
        const { data: ll } = await supabase
          .from('users')
          .select('full_name, email, phone')
          .eq('id', prop.landlord_id)
          .single();
        setLandlord(ll);
      }

      // Kiracı
      if (prop.tenant_id) {
        const { data: tn } = await supabase
          .from('users')
          .select('full_name, email, phone')
          .eq('id', prop.tenant_id)
          .single();
        setTenant(tn);
      }

      // Bakım geçmişi
      const { data: history } = await supabase
        .from('maintenance_requests')
        .select('id, title, status, created_at, priority')
        .eq('property_id', id)
        .order('created_at', { ascending: false })
        .limit(5);
      setMaintenanceHistory(history || []);
    } catch {
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const handleShare = async () => {
    try {
      await Share.share({
        message: `${property?.description || property?.address} - ₺${property?.monthly_rent?.toLocaleString('tr-TR')} / ay`,
      });
    } catch {
      // share failed silently
    }
  };

  // ═══ STATUS HELPERS ═══
  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'occupied': return tr.properties.occupied;
      case 'vacant': return tr.properties.vacant;
      case 'maintenance': return tr.properties.maintenance;
      default: return status;
    }
  };

  const getStatusStyle = (status: string): { bg: string; text: string } => {
    switch (status) {
      case 'occupied':
        return { bg: theme.colors.warningLight, text: theme.colors.warningText };
      case 'vacant':
        return { bg: theme.colors.successLight, text: theme.colors.successText };
      case 'maintenance':
        return { bg: theme.colors.accentLight, text: theme.colors.accent };
      default:
        return { bg: theme.colors.surface2, text: theme.colors.textSecondary };
    }
  };

  // ═══ LOADING ═══
  if (loading) {
    return (
      <View style={s.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (!property) {
    return (
      <View style={s.loadingContainer}>
        <Text style={s.errorText}>{tr.errors.loadFailed}</Text>
        <TouchableOpacity style={{ marginTop: 20 }} onPress={() => router.back()}>
          <Text style={s.errorLink}>{tr.common.back}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const statusColors = getStatusStyle(property.status);
  const fallbackHero = property.id % 2 === 0
    ? 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800'
    : 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=800';

  return (
    <View style={s.container}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />

      {/* ═══ HEADER (Floating) ═══ */}
      <View style={[s.header, { paddingTop: Math.max(insets.top, 20) }]}>
        <TouchableOpacity onPress={() => router.back()} style={s.headerBtn}>
          <MaterialIcons name="arrow-back" size={24} color={theme.colors.textPrimary} />
        </TouchableOpacity>
        <View style={s.headerActions}>
          {/* canEditProperty === false — edit butonu render edilmez */}
          <TouchableOpacity onPress={handleShare} style={s.headerBtn}>
            <MaterialIcons name="share" size={24} color={theme.colors.textPrimary} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={s.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ═══ HERO ═══ */}
        <View style={s.heroWrapper}>
          {property.images?.length > 0 ? (
            <>
              <FlatList
                horizontal
                pagingEnabled
                data={property.images}
                keyExtractor={(_: any, i: number) => String(i)}
                renderItem={({ item }: { item: string }) => (
                  <Image source={{ uri: item }} style={[s.heroImage, { width: SCREEN_WIDTH }]} resizeMode="cover" />
                )}
                showsHorizontalScrollIndicator={false}
                onMomentumScrollEnd={e => {
                  const index = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
                  setCarouselIndex(index);
                }}
              />
              <View style={s.dotsContainer}>
                {property.images.map((_: any, i: number) => (
                  <View key={i} style={i === carouselIndex ? s.dotActive : s.dot} />
                ))}
              </View>
            </>
          ) : (
            <>
              <Image source={{ uri: fallbackHero }} style={s.heroImage} resizeMode="cover" />
              <View style={s.dotsContainer}>
                <View style={s.dotActive} />
                <View style={s.dot} />
                <View style={s.dot} />
                <View style={s.dot} />
              </View>
            </>
          )}
        </View>

        {/* ═══ İÇERİK ═══ */}
        <View style={s.contentPad}>

          {/* Fiyat ve Durum */}
          <View style={s.titleRow}>
            <Text style={s.priceText}>
              ₺{property.monthly_rent?.toLocaleString('tr-TR')}
            </Text>
            <View style={[s.statusBadge, { backgroundColor: statusColors.bg }]}>
              <Text style={[s.statusText, { color: statusColors.text }]}>
                {getStatusLabel(property.status)}
              </Text>
            </View>
          </View>
          <Text style={s.addressText}>
            {property.address}, {property.district} / {property.city}
          </Text>

          {/* Hızlı Bilgi Chip'leri */}
          <View style={s.quickInfoGrid}>
            <View style={s.infoChip}>
              <MaterialIcons
                name="apartment"
                size={24}
                color={theme.colors.primary}
                style={{ marginBottom: 4 }}
              />
              <Text style={s.chipLabel}>{tr.properties.propertyType.toUpperCase()}</Text>
              <Text style={s.chipVal}>
                {property.property_type === 'apartment'
                  ? tr.properties.apartment
                  : tr.properties.house}
              </Text>
            </View>
            <View style={s.infoChip}>
              <MaterialIcons
                name="square-foot"
                size={24}
                color={theme.colors.primary}
                style={{ marginBottom: 4 }}
              />
              <Text style={s.chipLabel}>{tr.properties.area.toUpperCase()}</Text>
              <Text style={s.chipVal}>{property.area ? `${property.area} m²` : '—'}</Text>
            </View>
            <View style={s.infoChip}>
              <MaterialIcons
                name="layers"
                size={24}
                color={theme.colors.primary}
                style={{ marginBottom: 4 }}
              />
              <Text style={s.chipLabel}>{tr.properties.floor.toUpperCase()}</Text>
              <Text style={s.chipVal}>Ara Kat</Text>
            </View>
            <View style={s.infoChip}>
              <MaterialIcons
                name="payments"
                size={24}
                color={theme.colors.primary}
                style={{ marginBottom: 4 }}
              />
              <Text style={s.chipLabel}>{tr.propertyWizard.duesAmount.toUpperCase()}</Text>
              <Text style={s.chipVal}>
                {property.dues_amount
                  ? `₺${Number(property.dues_amount).toLocaleString('tr-TR')}`
                  : '—'}
              </Text>
            </View>
          </View>

          {/* Hakkında */}
          <View style={s.section}>
            <Text style={s.sectionTitle}>{tr.properties.aboutProperty}</Text>
            <Text style={s.aboutText}>
              {property.description ||
                'Bu mülk merkezi lokasyonu, aydınlık odaları ve modern tasarımıyla dikkat çekiyor.'}
            </Text>
          </View>

          {/* Özellikler */}
          {property.amenities && Object.values(property.amenities).some(Boolean) && (
            <View style={s.section}>
              <Text style={s.sectionTitle}>{tr.propertyWizard.amenities}</Text>
              <View style={s.amenitiesGrid}>
                {Object.entries(property.amenities as Record<string, boolean>)
                  .filter(([, v]) => v === true)
                  .map(([key]) => (
                    <View key={key} style={s.amenityCard}>
                      <View style={s.amenityIconBg}>
                        <MaterialIcons
                          name={(AMENITY_ICONS[key] ?? 'check') as any}
                          size={20}
                          color={theme.colors.primary}
                        />
                      </View>
                      <Text style={s.amenityText}>{AMENITY_LABELS[key] ?? key}</Text>
                    </View>
                  ))}
              </View>
            </View>
          )}

          {/* İlgili Kişiler */}
          <View style={s.section}>
            <Text style={s.sectionTitle}>{tr.properties.peopleInvolved}</Text>
            <View style={s.peopleRow}>
              {landlord && (
                <View style={s.personCard}>
                  <Image
                    source={{
                      uri: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=100',
                    }}
                    style={s.personImg}
                  />
                  <View>
                    <Text style={s.personRole}>{tr.agent.owner.toUpperCase()}</Text>
                    <Text style={s.personName}>{landlord.full_name}</Text>
                  </View>
                </View>
              )}
              {tenant ? (
                <View style={s.personCard}>
                  <Image
                    source={{
                      uri: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=100',
                    }}
                    style={s.personImg}
                  />
                  <View>
                    <Text style={s.personRole}>{tr.agent.tenant.toUpperCase()}</Text>
                    <Text style={s.personName}>{tenant.full_name}</Text>
                  </View>
                </View>
              ) : (
                <View style={s.personCard}>
                  <View style={s.personImgPlaceholder}>
                    <MaterialIcons
                      name="person-add"
                      size={20}
                      color={theme.colors.textSecondary}
                    />
                  </View>
                  <View>
                    <Text style={s.personRole}>{tr.agent.tenant.toUpperCase()}</Text>
                    <Text style={s.personName}>{tr.common.no}</Text>
                  </View>
                </View>
              )}
            </View>
          </View>

          {/* ═══ FİNANSAL ÖZET ═══ */}
          <View style={s.section}>
            <Text style={s.sectionTitle}>Finansal Özet</Text>
            <View style={s.financialGrid}>
              {[
                {
                  label: 'Aylık Kira',
                  value: `₺${Number(property?.monthly_rent || 0).toLocaleString('tr-TR')}`,
                },
                {
                  label: 'Depozito',
                  value: property?.deposit
                    ? `₺${Number(property.deposit).toLocaleString('tr-TR')}`
                    : '—',
                },
                {
                  label: 'Aidat',
                  value: property?.dues_amount
                    ? `₺${Number(property.dues_amount).toLocaleString('tr-TR')}`
                    : '—',
                },
                {
                  label: 'Ödeme Günü',
                  value: property?.rent_day
                    ? `Her ayın ${property.rent_day}. günü`
                    : '—',
                },
              ].map(item => (
                <View key={item.label} style={s.financialRow}>
                  <Text style={s.financialLabel}>{item.label}</Text>
                  <Text style={s.financialValue}>{item.value}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Konum */}
          <View style={s.section}>
            <Text style={s.sectionTitle}>{tr.properties.location}</Text>
            <View style={s.mapWrapper}>
              <Image
                source={{
                  uri: 'https://images.unsplash.com/photo-1524661135-423995f22d0b?w=800',
                }}
                style={s.mapImage}
                resizeMode="cover"
              />
            </View>
          </View>

          {/* ═══ BAKIM GEÇMİŞİ ═══ */}
          {maintenanceHistory.length > 0 && (
            <View style={s.section}>
              <Text style={s.sectionTitle}>Bakım Geçmişi</Text>
              {maintenanceHistory.map(item => {
                const badge =
                  (badgeStyles as any)[item.status] || badgeStyles.pending;
                const pBadge =
                  (priorityStyles as any)[item.priority] || priorityStyles.medium;
                return (
                  <View key={item.id} style={s.historyItem}>
                    <View style={s.historyDot} />
                    <View style={s.historyContent}>
                      <Text style={s.historyTitle}>{item.title}</Text>
                      <Text style={s.historyDate}>
                        {new Date(item.created_at).toLocaleDateString('tr-TR')}
                      </Text>
                      <View style={s.historyBadgeRow}>
                        <View
                          style={[
                            s.badge,
                            {
                              backgroundColor: badge.background,
                              borderColor: badge.border,
                            },
                          ]}
                        >
                          <Text style={[s.badgeText, { color: badge.text }]}>
                            {item.status}
                          </Text>
                        </View>
                        <View
                          style={[
                            s.badge,
                            {
                              backgroundColor: pBadge.background,
                              borderColor: pBadge.border,
                            },
                          ]}
                        >
                          <Text style={[s.badgeText, { color: pBadge.text }]}>
                            {item.priority}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.colors.background,
  },
  errorText: {
    color: theme.colors.textPrimary,
    fontWeight: theme.fontWeight.bold,
    fontSize: theme.fontSize.base,
  },
  errorLink: {
    color: theme.colors.primary,
    fontSize: theme.fontSize.base,
  },

  // Header
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.md,
    zIndex: 50,
    backgroundColor: 'rgba(255, 252, 248, 0.75)',
  },
  headerActions: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  headerBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.colors.white,
    justifyContent: 'center',
    alignItems: 'center',
    ...theme.shadows.sm,
  },

  scrollContent: {
    paddingBottom: 100,
  },

  // Hero
  heroWrapper: {
    width: '100%',
    aspectRatio: 4 / 3,
    position: 'relative',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  dotsContainer: {
    position: 'absolute',
    bottom: 24,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: theme.spacing.sm,
  },
  dotActive: {
    width: 24,
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.colors.primary,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.6)',
  },

  // İçerik
  contentPad: {
    paddingHorizontal: theme.spacing.xl,
    paddingTop: theme.spacing.xxxl,
  },

  // Başlık & Fiyat
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.xs,
  },
  priceText: {
    fontSize: theme.fontSize.xxxl,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
    letterSpacing: -0.5,
  },
  statusBadge: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.borderRadius.round,
  },
  statusText: {
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.bold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  addressText: {
    fontSize: theme.fontSize.md,
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.xxl,
    fontWeight: theme.fontWeight.medium,
  },

  // Hızlı Bilgi
  quickInfoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.md,
    marginBottom: theme.spacing.xxxl,
  },
  infoChip: {
    flex: 1,
    minWidth: '22%',
    backgroundColor: theme.colors.surface,
    padding: theme.spacing.md,
    borderRadius: theme.borderRadius.lg,
    alignItems: 'center',
    ...theme.shadows.sm,
  },
  chipLabel: {
    fontSize: theme.fontSize.xs,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textMuted,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  chipVal: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
  },

  // Section
  section: {
    paddingVertical: theme.spacing.lg,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  sectionTitle: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing.lg,
  },
  aboutText: {
    fontSize: theme.fontSize.md,
    lineHeight: 22,
    color: theme.colors.textSecondary,
    fontWeight: theme.fontWeight.normal,
  },

  // Özellikler
  amenitiesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.lg,
  },
  amenityCard: {
    width: '47%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    backgroundColor: theme.colors.surface,
    padding: theme.spacing.md,
    borderRadius: theme.borderRadius.lg,
    ...theme.shadows.sm,
  },
  amenityIconBg: {
    width: 40,
    height: 40,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  amenityText: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.textPrimary,
  },

  // İlgili Kişiler
  peopleRow: {
    flexDirection: 'row',
    gap: theme.spacing.lg,
  },
  personCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    backgroundColor: theme.colors.surface,
    padding: theme.spacing.md,
    borderRadius: theme.borderRadius.lg,
    ...theme.shadows.sm,
  },
  personImg: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  personImgPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: theme.colors.surface2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  personRole: {
    fontSize: theme.fontSize.xs,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: -0.5,
  },
  personName: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
    marginTop: 2,
  },

  // Finansal Özet
  financialGrid: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    overflow: 'hidden',
    ...theme.shadows.sm,
  },
  financialRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  financialLabel: {
    fontSize: theme.fontSize.md,
    color: theme.colors.textSecondary,
    fontWeight: theme.fontWeight.medium,
  },
  financialValue: {
    fontSize: theme.fontSize.md,
    color: theme.colors.textPrimary,
    fontWeight: theme.fontWeight.bold,
  },

  // Konum
  mapWrapper: {
    height: 180,
    width: '100%',
    borderRadius: theme.borderRadius.lg,
    overflow: 'hidden',
    backgroundColor: theme.colors.surface2,
  },
  mapImage: {
    width: '100%',
    height: '100%',
    opacity: 0.8,
  },

  // Bakım Geçmişi
  historyItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.md,
    marginBottom: theme.spacing.lg,
  },
  historyDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: theme.colors.primary,
    marginTop: 5,
  },
  historyContent: {
    flex: 1,
  },
  historyTitle: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.textPrimary,
    marginBottom: 2,
  },
  historyDate: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textMuted,
    marginBottom: theme.spacing.xs,
  },
  historyBadgeRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  badge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.borderRadius.sm,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: theme.fontSize.xs,
    fontWeight: theme.fontWeight.semibold,
  },
});
