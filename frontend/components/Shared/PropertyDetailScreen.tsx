import React, { useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  ActivityIndicator, StatusBar, Image, Share, FlatList, Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { tr } from '../../app/translations';
import { supabase } from '../../services/supabase';
import { theme } from '../../app/theme';
import { getPropertyImage } from '../../utils/propertyHelpers';
import { useUserData } from '../../hooks/useUserData';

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

export default function PropertyDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { userData, loading: userLoading } = useUserData();
  const [loading, setLoading] = useState(true);
  const [property, setProperty] = useState<any>(null);
  const [tenant, setTenant] = useState<any>(null);
  const [landlord, setLandlord] = useState<any>(null);
  const [carouselIndex, setCarouselIndex] = useState(0);

  const userRole = userData?.role || 'tenant';
  const canEditProperty = userRole === 'agent' || userRole === 'employee';

  const loadPropertyData = useCallback(async () => {
    if (!id) return;
    try {
      const { data: prop, error } = await supabase
        .from('properties')
        .select('*')
        .eq('id', id)
        .single();

      if (error || !prop) throw error;
      setProperty(prop);

      if (prop.landlord_id) {
        const { data: ll } = await supabase.from('users').select('full_name, email, phone').eq('id', prop.landlord_id).single();
        setLandlord(ll);
      }

      if (prop.tenant_id) {
        const { data: tn } = await supabase.from('users').select('full_name, email, phone').eq('id', prop.tenant_id).single();
        setTenant(tn);
      }
    } catch (err) {
      console.error('Error loading property detail:', err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      if (!userLoading) {
        loadPropertyData();
      }
    }, [userLoading, loadPropertyData])
  );

  const handleEdit = () => {
    if (!property?.id) return;
    router.push(`/agent/edit-property?id=${property.id}` as any);
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `${property?.description || property?.address} - ₺${property?.monthly_rent?.toLocaleString('tr-TR')} / ay`,
      });
    } catch {
    }
  };

  const getStatusLabelLocal = (status: string) => {
    switch (status) {
      case 'occupied': return tr.properties.occupied;
      case 'vacant': return tr.properties.vacant;
      case 'maintenance': return tr.properties.maintenance;
      default: return status;
    }
  };

  const getStatusStyle = (status: string) => {
    switch (status) {
      case 'occupied': return { bg: theme.colors.warningLight, text: theme.colors.warningText };
      case 'vacant': return { bg: theme.colors.successLight, text: theme.colors.successText };
      case 'maintenance': return { bg: theme.colors.errorLight, text: theme.colors.errorText };
      default: return { bg: theme.colors.surface2, text: theme.colors.textSecondary };
    }
  };

  if (loading || userLoading) {
    return (
      <View style={s.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (!property) {
    return (
      <View style={s.loadingContainer}>
        <Text style={{ color: theme.colors.textPrimary, fontWeight: 'bold' }}>{tr.errors.loadFailed}</Text>
        <TouchableOpacity style={{ marginTop: 20 }} onPress={() => router.back()}>
          <Text style={{ color: theme.colors.primary }}>{tr.common.back}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const statusColors = getStatusStyle(property.status);
  const heroImage = getPropertyImage(
    parseInt(property.id.replace(/\D/g, '').slice(0, 6) || '0', 10)
  );

  const isTenant = userRole === 'tenant';

  return (
    <View style={s.container}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />

      <View style={[s.header, { paddingTop: Math.max(insets.top, 20) }]}>
        <TouchableOpacity onPress={() => router.back()} style={s.headerBtn}>
          <MaterialIcons name="arrow-back" size={24} color={theme.colors.textPrimary} />
        </TouchableOpacity>
        <View style={s.headerActions}>
          {canEditProperty && (
            <TouchableOpacity onPress={handleEdit} style={s.headerBtn}>
              <MaterialIcons name="edit" size={22} color={theme.colors.textPrimary} />
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={handleShare} style={s.headerBtn}>
            <MaterialIcons name="share" size={24} color={theme.colors.textPrimary} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={s.scrollContent} showsVerticalScrollIndicator={false}>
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
            <Image source={{ uri: heroImage }} style={s.heroImage} resizeMode="cover" />
          )}
        </View>

        <View style={s.contentPad}>
          <View style={s.titleRow}>
            <Text style={s.priceText}>₺{property.monthly_rent?.toLocaleString('tr-TR')}</Text>
            <View style={[s.statusBadge, { backgroundColor: statusColors.bg }]}>
              <Text style={[s.statusText, { color: statusColors.text }]}>{getStatusLabelLocal(property.status)}</Text>
            </View>
          </View>
          <Text style={s.addressText}>{property.address}, {property.district} / {property.city}</Text>

          <View style={s.quickInfoGrid}>
            <View style={s.infoChip}>
              <MaterialIcons name="apartment" size={24} color={theme.colors.primary} style={{ marginBottom: 4 }} />
              <Text style={s.chipLabel}>{tr.properties.propertyType.toUpperCase()}</Text>
              <Text style={s.chipVal}>{property.property_type === 'apartment' ? tr.properties.apartment : tr.properties.house}</Text>
            </View>
            <View style={s.infoChip}>
              <MaterialIcons name="calendar-today" size={24} color={theme.colors.primary} style={{ marginBottom: 4 }} />
              <Text style={s.chipLabel}>KİRA GÜNÜ</Text>
              <Text style={s.chipVal}>{property.rent_day ? `Her ${property.rent_day}` : '—'}</Text>
            </View>
            <View style={s.infoChip}>
              <MaterialIcons name="payments" size={24} color={theme.colors.primary} style={{ marginBottom: 4 }} />
              <Text style={s.chipLabel}>AİDAT</Text>
              <Text style={s.chipVal}>{property.dues_amount ? `₺${property.dues_amount}` : '—'}</Text>
            </View>
            <View style={s.infoChip}>
              <MaterialIcons name="security" size={24} color={theme.colors.primary} style={{ marginBottom: 4 }} />
              <Text style={s.chipLabel}>DEPOZİTO</Text>
              <Text style={s.chipVal}>{property.deposit_amount ? `₺${property.deposit_amount}` : '—'}</Text>
            </View>
          </View>

          <View style={s.section}>
            <Text style={s.sectionTitle}>{tr.properties.aboutProperty}</Text>
            <Text style={s.aboutText}>{property.description || 'Bu mülk merkezi lokasyonu ve modern tasarımıyla dikkat çekiyor.'}</Text>
          </View>

          {property.amenities && Object.values(property.amenities).some(Boolean) && (
            <View style={s.section}>
              <Text style={s.sectionTitle}>{tr.propertyWizard.amenities}</Text>
              <View style={s.amenitiesGrid}>
                {Object.entries(property.amenities as Record<string, boolean>)
                  .filter(([, v]) => v === true)
                  .map(([key]) => (
                    <View key={key} style={s.amenityCard}>
                      <View style={s.amenityIconBg}>
                        <MaterialIcons name={(AMENITY_ICONS[key] ?? 'check') as any} size={20} color={theme.colors.primary} />
                      </View>
                      <Text style={s.amenityText}>{AMENITY_LABELS[key] ?? key}</Text>
                    </View>
                  ))}
              </View>
            </View>
          )}

          {/* Tenant-specific: Sözleşme & Ödeme Bilgisi */}
          {isTenant && (
            <View style={[s.section, s.cardSection]}>
              <Text style={s.sectionTitle}>Sözleşme & Ödeme</Text>
              <View style={s.paymentInfoRow}>
                <View style={s.paymentInfoItem}>
                  <Text style={s.paymentInfoLabel}>ÖDEME GÜNÜ</Text>
                  <Text style={s.paymentInfoValue}>{property.rent_day ? `Her ayın ${property.rent_day}. günü` : '—'}</Text>
                </View>
                <View style={s.paymentInfoItem}>
                  <Text style={s.paymentInfoLabel}>SÖZLEŞME BİTİŞ</Text>
                  <Text style={s.paymentInfoValue}>{property.contract_end || '—'}</Text>
                </View>
              </View>
            </View>
          )}

          <View style={s.section}>
            <Text style={s.sectionTitle}>{tr.properties.peopleInvolved}</Text>
            <View style={s.peopleRow}>
              {landlord && (
                <View style={s.personCard}>
                  <View style={[s.personImg, { backgroundColor: theme.colors.warningLight, justifyContent: 'center', alignItems: 'center' }]}>
                    <MaterialIcons name="home" size={24} color={theme.colors.warning} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.personRole}>{tr.agent.owner.toUpperCase()}</Text>
                    <Text style={s.personName}>{landlord.full_name}</Text>
                  </View>
                </View>
              )}
              {tenant ? (
                <View style={s.personCard}>
                  <View style={[s.personImg, { backgroundColor: theme.colors.primaryLight, justifyContent: 'center', alignItems: 'center' }]}>
                    <MaterialIcons name="person" size={24} color={theme.colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.personRole}>{tr.agent.tenant.toUpperCase()}</Text>
                    <Text style={s.personName}>{tenant.full_name}</Text>
                  </View>
                </View>
              ) : canEditProperty ? (
                <TouchableOpacity
                  style={[s.personCard, { borderStyle: 'dashed', borderWidth: 1.5, borderColor: theme.colors.primary, backgroundColor: theme.colors.primaryLight }]}
                  onPress={() => router.push(`/agent/add-tenant?propertyId=${property.id}` as any)}
                >
                  <View style={[s.personImg, { backgroundColor: theme.colors.primary, justifyContent: 'center', alignItems: 'center' }]}>
                    <MaterialIcons name="person-add" size={20} color={theme.colors.textInverse} />
                  </View>
                  <Text style={[s.personName, { color: theme.colors.primary }]}>Kiracı Ekle</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.colors.background },
  header: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 12, zIndex: 50, backgroundColor: 'rgba(255,252,248,0.85)' },
  headerActions: { flexDirection: 'row', gap: 10 },
  headerBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: theme.colors.surface, justifyContent: 'center', alignItems: 'center', ...theme.shadows.sm },
  scrollContent: { paddingBottom: 100 },
  heroWrapper: { width: '100%', aspectRatio: 4 / 3 },
  heroImage: { width: '100%', height: '100%' },
  dotsContainer: { position: 'absolute', bottom: 24, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 8 },
  dotActive: { width: 24, height: 8, borderRadius: 4, backgroundColor: theme.colors.primary },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.6)' },
  contentPad: { paddingHorizontal: 20, paddingTop: 32 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  priceText: { fontSize: 30, fontWeight: '700', color: theme.colors.textPrimary },
  statusBadge: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999 },
  statusText: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
  addressText: { fontSize: 15, color: theme.colors.textSecondary, marginTop: 4, marginBottom: 24, fontWeight: '500' },
  quickInfoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 32 },
  infoChip: { flex: 1, minWidth: '22%', backgroundColor: theme.colors.surface, padding: 12, borderRadius: 16, alignItems: 'center', ...theme.shadows.sm },
  chipLabel: { fontSize: 10, fontWeight: '700', color: theme.colors.textMuted, textTransform: 'uppercase' },
  chipVal: { fontSize: 14, fontWeight: '700', color: theme.colors.textPrimary },
  section: { paddingVertical: 16 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: theme.colors.textPrimary, marginBottom: 16 },
  aboutText: { fontSize: 15, lineHeight: 24, color: theme.colors.textSecondary },
  amenitiesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  amenityCard: { width: '47%', flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: theme.colors.surface, padding: 12, borderRadius: 16, ...theme.shadows.sm },
  amenityIconBg: { width: 40, height: 40, borderRadius: 12, backgroundColor: theme.colors.primaryLight, justifyContent: 'center', alignItems: 'center' },
  amenityText: { fontSize: 14, fontWeight: '600', color: theme.colors.textPrimary },
  cardSection: {
    backgroundColor: theme.colors.surface,
    padding: 16,
    borderRadius: 16,
    ...theme.shadows.sm,
    marginBottom: 16,
  },
  paymentInfoRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  paymentInfoItem: { flex: 1 },
  paymentInfoLabel: { fontSize: 10, color: theme.colors.textMuted, fontWeight: '700' },
  paymentInfoValue: { fontSize: 14, color: theme.colors.textPrimary, fontWeight: '600', marginTop: 4 },
  peopleRow: { flexDirection: 'row', gap: 16 },
  personCard: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: theme.colors.surface, padding: 12, borderRadius: 16, ...theme.shadows.sm },
  personImg: { width: 48, height: 48, borderRadius: 24 },
  personRole: { fontSize: 11, fontWeight: '700', color: theme.colors.textMuted, textTransform: 'uppercase' },
  personName: { fontSize: 14, fontWeight: '700', color: theme.colors.textPrimary, marginTop: 2 },
});
