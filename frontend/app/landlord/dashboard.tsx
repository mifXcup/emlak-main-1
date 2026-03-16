import React, { useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  ActivityIndicator, Alert, StatusBar, RefreshControl, Pressable,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { theme } from '../theme';
import { tr } from '../translations';
import { supabase } from '../../services/supabase';
import { DashboardStatCard } from '../../components/Shared/DashboardStatCard';
import CalendarWidget from '../../components/Shared/CalendarWidget';
import DashboardMarketingSection from '../../components/Shared/DashboardMarketingSection';

const c = theme.colors.stitch;

const shadow = (color = '#000', opacity = 0.05, radius = 4, elevation = 2) => ({
  shadowColor: color,
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: opacity,
  shadowRadius: radius,
  elevation,
});

interface DashboardStats {
  total_properties: number;
  occupied_properties: number;
  approved_receipts: number;
  pending_receipts: number;
}

export default function LandlordDashboard() {
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [userData, setUserData] = useState<any>(null);
  const [monthlyRentTotal, setMonthlyRentTotal] = useState<number>(0);
  const [notifVisible, setNotifVisible] = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, [])
  );

  const loadDashboard = async () => {
    try {
      const userStr = await AsyncStorage.getItem('user_data');
      if (!userStr) { router.replace('/'); return; }

      const user = JSON.parse(userStr);
      setUserData(user);

      const { data: properties, error: propertiesError } = await supabase
        .from('properties')
        .select('id,status')
        .eq('landlord_id', user.id);

      if (propertiesError) throw propertiesError;

      const propertyIds = (properties || []).map((p: any) => p.id);
      const occupiedCount = (properties || []).filter((p: any) => p.status === 'occupied').length;

      if (propertyIds.length === 0) {
        setStats({ total_properties: 0, occupied_properties: 0, approved_receipts: 0, pending_receipts: 0 });
        setMonthlyRentTotal(0);
        return;
      }

      const [approvedRes, pendingRes] = await Promise.all([
        supabase.from('receipts').select('*', { count: 'exact', head: true }).in('property_id', propertyIds).eq('status', 'approved'),
        supabase.from('receipts').select('*', { count: 'exact', head: true }).in('property_id', propertyIds).eq('status', 'pending'),
      ]);

      if (approvedRes.error || pendingRes.error) throw new Error(tr.errors.loadFailed);

      setStats({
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
    } catch (error) {
      console.error('Dashboard load error:', error);
      Alert.alert(tr.common.error, tr.errors.loadFailed);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => { setRefreshing(true); loadDashboard(); };

  if (loading) return <View style={s.loading}><ActivityIndicator size="large" color={c.primary} /></View>;

  return (
    <View style={s.container}>
      <StatusBar barStyle="dark-content" backgroundColor={c.bgLight} />

      {/* HEADER */}
      <View style={[s.header, { paddingTop: insets.top + 16 }]}>
        <View style={s.headerLeft}>
          <View style={s.logoBox}>
            <MaterialIcons name="domain" size={24} color={c.cardBg} />
          </View>
          <Text style={s.headerTitle}>EstateFlow</Text>
        </View>
        <TouchableOpacity style={s.headerBtn} onPress={() => setNotifVisible(!notifVisible)}>
          <MaterialIcons name="notifications" size={22} color={c.primary} />
        </TouchableOpacity>
      </View>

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
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.primary} />}
      >
        {/* BANNER */}
        <Animated.View entering={FadeInDown.delay(100).duration(500)} style={s.sectionPx}>
          <View style={s.bannerCard}>
            <View style={{ zIndex: 10 }}>
              <Text style={s.bannerTitle}>Hoş geldin, {userData?.full_name || 'Kullanıcı'}</Text>
              <Text style={s.bannerSub}>Mülk yönetiminin tam kontrolü sizde.</Text>
            </View>
            <MaterialIcons name="home-work" size={140} color={c.primary} style={s.bannerBgIcon} />
          </View>
        </Animated.View>

        {/* FINANCIAL CARD */}
        <Animated.View entering={FadeInDown.delay(150).duration(500)} style={s.sectionPx}>
          <View style={s.financialCard}>
            <Text style={s.financialLabel}>Bu Ayın Geliri</Text>
            <Text style={s.financialAmount}>₺{monthlyRentTotal.toLocaleString('tr-TR')}</Text>
            <Text style={s.financialSub}>Onaylanan kira ödemeleri</Text>
          </View>
        </Animated.View>

        {/* STATS GRID */}
        <Animated.View entering={FadeInDown.delay(200).duration(500)} style={s.sectionPx}>
          <View style={s.statsGrid}>
            <DashboardStatCard
              title={tr.dashboard.totalProperties}
              value={stats?.total_properties || 0}
              iconName="business-outline"
              iconColor={theme.colors.primary}
              dotColor={theme.colors.primary}
              backgroundColor={theme.colors.primaryLight}
              textColor={theme.colors.textPrimary}
            />
            <DashboardStatCard
              title={tr.dashboard.occupied}
              value={stats?.occupied_properties || 0}
              iconName="checkmark-circle-outline"
              iconColor={theme.colors.success}
              dotColor={theme.colors.success}
              backgroundColor={theme.colors.successLight}
              textColor={theme.colors.textPrimary}
            />
            <DashboardStatCard
              title={tr.receipts.approved}
              value={stats?.approved_receipts || 0}
              iconName="receipt-outline"
              iconColor={theme.colors.info}
              dotColor={theme.colors.info}
              backgroundColor={theme.colors.infoLight}
              textColor={theme.colors.textPrimary}
            />
            <DashboardStatCard
              title={tr.receipts.pending}
              value={stats?.pending_receipts || 0}
              iconName="time-outline"
              iconColor={theme.colors.warning}
              dotColor={theme.colors.warning}
              backgroundColor={theme.colors.warningLight}
              textColor={theme.colors.textPrimary}
            />
          </View>
        </Animated.View>

        {/* CALENDAR WIDGET */}
        {userData && (
          <Animated.View entering={FadeInDown.delay(250).duration(500)}>
            <CalendarWidget role="landlord" userId={userData.id} />
          </Animated.View>
        )}

        {/* SHARED MARKETING SECTIONS */}
        <DashboardMarketingSection />
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: c.bgLight },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: c.bgLight },

  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 16 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logoBox: { backgroundColor: c.primary, padding: 6, borderRadius: 8 },
  headerTitle: { fontSize: 20, fontWeight: '700', color: c.textBrown },
  headerBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: c.cardBg, borderWidth: 1, borderColor: c.orange100, justifyContent: 'center', alignItems: 'center', ...shadow() },

  notifOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 50 },
  notifCard: { position: 'absolute', top: 90, right: 16, backgroundColor: c.cardBg, padding: 16, borderRadius: 12, borderWidth: 1, borderColor: c.orange100, ...shadow(), width: 250 },
  notifTitle: { fontSize: 16, fontWeight: '700', color: c.textBrown, marginBottom: 8 },
  notifText: { fontSize: 14, color: c.textMuted },

  scrollContent: { paddingBottom: 60 },
  sectionPx: { paddingHorizontal: 16, marginBottom: 24 },

  bannerCard: { backgroundColor: c.orange50, borderWidth: 1, borderColor: c.orange100, borderRadius: 16, padding: 24, overflow: 'hidden', position: 'relative' },
  bannerTitle: { fontSize: 24, fontWeight: '700', color: c.textBrown, marginBottom: 4 },
  bannerSub: { fontSize: 14, color: c.textMuted, maxWidth: '70%' },
  bannerBgIcon: { position: 'absolute', right: -20, bottom: -40, opacity: 0.05 },

  financialCard: { backgroundColor: '#14181e', borderRadius: 16, padding: 20 },
  financialLabel: { fontSize: 13, color: 'rgba(255,252,248,0.6)', fontWeight: '500' },
  financialAmount: { fontSize: 32, color: c.primary, fontWeight: '700', marginVertical: 4 },
  financialSub: { fontSize: 12, color: 'rgba(255,252,248,0.5)' },

  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 24 },
});
