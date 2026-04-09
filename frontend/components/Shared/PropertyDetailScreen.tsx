import React, { useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ActivityIndicator, Image, Share, Alert, FlatList, Dimensions,
  Modal, Linking,
} from 'react-native';
import { router, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { tr } from '../../app/translations';
import { supabase } from '../../services/supabase';
import { createThemedStyles, useAppTheme } from '../../app/theme';
import { getPropertyImage, formatCurrency } from '../../utils/propertyHelpers';
import { useUserData } from '../../hooks/useUserData';
import CalendarWidget from './CalendarWidget';
import AnimatedHeaderScrollView from './AnimatedHeaderScrollView';
import { DocumentVault } from './DocumentVault';
import AnimatedScreen from './AnimatedScreen';
import { canManageOfficeRecords } from '../../utils/employeeAccess';
import { AMENITY_CONFIG } from '../../constants/amenities';
import {
  formatMaintenanceDate,
  getMaintenanceNextAction,
  getMaintenanceStatusMeta,
  getMaintenanceStatusTone,
} from '../../utils/maintenancePresentation';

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
  const theme = useAppTheme();
  const s = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userData, loading: userLoading } = useUserData();
  const [loading, setLoading] = useState(true);
  const [property, setProperty] = useState<any>(null);
  const [tenant, setTenant] = useState<any>(null);
  const [landlord, setLandlord] = useState<any>(null);
  const [agent, setAgent] = useState<any>(null);
  const [employee, setEmployee] = useState<any>(null);
  const [carouselIndex, setCarouselIndex] = useState(0);
  const [activities, setActivities] = useState<{ id: string; title: string; type: 'receipt' | 'maintenance'; date: string }[]>([]);
  const [maintenanceOverview, setMaintenanceOverview] = useState<{
    open: number;
    pending: number;
    inProgress: number;
    completed: number;
    critical: number;
    latest: any[];
  }>({ open: 0, pending: 0, inProgress: 0, completed: 0, critical: 0, latest: [] });
  const [contactModal, setContactModal] = useState<{ full_name: string; email?: string; phone?: string; roleLabel: string; iconName: string; iconColor: string; bgColor: string } | null>(null);
  const [removingTenant, setRemovingTenant] = useState(false);

  const userRole = userData?.role || 'tenant';
  const canEditProperty = canManageOfficeRecords(userData);

  /** full_name boşsa email'in @ öncesini göster */
  const displayName = (user: { full_name?: string; email?: string } | null) => {
    if (!user) return '—';
    if (user.full_name && user.full_name.trim()) return user.full_name;
    if (user.email) return user.email.split('@')[0];
    return '—';
  };

  const loadPropertyData = useCallback(async () => {
    try {
      let resolvedId = id;

      // Tenant için id yoksa kendi mülkünü otomatik yükle
      if (!resolvedId && userRole === 'tenant' && userData?.id) {
        const { data: tenantProp } = await supabase
          .from('properties')
          .select('id')
          .eq('tenant_id', userData.id)
          .maybeSingle();
        if (tenantProp?.id) {
          resolvedId = tenantProp.id;
        } else {
          setLoading(false);
          return;
        }
      }

      if (!resolvedId) { setLoading(false); return; }

      const { data: prop, error } = await supabase
        .from('properties')
        .select('*')
        .eq('id', resolvedId)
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

      // Agent bilgisi çek
      if (prop.agent_id) {
        const { data: ag } = await supabase
          .from('users')
          .select('full_name, email, phone')
          .eq('id', prop.agent_id)
          .single();
        if (ag) setAgent(ag);
      }

      // Employee bilgisi çek
      if (prop.employee_id) {
        const { data: emp } = await supabase
          .from('users')
          .select('full_name, email, phone')
          .eq('id', prop.employee_id)
          .single();
        if (emp) setEmployee(emp);
      }

      // Aktivite verisi çek
      if (prop.id) {
        const [receiptRes, maintRes] = await Promise.all([
          supabase.from('receipts').select('id, receipt_type, created_at, amount').eq('property_id', prop.id).eq('status', 'approved').order('created_at', { ascending: false }).limit(5),
          supabase.from('maintenance_requests').select('id, title, created_at').eq('property_id', prop.id).eq('status', 'completed').order('created_at', { ascending: false }).limit(5),
        ]);

        const receiptItems = (receiptRes.data || []).map((r: any) => ({
          id: r.id,
          title: r.receipt_type === 'rent' ? 'Kira Alındı' : r.receipt_type === 'dues' ? 'Aidat Alındı' : 'Ödeme Alındı',
          type: 'receipt' as const,
          date: r.created_at,
        }));

        const maintItems = (maintRes.data || []).map((r: any) => ({
          id: r.id,
          title: r.title || 'Bakım Tamamlandı',
          type: 'maintenance' as const,
          date: r.created_at,
        }));

        const merged = [...receiptItems, ...maintItems]
          .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
          .slice(0, 8);

        setActivities(merged);

        const { data: maintenanceRows } = await supabase
          .from('maintenance_requests')
          .select('id, title, status, priority, updated_at, created_at, tenant_approved_at')
          .eq('property_id', prop.id)
          .order('updated_at', { ascending: false });

        const nextMaintenanceRows = maintenanceRows || [];
        const pendingCount = nextMaintenanceRows.filter((item: any) => item.status === 'pending').length;
        const inProgressCount = nextMaintenanceRows.filter((item: any) => item.status === 'in_progress').length;
        const completedCount = nextMaintenanceRows.filter((item: any) => item.status === 'completed').length;
        const criticalCount = nextMaintenanceRows.filter((item: any) => item.priority === 'high').length;

        setMaintenanceOverview({
          open: pendingCount + inProgressCount,
          pending: pendingCount,
          inProgress: inProgressCount,
          completed: completedCount,
          critical: criticalCount,
          latest: nextMaintenanceRows.slice(0, 3),
        });
      }
    } catch (err) {
      console.error('Error loading property detail:', err);
    } finally {
      setLoading(false);
    }
  }, [id, userRole, userData]);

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
        message: `${property?.description || property?.address} - ${formatCurrency(property?.monthly_rent)} / ay`,
      });
    } catch {
    }
  };

  const handleDelete = async () => {
    Alert.alert(
      tr.properties.deleteProperty,
      tr.properties.deletePropertyConfirm,
      [
        { text: tr.common.cancel, style: 'cancel' },
        {
          text: tr.common.delete,
          style: 'destructive',
          onPress: async () => {
            if (!property?.id) return;
            try {
              // Cascade delete sırası: calendar_events → receipts → maintenance_requests → properties
              await supabase.from('calendar_events').delete().eq('property_id', property.id);
              await supabase.from('receipts').delete().eq('property_id', property.id);
              await supabase.from('maintenance_requests').delete().eq('property_id', property.id);
              await supabase.from('properties').delete().eq('id', property.id);

              Alert.alert(tr.common.success, tr.properties.deletePropertySuccess, [
                { text: tr.common.ok, onPress: () => router.back() }
              ]);
            } catch {
              Alert.alert(tr.common.error, tr.errors.saveFailed);
            }
          }
        }
      ]
    );
  };

  const handleRemoveTenant = () => {
    if (!property?.id || !property?.tenant_id) return;

    Alert.alert(
      tr.properties.removeTenantTitle,
      tr.properties.removeTenantConfirm,
      [
        { text: tr.common.cancel, style: 'cancel' },
        {
          text: tr.properties.removeTenantAction,
          style: 'destructive',
          onPress: async () => {
            try {
              setRemovingTenant(true);
              const { error } = await supabase
                .from('properties')
                .update({
                  tenant_id: null,
                  status: 'vacant',
                  contract_start: null,
                  contract_end: null,
                  contract_duration: null,
                  deposit_amount: null,
                  deposit_currency: 'TRY',
                })
                .eq('id', property.id);

              if (error) {
                Alert.alert(tr.common.error, tr.errors.saveFailed + ': ' + error.message);
                return;
              }

              setTenant(null);
              setProperty((prev: any) =>
                prev
                  ? {
                      ...prev,
                      tenant_id: null,
                      status: 'vacant',
                      contract_start: null,
                      contract_end: null,
                      contract_duration: null,
                      deposit_amount: null,
                      deposit_currency: 'TRY',
                    }
                  : prev
              );

              Alert.alert(tr.common.success, tr.properties.tenantRemovedSuccess, [
                { text: tr.common.ok, onPress: () => loadPropertyData() },
              ]);
            } catch {
              Alert.alert(tr.common.error, tr.errors.saveFailed);
            } finally {
              setRemovingTenant(false);
            }
          },
        },
      ]
    );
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
    <AnimatedScreen type="fade">
      <View style={s.container}>
      <AnimatedHeaderScrollView
        transparentHeader
        headerHeight={56}
        headerContent={
          <>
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
              {canEditProperty && (
                <TouchableOpacity onPress={handleDelete} style={s.headerBtn}>
                  <MaterialIcons name="delete" size={22} color={theme.colors.error} />
                </TouchableOpacity>
              )}
            </View>
          </>
        }
        scrollContentStyle={s.scrollContent}
      >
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
            <Text style={s.priceText}>{formatCurrency(property.monthly_rent)}</Text>
            <View style={[s.statusBadge, { backgroundColor: statusColors.bg }]}>
              <Text style={[s.statusText, { color: statusColors.text }]}>{getStatusLabelLocal(property.status)}</Text>
            </View>

            {tenant && canEditProperty ? (
              <TouchableOpacity
                style={s.removeTenantIconBtn}
                onPress={handleRemoveTenant}
                disabled={removingTenant}
                activeOpacity={0.8}
                accessibilityLabel={tr.properties.removeTenantTitle}
              >
                {removingTenant ? (
                  <ActivityIndicator color={theme.colors.error} />
                ) : (
                  <>
                    <MaterialIcons name="person-remove" size={18} color={theme.colors.error} />
                  </>
                )}
              </TouchableOpacity>
            ) : null}
          </View>
          <Text style={s.addressText}>{property.address}, {property.district} / {property.city}</Text>

          <View style={s.quickInfoGrid}>
            <View style={s.infoChip}>
              <View style={s.chipIconBg}>
                <MaterialIcons name="apartment" size={16} color={theme.colors.primary} />
              </View>
              <View>
                <Text style={s.chipLabel}>{tr.properties.propertyType.toUpperCase()}</Text>
                <Text style={s.chipVal}>{property.property_type === 'apartment' ? tr.properties.apartment : tr.properties.house}</Text>
              </View>
            </View>
            <View style={s.infoChip}>
              <View style={s.chipIconBg}>
                <MaterialIcons name="calendar-today" size={16} color={theme.colors.primary} />
              </View>
              <View>
                <Text style={s.chipLabel}>KİRA GÜNÜ</Text>
                <Text style={s.chipVal}>{property.rent_day ? `Her ${property.rent_day}` : '—'}</Text>
              </View>
            </View>
            <View style={s.infoChip}>
              <View style={s.chipIconBg}>
                <MaterialIcons name="payments" size={16} color={theme.colors.primary} />
              </View>
              <View>
                <Text style={s.chipLabel}>AİDAT</Text>
                <Text style={s.chipVal}>{property.dues_amount ? formatCurrency(property.dues_amount) : '—'}</Text>
              </View>
            </View>
            <View style={s.infoChip}>
              <View style={s.chipIconBg}>
                <MaterialIcons name="security" size={16} color={theme.colors.primary} />
              </View>
              <View>
                <Text style={s.chipLabel}>DEPOZİTO</Text>
                <Text style={s.chipVal}>{property.deposit_amount ? formatCurrency(property.deposit_amount) : '—'}</Text>
              </View>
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
                        <MaterialIcons
                          name={(AMENITY_CONFIG[key as keyof typeof AMENITY_CONFIG]?.icon ?? AMENITY_ICONS[key] ?? 'check-circle') as any}
                          size={20}
                          color={theme.colors.primary}
                        />
                      </View>
                      <Text style={s.amenityText}>
                        {AMENITY_CONFIG[key as keyof typeof AMENITY_CONFIG]?.label ?? AMENITY_LABELS[key] ?? key}
                      </Text>
                    </View>
                  ))}
              </View>
            </View>
          )}

          {/* ── EVRAK ÇANTASI (Document Vault) ──────────────────────────────────── */}
          <View style={[s.section, s.cardSection]}>
            <View style={s.maintenanceCardHeader}>
              <View style={{ flex: 1 }}>
                <Text style={s.sectionTitle}>
                  {isTenant ? 'Bu evde acik isler' : canEditProperty ? 'Bakim merkezi' : 'Bakim sagligi'}
                </Text>
                <Text style={s.maintenanceSubtitle}>
                  {isTenant
                    ? 'Acilan, devam eden ve kapanan kayitlari takip edin.'
                    : canEditProperty
                    ? 'Bu mulkteki bakim akisinin en son durumu.'
                    : 'Mulkteki acik ve kapanan taleplerin ozeti.'}
                </Text>
              </View>
              <TouchableOpacity
                style={s.maintenanceLinkBtn}
                onPress={() => router.push(`/${userRole === 'employee' ? 'agent' : userRole}/maintenance` as any)}
              >
                <MaterialIcons name="north-east" size={18} color={theme.colors.primary} />
              </TouchableOpacity>
            </View>

            <View style={s.maintenanceStatGrid}>
              <View style={s.maintenanceStatCard}>
                <Text style={s.maintenanceStatValue}>{maintenanceOverview.open}</Text>
                <Text style={s.maintenanceStatLabel}>Acik</Text>
              </View>
              <View style={s.maintenanceStatCard}>
                <Text style={s.maintenanceStatValue}>{maintenanceOverview.critical}</Text>
                <Text style={s.maintenanceStatLabel}>Kritik</Text>
              </View>
              <View style={s.maintenanceStatCard}>
                <Text style={s.maintenanceStatValue}>{maintenanceOverview.completed}</Text>
                <Text style={s.maintenanceStatLabel}>Tamamlanan</Text>
              </View>
            </View>

            {maintenanceOverview.latest.length > 0 ? (
              <View style={s.maintenanceList}>
                {maintenanceOverview.latest.map((item: any) => {
                  const awaitingTenantApproval = item.status === 'completed' && !item.tenant_approved_at;
                  const statusMeta = getMaintenanceStatusMeta(item.status, { awaitingTenantApproval });
                  const statusTone = getMaintenanceStatusTone(theme, item.status, { awaitingTenantApproval });
                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={s.maintenanceItem}
                      activeOpacity={0.85}
                      onPress={() =>
                        router.push(`/${userRole === 'employee' ? 'agent' : userRole}/maintenance?openId=${item.id}&openType=maintenance` as any)
                      }
                    >
                      <View style={[s.maintenanceItemIcon, { backgroundColor: statusTone.backgroundColor }]}>
                        <MaterialIcons name={statusMeta.icon as any} size={16} color={statusTone.accentColor} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={s.maintenanceItemTitle} numberOfLines={1}>
                          {item.title || 'Bakim kaydi'}
                        </Text>
                        <Text style={s.maintenanceItemMeta}>
                          {getMaintenanceNextAction(item, userRole)} • {formatMaintenanceDate(item.updated_at || item.created_at, 'relative')}
                        </Text>
                      </View>
                      <View style={[s.maintenanceBadge, { backgroundColor: statusTone.backgroundColor }]}>
                        <Text style={[s.maintenanceBadgeText, { color: statusTone.textColor }]}>{statusMeta.shortLabel}</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : (
              <View style={s.maintenanceEmpty}>
                <Text style={s.maintenanceEmptyText}>Bu mulk icin kayitli bir bakim talebi bulunmuyor.</Text>
              </View>
            )}
          </View>

          <DocumentVault propertyId={property.id} />

          {/* Tenant-specific: Sözleşme & Ödeme Bilgisi */}
          {isTenant && (
            <View style={[s.section, s.cardSection]}>
              <Text style={s.sectionTitle}>Sözleşme & Ödeme</Text>
              <View style={s.paymentInfoRow}>
                <View style={s.paymentInfoItem}>
                  <Text style={s.paymentInfoLabel}>KİRA GÜNÜ</Text>
                  <Text style={s.paymentInfoValue}>{property.rent_day ? `Her ayın ${property.rent_day}. günü` : '—'}</Text>
                </View>
                <View style={s.paymentInfoItem}>
                  <Text style={s.paymentInfoLabel}>AİDAT GÜNÜ</Text>
                  <Text style={s.paymentInfoValue}>{property.dues_day ? `Her ayın ${property.dues_day}. günü` : '—'}</Text>
                </View>
              </View>
              <View style={[s.paymentInfoRow, { marginTop: 12 }]}>
                <View style={s.paymentInfoItem}>
                  <Text style={s.paymentInfoLabel}>SÖZLEŞME BAŞLANGIÇ</Text>
                  <Text style={s.paymentInfoValue}>
                    {property.contract_start ? new Date(property.contract_start).toLocaleDateString('tr-TR') : '—'}
                  </Text>
                </View>
                <View style={s.paymentInfoItem}>
                  <Text style={s.paymentInfoLabel}>SÖZLEŞME BİTİŞ</Text>
                  <Text style={s.paymentInfoValue}>
                    {property.contract_end ? new Date(property.contract_end).toLocaleDateString('tr-TR') : '—'}
                  </Text>
                </View>
              </View>
              {property.contract_duration && (
                <View style={[s.paymentInfoRow, { marginTop: 12 }]}>
                  <View style={s.paymentInfoItem}>
                    <Text style={s.paymentInfoLabel}>SÖZLEŞME SÜRESİ</Text>
                    <Text style={s.paymentInfoValue}>{property.contract_duration} Ay</Text>
                  </View>
                  <View style={s.paymentInfoItem}>
                    <Text style={s.paymentInfoLabel}>AİDAT TUTARI</Text>
                    <Text style={s.paymentInfoValue}>{property.dues_amount ? formatCurrency(property.dues_amount) : '—'}</Text>
                  </View>
                </View>
              )}
            </View>
          )}

          {/* Agent/Landlord: Sözleşme Özeti (kiracı varsa) */}
          {!isTenant && property.tenant_id && (property.contract_start || property.contract_duration || property.dues_amount) && (
            <View style={[s.section, s.cardSection]}>
              <Text style={s.sectionTitle}>Sözleşme Özeti</Text>
              <View style={s.paymentInfoRow}>
                <View style={s.paymentInfoItem}>
                  <Text style={s.paymentInfoLabel}>KİRA GÜNÜ</Text>
                  <Text style={s.paymentInfoValue}>{property.rent_day ? `Her ayın ${property.rent_day}. günü` : '—'}</Text>
                </View>
                <View style={s.paymentInfoItem}>
                  <Text style={s.paymentInfoLabel}>AİDAT</Text>
                  <Text style={s.paymentInfoValue}>{property.dues_amount ? `${formatCurrency(property.dues_amount)} (${property.dues_day || '—'}. gün)` : '—'}</Text>
                </View>
              </View>
              {(property.contract_start || property.contract_end) && (
                <View style={[s.paymentInfoRow, { marginTop: 12 }]}>
                  <View style={s.paymentInfoItem}>
                    <Text style={s.paymentInfoLabel}>BAŞLANGIÇ</Text>
                    <Text style={s.paymentInfoValue}>
                      {property.contract_start ? new Date(property.contract_start).toLocaleDateString('tr-TR') : '—'}
                    </Text>
                  </View>
                  <View style={s.paymentInfoItem}>
                    <Text style={s.paymentInfoLabel}>BİTİŞ ({property.contract_duration ? `${property.contract_duration} ay` : '—'})</Text>
                    <Text style={s.paymentInfoValue}>
                      {property.contract_end ? new Date(property.contract_end).toLocaleDateString('tr-TR') : '—'}
                    </Text>
                  </View>
                </View>
              )}
            </View>
          )}

          <View style={s.section}>
            <Text style={s.sectionTitle}>{tr.properties.peopleInvolved}</Text>
            <View style={s.peopleRow}>
              {landlord && (
                <TouchableOpacity style={s.personCard} activeOpacity={0.8} onPress={() => setContactModal({ full_name: displayName(landlord), email: landlord.email, phone: landlord.phone, roleLabel: tr.agent.owner, iconName: 'home', iconColor: theme.colors.warning, bgColor: theme.colors.warningLight })}>
                  <View style={[s.personImg, { backgroundColor: theme.colors.warningLight, justifyContent: 'center', alignItems: 'center' }]}>
                    <MaterialIcons name="home" size={24} color={theme.colors.warning} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.personRole}>{tr.agent.owner.toUpperCase()}</Text>
                    <Text style={s.personName}>{displayName(landlord)}</Text>
                  </View>
                  <MaterialIcons name="chevron-right" size={16} color={theme.colors.textMuted} />
                </TouchableOpacity>
              )}
              {tenant ? (
                <TouchableOpacity style={s.personCard} activeOpacity={0.8} onPress={() => setContactModal({ full_name: displayName(tenant), email: tenant.email, phone: tenant.phone, roleLabel: tr.agent.tenant, iconName: 'person', iconColor: theme.colors.primary, bgColor: theme.colors.primaryLight })}>
                  <View style={[s.personImg, { backgroundColor: theme.colors.primaryLight, justifyContent: 'center', alignItems: 'center' }]}>
                    <MaterialIcons name="person" size={24} color={theme.colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.personRole}>{tr.agent.tenant.toUpperCase()}</Text>
                    <Text style={s.personName}>{displayName(tenant)}</Text>
                  </View>
                  <MaterialIcons name="chevron-right" size={16} color={theme.colors.textMuted} />
                </TouchableOpacity>
              ) : canEditProperty ? (
                <TouchableOpacity
                  style={[s.personCard, { borderStyle: 'dashed', borderWidth: 1.5, borderColor: theme.colors.primary, backgroundColor: theme.colors.primaryLight }]}
                  onPress={() => router.push(`/agent/add-tenant?propertyId=${property.id}` as any)}
                >
                  <View style={[s.personImg, { backgroundColor: theme.colors.primary, justifyContent: 'center', alignItems: 'center' }]}>
                    <MaterialIcons name="person-add" size={20} color={theme.colors.textInverse} />
                  </View>
                  <Text style={[s.personName, { color: theme.colors.primary }]}>{tr.menu.addTenant}</Text>
                </TouchableOpacity>
              ) : null}
              {agent && (
                <TouchableOpacity style={s.personCard} activeOpacity={0.8} onPress={() => setContactModal({ full_name: displayName(agent), email: agent.email, phone: agent.phone, roleLabel: 'Emlakçı', iconName: 'business', iconColor: theme.colors.warning, bgColor: theme.colors.warningLight })}>
                  <View style={[s.personImg, { backgroundColor: theme.colors.warningLight, justifyContent: 'center', alignItems: 'center' }]}>
                    <MaterialIcons name="business" size={24} color={theme.colors.warning} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.personRole}>EMLAKÇI</Text>
                    <Text style={s.personName}>{displayName(agent)}</Text>
                  </View>
                  <MaterialIcons name="chevron-right" size={16} color={theme.colors.textMuted} />
                </TouchableOpacity>
              )}
              {employee && (
                <TouchableOpacity style={s.personCard} activeOpacity={0.8} onPress={() => setContactModal({ full_name: displayName(employee), email: employee.email, phone: employee.phone, roleLabel: 'Sorumlu Çalışan', iconName: 'badge', iconColor: theme.colors.success, bgColor: theme.colors.successLight })}>
                  <View style={[s.personImg, { backgroundColor: theme.colors.successLight, justifyContent: 'center', alignItems: 'center' }]}>
                    <MaterialIcons name="badge" size={24} color={theme.colors.success} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.personRole}>SORUMLU ÇALIŞAN</Text>
                    <Text style={s.personName}>{displayName(employee)}</Text>
                  </View>
                  <MaterialIcons name="chevron-right" size={16} color={theme.colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* ── MÜLK TAKVİMİ ──────────────────────────────────────────────── */}
          <View style={s.section}>
            <CalendarWidget
              role={userRole as any}
              userId={userData?.id || ''}
              propertyId={property.id}
              hideHeader={true}
            />
          </View>

          {/* ── AKTİVİTE GEÇMİŞİ ──────────────────────────────────────────────── */}
          {activities.length > 0 && (
            <View style={s.section}>
              <Text style={s.sectionTitle}>Aktivite Geçmişi</Text>
              <View style={s.timelineContainer}>
                {activities.map((act, i) => (
                  <View key={act.id} style={s.timelineItem}>
                    <View style={s.timelineLeft}>
                      <View style={[s.timelineDot, {
                        backgroundColor: act.type === 'receipt' ? theme.colors.success : theme.colors.primary,
                      }]} />
                      {i < activities.length - 1 && <View style={s.timelineLine} />}
                    </View>
                    <View style={s.timelineContent}>
                      <Text style={s.timelineTitle}>{act.title}</Text>
                      <Text style={s.timelineDate}>{new Date(act.date).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })}</Text>
                    </View>
                    <View style={[s.timelineTypeIcon, {
                      backgroundColor: act.type === 'receipt' ? theme.colors.successLight : theme.colors.primaryLight,
                    }]}>
                      <MaterialIcons
                        name={act.type === 'receipt' ? 'receipt' : 'build'}
                        size={14}
                        color={act.type === 'receipt' ? theme.colors.success : theme.colors.primary}
                      />
                    </View>
                  </View>
                ))}
              </View>
            </View>
          )}
        </View>
      </AnimatedHeaderScrollView>

      {/* ── İLETİŞİM MODAL ──────────────────────────────────────────────── */}
      <Modal
        visible={!!contactModal}
        transparent
        animationType="fade"
        onRequestClose={() => setContactModal(null)}
      >
        <TouchableOpacity
          style={s.contactOverlay}
          onPress={() => setContactModal(null)}
          activeOpacity={1}
        >
          <TouchableOpacity style={s.contactCard} activeOpacity={1} onPress={() => {}}>
            <View style={[s.contactAvatar, { backgroundColor: contactModal?.bgColor }]}>
              <MaterialIcons name={contactModal?.iconName as any} size={32} color={contactModal?.iconColor} />
            </View>
            <Text style={s.contactName}>{contactModal?.full_name}</Text>
            <Text style={s.contactRoleLabel}>{contactModal?.roleLabel}</Text>

            {contactModal?.phone ? (
              <TouchableOpacity
                style={s.contactRow}
                onPress={async () => {
                  try {
                    const url = `tel:${contactModal?.phone}`;
                    const supported = await Linking.canOpenURL(url);
                    if (supported) {
                      await Linking.openURL(url);
                    } else {
                      Alert.alert(tr.common.error, 'Bu cihazda telefon araması desteklenmiyor.');
                    }
                  } catch (error) {
                    console.error('Error opening tel:', error);
                  }
                }}
              >
                <View style={[s.contactRowIcon, { backgroundColor: theme.colors.successLight }]}>
                  <MaterialIcons name="phone" size={20} color={theme.colors.success} />
                </View>
                <Text style={s.contactRowText}>{contactModal.phone}</Text>
              </TouchableOpacity>
            ) : (
              <View style={[s.contactRow, { opacity: 0.4 }]}>
                <View style={[s.contactRowIcon, { backgroundColor: theme.colors.border }]}>
                  <MaterialIcons name="phone-disabled" size={20} color={theme.colors.textMuted} />
                </View>
                <Text style={s.contactRowText}>Telefon eklenmemiş</Text>
              </View>
            )}

            {contactModal?.email ? (
              <TouchableOpacity
                style={s.contactRow}
                onPress={async () => {
                  try {
                    const url = `mailto:${contactModal?.email}`;
                    const supported = await Linking.canOpenURL(url);
                    if (supported) {
                      await Linking.openURL(url);
                    } else {
                      Alert.alert(tr.common.error, 'Bu cihazda e-posta gönderimi desteklenmiyor.');
                    }
                  } catch (error) {
                    console.error('Error opening mailto:', error);
                  }
                }}
              >
                <View style={[s.contactRowIcon, { backgroundColor: theme.colors.primaryLight }]}>
                  <MaterialIcons name="email" size={20} color={theme.colors.primary} />
                </View>
                <Text style={s.contactRowText}>{contactModal.email}</Text>
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity
              style={s.contactCloseBtn}
              onPress={() => setContactModal(null)}
            >
              <Text style={s.contactCloseBtnText}>Kapat</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
      </View>
    </AnimatedScreen>
  );
}

const useStyles = createThemedStyles((theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.colors.background },
  headerActions: { flexDirection: 'row', gap: 10 },
  headerBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: theme.colors.navGlass, borderWidth: 1, borderColor: theme.colors.border, justifyContent: 'center', alignItems: 'center', ...theme.shadows.sm },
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
  quickInfoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 28 },
  infoChip: { width: '47%', flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: theme.colors.surface, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, ...theme.shadows.sm },
  chipIconBg: { width: 32, height: 32, borderRadius: 8, backgroundColor: theme.colors.primaryLight, justifyContent: 'center', alignItems: 'center' },
  chipLabel: { fontSize: 9, fontWeight: '700', color: theme.colors.textMuted, textTransform: 'uppercase' },
  chipVal: { fontSize: 13, fontWeight: '700', color: theme.colors.textPrimary, marginTop: 1 },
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
  maintenanceCardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 14 },
  maintenanceSubtitle: { fontSize: 13, color: theme.colors.textSecondary, lineHeight: 18, marginTop: -8 },
  maintenanceLinkBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: theme.colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  maintenanceStatGrid: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  maintenanceStatCard: {
    flex: 1,
    backgroundColor: theme.colors.surface2,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  maintenanceStatValue: { fontSize: 18, fontWeight: '700', color: theme.colors.textPrimary },
  maintenanceStatLabel: { fontSize: 11, fontWeight: '700', color: theme.colors.textMuted, textTransform: 'uppercase', marginTop: 4 },
  maintenanceList: { gap: 10 },
  maintenanceItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: theme.colors.surface2,
    borderRadius: 14,
    padding: 12,
  },
  maintenanceItemIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  maintenanceItemTitle: { fontSize: 14, fontWeight: '700', color: theme.colors.textPrimary },
  maintenanceItemMeta: { fontSize: 12, color: theme.colors.textSecondary, marginTop: 4 },
  maintenanceBadge: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  maintenanceBadgeText: { fontSize: 11, fontWeight: '700' },
  maintenanceEmpty: {
    backgroundColor: theme.colors.surface2,
    borderRadius: 14,
    padding: 14,
  },
  maintenanceEmptyText: { fontSize: 13, color: theme.colors.textSecondary, lineHeight: 18 },
  paymentInfoRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  paymentInfoItem: { flex: 1 },
  paymentInfoLabel: { fontSize: 10, color: theme.colors.textMuted, fontWeight: '700' },
  paymentInfoValue: { fontSize: 14, color: theme.colors.textPrimary, fontWeight: '600', marginTop: 4 },
  docItem: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  docIconBg: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  docTitle: { fontSize: 14, fontWeight: '700', color: theme.colors.textPrimary },
  docSub: { fontSize: 12, color: theme.colors.textMuted, marginTop: 2 },
  docBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  docBadgeText: { fontSize: 11, fontWeight: '700' },
  timelineContainer: { paddingLeft: 8 },
  timelineItem: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, minHeight: 48 },
  timelineLeft: { alignItems: 'center', width: 16 },
  timelineDot: { width: 10, height: 10, borderRadius: 5, marginTop: 5 },
  timelineLine: { width: 2, flex: 1, backgroundColor: theme.colors.border, marginTop: 4 },
  timelineContent: { flex: 1, paddingBottom: 12 },
  timelineTitle: { fontSize: 14, fontWeight: '600', color: theme.colors.textPrimary },
  timelineDate: { fontSize: 12, color: theme.colors.textMuted, marginTop: 2 },
  timelineTypeIcon: { width: 28, height: 28, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  peopleRow: { flexDirection: 'column', gap: 12 },
  personCard: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: theme.colors.surface, padding: 14, borderRadius: 16, ...theme.shadows.sm },
  personImg: { width: 44, height: 44, borderRadius: 22 },
  personRole: { fontSize: 11, fontWeight: '700', color: theme.colors.textMuted, textTransform: 'uppercase' },
  personName: { fontSize: 15, fontWeight: '700', color: theme.colors.textPrimary, marginTop: 2 },
  removeTenantIconBtn: {
    marginLeft: 10,
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: theme.colors.error,
    backgroundColor: theme.colors.errorLight,
  },
  contactOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 },
  contactCard: { backgroundColor: theme.colors.surface, borderRadius: 24, padding: 24, width: '100%', alignItems: 'center', ...theme.shadows.md },
  contactAvatar: { width: 72, height: 72, borderRadius: 36, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  contactName: { fontSize: 20, fontWeight: '800', color: theme.colors.textPrimary, textAlign: 'center' },
  contactRoleLabel: { fontSize: 13, color: theme.colors.textMuted, fontWeight: '600', marginTop: 4, marginBottom: 20, textTransform: 'uppercase', letterSpacing: 1 },
  contactRow: { flexDirection: 'row', alignItems: 'center', gap: 12, width: '100%', paddingVertical: 12, borderTopWidth: 1, borderTopColor: theme.colors.border },
  contactRowIcon: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  contactRowText: { fontSize: 15, color: theme.colors.textPrimary, fontWeight: '600', flex: 1 },
  contactCloseBtn: { marginTop: 20, paddingVertical: 12, paddingHorizontal: 32, backgroundColor: theme.colors.primary, borderRadius: 12 },
  contactCloseBtnText: { fontSize: 15, fontWeight: '700', color: theme.colors.textInverse },
}));
