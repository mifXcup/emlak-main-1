import React, { useState, useCallback, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  ActivityIndicator, StatusBar, RefreshControl, Pressable,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import Animated, { FadeInDown, FadeInRight } from 'react-native-reanimated';

import { theme } from '../../app/theme';
import { tr } from '../../app/translations';
import { supabase } from '../../services/supabase';
import { useUserData } from '../../hooks/useUserData';
import { DashboardStatCard } from './DashboardStatCard';
import CalendarWidget from './CalendarWidget';
import DashboardMarketingSection from './DashboardMarketingSection';

const shadow = (color = '#000', opacity = 0.05, radius = 4, elevation = 2) => ({
  shadowColor: color,
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: opacity,
  shadowRadius: radius,
  elevation,
});

// ─── Rol bazlı banner alt yazıları ───────────────────────────────────────────
const BANNER_SUB: Record<string, string> = {
  agent:    tr.agent.bannerSub,
  landlord: 'Mülk yönetiminin tam kontrolü sizde.',
  tenant:   'Bugün emlak sektöründeki en iyi fırsatları keşfedin.',
};

// ─── Tipler ──────────────────────────────────────────────────────────────────
interface AgentStats {
  totalProperties: number;
  occupied: number;
  vacant: number;
  pendingMaintenance: number;
}

interface LandlordStats {
  total_properties: number;
  occupied_properties: number;
  approved_receipts: number;
  pending_receipts: number;
}

interface Activity {
  id: string;
  title: string;
  message: string;
  type: string;
  created_at: string;
}

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const { userData, loading: userLoading, reload: reloadUser } = useUserData();

  const [dataLoading, setDataLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [notifVisible, setNotifVisible] = useState(false);

  // Agent state
  const [agentStats, setAgentStats] = useState<AgentStats>({
    totalProperties: 0, occupied: 0, vacant: 0, pendingMaintenance: 0,
  });
  const [recentActivities, setRecentActivities] = useState<Activity[]>([]);

  // Landlord state
  const [landlordStats, setLandlordStats] = useState<LandlordStats | null>(null);
  const [monthlyRentTotal, setMonthlyRentTotal] = useState(0);

  // Ekrana odaklanıldığında kullanıcı verisini yenile
  useFocusEffect(
    useCallback(() => {
      reloadUser();
    }, [])
  );

  // userData hazır olduğunda rol bazlı veri çek
  useEffect(() => {
    if (!userData) return;
    if (userData.role === 'agent') {
      fetchAgentData();
    } else if (userData.role === 'landlord') {
      fetchLandlordData(userData.id);
    }
    // tenant: ekstra veri çekilmez
  }, [userData?.id, userData?.role]);

  const fetchAgentData = async () => {
    setDataLoading(true);
    try {
      const { data: props, error: pErr } = await supabase.from('properties').select('status');
      const { count: mCount } = await supabase
        .from('maintenance_requests')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'pending');

      if (!pErr && props) {
        const total = props.length;
        const occ = props.filter((p: any) => p.status === 'occupied').length;
        setAgentStats({ totalProperties: total, occupied: occ, vacant: total - occ, pendingMaintenance: mCount || 0 });
      }

      const { data: activities, error: aErr } = await supabase
        .from('notifications')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(5);
      if (!aErr && activities) setRecentActivities(activities);
    } catch {
    } finally {
      setDataLoading(false);
      setRefreshing(false);
    }
  };

  const fetchLandlordData = async (userId: string) => {
    setDataLoading(true);
    try {
      const { data: properties, error: propertiesError } = await supabase
        .from('properties')
        .select('id,status')
        .eq('landlord_id', userId);

      if (propertiesError) throw propertiesError;

      const propertyIds = (properties || []).map((p: any) => p.id);
      const occupiedCount = (properties || []).filter((p: any) => p.status === 'occupied').length;

      if (propertyIds.length === 0) {
        setLandlordStats({ total_properties: 0, occupied_properties: 0, approved_receipts: 0, pending_receipts: 0 });
        setMonthlyRentTotal(0);
        return;
      }

      const [approvedRes, pendingRes] = await Promise.all([
        supabase.from('receipts').select('*', { count: 'exact', head: true }).in('property_id', propertyIds).eq('status', 'approved'),
        supabase.from('receipts').select('*', { count: 'exact', head: true }).in('property_id', propertyIds).eq('status', 'pending'),
      ]);

      if (approvedRes.error || pendingRes.error) throw new Error(tr.errors.loadFailed);

      setLandlordStats({
        total_properties: propertyIds.length,
        occupied_properties: occupiedCount,
        approved_receipts: approvedRes.count || 0,
        pending_receipts: pendingRes.count || 0,
      });

      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
      const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59).toISOString();

      const { data: monthlyReceipts } = await supabase
        .from('receipts')
        .select('amount')
        .in('property_id', propertyIds)
        .eq('status', 'approved')
        .gte('created_at', startOfMonth)
        .lte('created_at', endOfMonth);

      const total = (monthlyReceipts || []).reduce((sum: number, r: any) => sum + (Number(r.amount) || 0), 0);
      setMonthlyRentTotal(total);
    } catch {
    } finally {
      setDataLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    reloadUser();
  };

  // Kullanıcı verisi yoksa ve yükleme bittiyse giriş ekranına yönlendir
  useEffect(() => {
    if (!userLoading && !userData) {
      router.replace('/');
    }
  }, [userLoading, userData]);

  if (userLoading || (!userData && !userLoading)) {
    return <View style={s.loading}><ActivityIndicator size="large" color={theme.colors.primary} /></View>;
  }

  const role = userData?.role ?? 'tenant';
  const bannerSub = BANNER_SUB[role] ?? BANNER_SUB.tenant;

  return (
    <View style={s.container}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />

      {/* ── HEADER ─────────────────────────────────────────────────────────── */}
      <View style={[s.header, { paddingTop: insets.top + 16 }]}>
        <View style={s.headerLeft}>
          <View style={s.logoBox}>
            <MaterialIcons name="domain" size={24} color={theme.colors.surface} />
          </View>
          <Text style={s.headerTitle}>EstateFlow</Text>
        </View>
        <TouchableOpacity style={s.headerBtn} onPress={() => setNotifVisible(!notifVisible)}>
          <MaterialIcons name="notifications" size={22} color={c.primary} />
        </TouchableOpacity>
      </View>

      {/* ── BİLDİRİM PANELİ ────────────────────────────────────────────────── */}
      {notifVisible && (
        <Pressable style={s.notifOverlay} onPress={() => setNotifVisible(false)}>
          <View style={s.notifCard}>
            <Text style={s.notifTitle}>Bildirimler</Text>
            <Text style={s.notifText}>Şu an için yeni bildiriminiz yok.</Text>
          </View>
        </Pressable>
      )}

      <ScrollView
        contentContainerStyle={s.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.primary} />}
      >
        {/* ── BANNER ───────────────────────────────────────────────────────── */}
        <Animated.View entering={FadeInDown.delay(100).duration(500)} style={s.sectionPx}>
          <View style={s.bannerCard}>
            <View style={{ zIndex: 10 }}>
              <Text style={s.bannerTitle}>{tr.agent.bannerTitle} {userData?.full_name || 'Kullanıcı'}</Text>
              <Text style={s.bannerSub}>{bannerSub}</Text>
            </View>
            <MaterialIcons
              name={role === 'agent' ? 'apartment' : 'home-work'}
              size={140}
              color={theme.colors.primary}
              style={s.bannerBgIcon}
            />
          </View>
        </Animated.View>

        {/* ── AGENT: İSTATİSTİKLER ─────────────────────────────────────────── */}
        {role === 'agent' && (
          <View style={s.sectionPx}>
            {dataLoading ? (
              <ActivityIndicator size="small" color={theme.colors.primary} />
            ) : (
              <View style={s.miniStatsGrid}>
                <View style={s.miniStatCard}>
                  <Text style={s.miniStatValue}>{agentStats.totalProperties}</Text>
                  <Text style={s.miniStatLabel}>{tr.agent.total}</Text>
                </View>
                <View style={s.miniStatCard}>
                  <Text style={s.miniStatValue}>{agentStats.occupied}</Text>
                  <Text style={s.miniStatLabel}>{tr.agent.occupied}</Text>
                </View>
                <View style={s.miniStatCard}>
                  <Text style={s.miniStatValue}>{agentStats.vacant}</Text>
                  <Text style={s.miniStatLabel}>{tr.agent.vacant}</Text>
                </View>
                <View style={s.miniStatCard}>
                  <Text style={s.miniStatValue}>{agentStats.pendingMaintenance}</Text>
                  <Text style={s.miniStatLabel}>{tr.agent.pending}</Text>
                </View>
              </View>
            )}
          </View>
        )}

        {/* ── LANDLORD: FİNANSAL KART ──────────────────────────────────────── */}
        {role === 'landlord' && (
          <Animated.View entering={FadeInDown.delay(150).duration(500)} style={s.sectionPx}>
            <View style={s.financialCard}>
              <Text style={s.financialLabel}>Bu Ayın Geliri</Text>
              <Text style={s.financialAmount}>₺{monthlyRentTotal.toLocaleString('tr-TR')}</Text>
              <Text style={s.financialSub}>Onaylanan kira ödemeleri</Text>
            </View>
          </Animated.View>
        )}

        {/* ── LANDLORD: İSTATİSTİK KARTLARI ────────────────────────────────── */}
        {role === 'landlord' && (
          <Animated.View entering={FadeInDown.delay(200).duration(500)} style={s.sectionPx}>
            <View style={s.statsGrid}>
              <DashboardStatCard
                title={tr.dashboard.totalProperties}
                value={landlordStats?.total_properties || 0}
                iconName="business-outline"
                iconColor={theme.colors.primary}
                dotColor={theme.colors.primary}
                backgroundColor={theme.colors.primaryLight}
                textColor={theme.colors.textPrimary}
              />
              <DashboardStatCard
                title={tr.dashboard.occupied}
                value={landlordStats?.occupied_properties || 0}
                iconName="checkmark-circle-outline"
                iconColor={theme.colors.success}
                dotColor={theme.colors.success}
                backgroundColor={theme.colors.successLight}
                textColor={theme.colors.textPrimary}
              />
              <DashboardStatCard
                title={tr.receipts.approved}
                value={landlordStats?.approved_receipts || 0}
                iconName="receipt-outline"
                iconColor={theme.colors.info}
                dotColor={theme.colors.info}
                backgroundColor={theme.colors.infoLight}
                textColor={theme.colors.textPrimary}
              />
              <DashboardStatCard
                title={tr.receipts.pending}
                value={landlordStats?.pending_receipts || 0}
                iconName="time-outline"
                iconColor={theme.colors.warning}
                dotColor={theme.colors.warning}
                backgroundColor={theme.colors.warningLight}
                textColor={theme.colors.textPrimary}
              />
            </View>
          </Animated.View>
        )}

        {/* ── TAKVİM WİDGET (tüm roller) ───────────────────────────────────── */}
        {userData && (
          <Animated.View entering={FadeInDown.delay(role === 'landlord' ? 250 : 150).duration(500)}>
            <CalendarWidget role={role as 'agent' | 'landlord' | 'tenant'} userId={userData.id} />
          </Animated.View>
        )}

        {/* ── AGENT: SON AKTİVİTELER ───────────────────────────────────────── */}
        {role === 'agent' && (
          <View style={s.sectionPx}>
            <Text style={s.sectionTitle}>{tr.agent.recentActivity}</Text>
            <View style={s.activityStack}>
              {recentActivities.length > 0 ? recentActivities.map((act, i) => (
                <Animated.View
                  key={act.id}
                  entering={FadeInRight.delay(i * 100).duration(500)}
                  style={s.activityCard}
                >
                  <View style={[s.activityIcon, { backgroundColor: act.type === 'maintenance' ? '#FFE0B2' : '#E1F5FE' }]}>
                    <MaterialIcons
                      name={act.type === 'maintenance' ? 'build' : 'receipt'}
                      size={18}
                      color={act.type === 'maintenance' ? '#F57C00' : '#0288D1'}
                    />
                  </View>
                  <View style={s.activityInfo}>
                    <Text style={s.activityTitle}>{act.title}</Text>
                    <Text style={s.activityMsg} numberOfLines={1}>{act.message}</Text>
                  </View>
                  <Text style={s.activityTime}>{new Date(act.created_at).toLocaleDateString('tr-TR')}</Text>
                </Animated.View>
              )) : (
                <Text style={s.emptyText}>{tr.agent.noActivity}</Text>
              )}
            </View>
          </View>
        )}

        {/* ── PAZARLAMA BÖLÜMLERİ (tüm roller) ────────────────────────────── */}
        <DashboardMarketingSection />
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.colors.background },

  // Header
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 16 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logoBox: { backgroundColor: theme.colors.primary, padding: 6, borderRadius: 8 },
  headerTitle: { fontSize: 20, fontWeight: '700', color: theme.colors.textPrimary },
  headerBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, justifyContent: 'center', alignItems: 'center', ...shadow() },

  // Bildirim paneli
  notifOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 50 },
  notifCard: { position: 'absolute', top: 90, right: 16, backgroundColor: theme.colors.surface, padding: 16, borderRadius: 12, borderWidth: 1, borderColor: theme.colors.border, ...shadow(), width: 250 },
  notifTitle: { fontSize: 16, fontWeight: '700', color: theme.colors.textPrimary, marginBottom: 8 },
  notifText: { fontSize: 14, color: theme.colors.textMuted },

  // Scroll
  scrollContent: { paddingBottom: 60 },
  sectionPx: { paddingHorizontal: 16, marginBottom: 24 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: theme.colors.textPrimary },

  // Banner
  bannerCard: { backgroundColor: theme.colors.primaryLight, borderWidth: 1, borderColor: theme.colors.primary, borderRadius: 16, padding: 24, overflow: 'hidden', position: 'relative' },
  bannerTitle: { fontSize: 24, fontWeight: '700', color: theme.colors.textPrimary, marginBottom: 4 },
  bannerSub: { fontSize: 14, color: theme.colors.textMuted, maxWidth: '70%' },
  bannerBgIcon: { position: 'absolute', right: -20, bottom: -40, opacity: 0.05 },

  // Agent mini istatistik kartları
  miniStatsGrid: { flexDirection: 'row', gap: 12, marginTop: 16 },
  miniStatCard: { flex: 1, backgroundColor: theme.colors.surface, borderRadius: 12, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: theme.colors.border, ...shadow() },
  miniStatValue: { fontSize: 18, fontWeight: '700', color: theme.colors.primary },
  miniStatLabel: { fontSize: 10, color: theme.colors.textMuted, marginTop: 2, textTransform: 'uppercase' },

  // Landlord finansal kart
  financialCard: { backgroundColor: '#14181e', borderRadius: 16, padding: 20 },
  financialLabel: { fontSize: 13, color: 'rgba(255,252,248,0.6)', fontWeight: '500' },
  financialAmount: { fontSize: 32, color: theme.colors.primary, fontWeight: '700', marginVertical: 4 },
  financialSub: { fontSize: 12, color: 'rgba(255,252,248,0.5)' },

  // Landlord stat grid
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 24 },

  // Agent aktivite listesi
  activityStack: { marginTop: 12, gap: 10 },
  activityCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: c.cardBg, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: c.orange50, ...shadow() },
  activityIcon: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  activityInfo: { flex: 1 },
  activityTitle: { fontSize: 14, fontWeight: '700', color: c.textBrown },
  activityMsg: { fontSize: 12, color: c.textMuted, marginTop: 2 },
  activityTime: { fontSize: 10, color: c.textMuted, fontWeight: '500' },
  emptyText: { fontSize: 14, color: c.textMuted, textAlign: 'center', fontStyle: 'italic', marginTop: 8 },
});
