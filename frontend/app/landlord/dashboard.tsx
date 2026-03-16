import React, { useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  ActivityIndicator, Alert, StatusBar, RefreshControl,
  ImageBackground, Image, Pressable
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

const c = theme.colors.stitch;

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
      if (!userStr) {
        router.replace('/');
        return;
      }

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
        setStats({
          total_properties: 0,
          occupied_properties: 0,
          approved_receipts: 0,
          pending_receipts: 0,
        });
        setMonthlyRentTotal(0);
        return;
      }

      const [approvedRes, pendingRes] = await Promise.all([
        supabase
          .from('receipts')
          .select('*', { count: 'exact', head: true })
          .in('property_id', propertyIds)
          .eq('status', 'approved'),
        supabase
          .from('receipts')
          .select('*', { count: 'exact', head: true })
          .in('property_id', propertyIds)
          .eq('status', 'pending'),
      ]);

      if (approvedRes.error || pendingRes.error) {
        throw new Error(tr.errors.loadFailed);
      }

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

      const total = (monthlyReceipts || []).reduce(
        (sum: number, r: any) => sum + (Number(r.amount) || 0),
        0
      );
      setMonthlyRentTotal(total);
    } catch (error) {
      console.error('Dashboard load error:', error);
      Alert.alert(tr.common.error, tr.errors.loadFailed);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadDashboard();
  };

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

      {/* NOTIFICATION DROPDOWN */}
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
        {/* SECTION 1: WELCOME BANNER */}
        <Animated.View entering={FadeInDown.delay(100).duration(500)} style={s.sectionPx}>
          <View style={s.bannerCard}>
            <View style={{ zIndex: 10 }}>
              <Text style={s.bannerTitle}>Hoş geldin, {userData?.full_name || 'Kullanıcı'}</Text>
              <Text style={s.bannerSub}>Mülk yönetiminin tam kontrolü sizde.</Text>
            </View>
            <MaterialIcons name="home-work" size={140} color={c.primary} style={s.bannerBgIcon} />
          </View>
        </Animated.View>

        {/* SECTION 2: FINANCIAL CARD */}
        <Animated.View entering={FadeInDown.delay(150).duration(500)} style={s.sectionPx}>
          <View style={s.financialCard}>
            <Text style={s.financialLabel}>Bu Ayın Geliri</Text>
            <Text style={s.financialAmount}>
              ₺{monthlyRentTotal.toLocaleString('tr-TR')}
            </Text>
            <Text style={s.financialSub}>Onaylanan kira ödemeleri</Text>
          </View>
        </Animated.View>

        {/* SECTION 3: STATS GRID */}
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

        {/* SECTION 4: CALENDAR WIDGET */}
        {userData && (
          <Animated.View entering={FadeInDown.delay(250).duration(500)}>
            <CalendarWidget role="landlord" userId={userData.id} />
          </Animated.View>
        )}

        {/* SECTION 5: SPONSORLU PROJELER */}
        <Animated.View entering={FadeInDown.delay(300).duration(500)} style={s.section}>
          <View style={s.sectionHeader}>
            <Text style={s.sectionTitle}>Sponsorlu Projeler</Text>
            <TouchableOpacity><Text style={s.seeAllText}>Tümünü Gör</Text></TouchableOpacity>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.hScroll}>
            {/* Project 1 */}
            <View style={s.projectCard}>
              <ImageBackground source={{ uri: 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=500' }} style={s.projectImg} />
              <View style={s.projectInfo}>
                <View style={s.projectLoc}>
                  <MaterialIcons name="location-on" size={14} color={c.primary} />
                  <Text style={s.projectLocText}>Istanbul, TR</Text>
                </View>
                <Text style={s.projectTitle}>Ahmet İnşaat</Text>
                <Text style={s.projectSub}>1+1 Daireler - 48 Ay Vade</Text>
                <TouchableOpacity style={s.projectBtn}>
                  <Text style={s.projectBtnText}>Projeyi İncele</Text>
                </TouchableOpacity>
              </View>
            </View>
            {/* Project 2 */}
            <View style={s.projectCard}>
              <ImageBackground source={{ uri: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=500' }} style={s.projectImg} />
              <View style={s.projectInfo}>
                <View style={s.projectLoc}>
                  <MaterialIcons name="location-on" size={14} color={c.primary} />
                  <Text style={s.projectLocText}>Antalya, TR</Text>
                </View>
                <Text style={s.projectTitle}>Modern Yaşam</Text>
                <Text style={s.projectSub}>Merkezi konumda yeni lüks süitler</Text>
                <TouchableOpacity style={s.projectBtn}>
                  <Text style={s.projectBtnText}>Projeyi İncele</Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </Animated.View>

        {/* SECTION 6: EMLAK HABERLERİ */}
        <Animated.View entering={FadeInDown.delay(400).duration(500)} style={s.sectionPx}>
          <Text style={[s.sectionTitle, { marginBottom: 12 }]}>Emlak Haberleri</Text>
          <View style={s.newsStack}>
            <View style={s.newsCard}>
              <Image source={{ uri: 'https://images.unsplash.com/photo-1590283603385-17ffb3a7f29f?w=200' }} style={s.newsImg} />
              <View style={s.newsContent}>
                <View>
                  <Text style={s.newsTitle} numberOfLines={1}>Enflasyonun Konut Fiyatlarına Etkisi</Text>
                  <Text style={s.newsSub} numberOfLines={2}>Piyasa analistleri dördüncü çeyrekte şehir içi konut maliyetlerinde değişim öngörüyor...</Text>
                </View>
                <TouchableOpacity><Text style={s.newsLink}>Devamını oku</Text></TouchableOpacity>
              </View>
            </View>
            <View style={s.newsCard}>
              <Image source={{ uri: 'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?w=200' }} style={s.newsImg} />
              <View style={s.newsContent}>
                <View>
                  <Text style={s.newsTitle} numberOfLines={1}>Tapu Sicil Kuralları Güncellendi</Text>
                  <Text style={s.newsSub} numberOfLines={2}>Dijital kayıt sürecindeki değişiklikler evrak işlerini azaltmayı hedefliyor...</Text>
                </View>
                <TouchableOpacity><Text style={s.newsLink}>Devamını oku</Text></TouchableOpacity>
              </View>
            </View>
          </View>
        </Animated.View>

        {/* SECTION 7: YATIRIM ENDEKSİ */}
        <Animated.View entering={FadeInDown.delay(500).duration(500)} style={s.section}>
          <View style={s.sectionHeader}>
            <Text style={s.sectionTitle}>Yatırım Endeksi</Text>
            <Text style={s.sectionSubLight}>Popüler Bölgeler</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.hScroll}>
            <View style={s.statCard}>
              <ImageBackground source={{ uri: 'https://images.unsplash.com/photo-1524231757912-21f4fe3a7200?w=300' }} style={s.statImg}>
                <View style={s.statOverlay} />
                <View style={s.statContent}>
                  <Text style={s.statLabel}>Nilüfer</Text>
                  <Text style={s.statValue}>+18%</Text>
                </View>
              </ImageBackground>
            </View>
            <View style={s.statCard}>
              <ImageBackground source={{ uri: 'https://images.unsplash.com/photo-1518398046578-8cca57782e17?w=300' }} style={s.statImg}>
                <View style={s.statOverlay} />
                <View style={s.statContent}>
                  <Text style={s.statLabel}>Osmangazi</Text>
                  <Text style={s.statValue}>+14%</Text>
                </View>
              </ImageBackground>
            </View>
            <View style={s.statCard}>
              <ImageBackground source={{ uri: 'https://images.unsplash.com/photo-1542475515-d9cb7c40af64?w=300' }} style={s.statImg}>
                <View style={s.statOverlay} />
                <View style={s.statContent}>
                  <Text style={s.statLabel}>Beşiktaş</Text>
                  <Text style={s.statValue}>+22%</Text>
                </View>
              </ImageBackground>
            </View>
          </ScrollView>
        </Animated.View>

        {/* SECTION 8: NASIL YAPILIR? REHBERLERİ */}
        <Animated.View entering={FadeInDown.delay(600).duration(500)} style={s.sectionPx}>
          <Text style={[s.sectionTitle, { marginBottom: 12 }]}>Nasıl Yapılır? Rehberleri</Text>
          <View style={s.guidesGrid}>
            <TouchableOpacity style={s.guideCard}>
              <View style={s.guideIcon}>
                <MaterialIcons name="account-balance" size={24} color={c.primary} />
              </View>
              <Text style={s.guideText}>Konut Kredisi Nasıl Alınır</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.guideCard}>
              <View style={s.guideIcon}>
                <MaterialIcons name="description" size={24} color={c.primary} />
              </View>
              <Text style={s.guideText}>Tapu İşlemleri Adım Adım</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>

        {/* SECTION 9: HİZMET ORTAKLARIMIZ */}
        <View style={{ paddingBottom: 32 }}>
          <Text style={s.partnersTitle}>Hizmet Ortaklarımız</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.partnersScroll}>
            <View style={s.partnerItem}><MaterialIcons name="local-shipping" size={24} color={c.textMuted} /><Text style={s.partnerText}>MoveIt</Text></View>
            <View style={s.partnerItem}><MaterialIcons name="construction" size={24} color={c.textMuted} /><Text style={s.partnerText}>RenovateCo</Text></View>
            <View style={s.partnerItem}><MaterialIcons name="cleaning-services" size={24} color={c.textMuted} /><Text style={s.partnerText}>CleanPro</Text></View>
            <View style={s.partnerItem}><MaterialIcons name="security" size={24} color={c.textMuted} /><Text style={s.partnerText}>SafeHome</Text></View>
          </ScrollView>
        </View>
      </ScrollView>
    </View>
  );
}

// Shadow utility
const themeShadow = (color = '#000', opacity = 0.05, radius = 4, elevation = 2) => ({
  shadowColor: color,
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: opacity,
  shadowRadius: radius,
  elevation,
});

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: c.bgLight },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: c.bgLight },

  // HEADER
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 16 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logoBox: { backgroundColor: c.primary, padding: 6, borderRadius: 8 },
  headerTitle: { fontSize: 20, fontWeight: '700', color: c.textBrown },
  headerBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: c.cardBg, borderWidth: 1, borderColor: c.orange100, justifyContent: 'center', alignItems: 'center', ...themeShadow() },

  // NOTIFICATION DROPDOWN
  notifOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 50 },
  notifCard: { position: 'absolute', top: 90, right: 16, backgroundColor: c.cardBg, padding: 16, borderRadius: 12, borderWidth: 1, borderColor: c.orange100, ...themeShadow(), width: 250 },
  notifTitle: { fontSize: 16, fontWeight: '700', color: c.textBrown, marginBottom: 8 },
  notifText: { fontSize: 14, color: c.textMuted },

  scrollContent: { paddingBottom: 60 },
  sectionPx: { paddingHorizontal: 16, marginBottom: 24 },
  section: { marginBottom: 24 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingHorizontal: 16, marginBottom: 12 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: c.textBrown },
  sectionSubLight: { fontSize: 12, color: c.textMuted },
  seeAllText: { color: c.primary, fontSize: 14, fontWeight: '600' },
  hScroll: { paddingHorizontal: 16, gap: 16 },

  // BANNER
  bannerCard: { backgroundColor: c.orange50, borderWidth: 1, borderColor: c.orange100, borderRadius: 16, padding: 24, overflow: 'hidden', position: 'relative' },
  bannerTitle: { fontSize: 24, fontWeight: '700', color: c.textBrown, marginBottom: 4 },
  bannerSub: { fontSize: 14, color: c.textMuted, maxWidth: '70%' },
  bannerBgIcon: { position: 'absolute', right: -20, bottom: -40, opacity: 0.05 },

  // FINANCIAL CARD
  financialCard: { backgroundColor: '#14181e', borderRadius: 16, padding: 20, marginBottom: 0 },
  financialLabel: { fontSize: 13, color: 'rgba(255,252,248,0.6)', fontWeight: '500' },
  financialAmount: { fontSize: 32, color: c.primary, fontWeight: '700', marginVertical: 4 },
  financialSub: { fontSize: 12, color: 'rgba(255,252,248,0.5)' },

  // STATS GRID
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 24 },

  // SPONSORED PROJECTS
  projectCard: { width: 280, backgroundColor: c.cardBg, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: c.orange50, ...themeShadow() },
  projectImg: { height: 160, width: '100%', backgroundColor: '#E0E0E0' },
  projectInfo: { padding: 16 },
  projectLoc: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 4 },
  projectLocText: { fontSize: 12, fontWeight: '700', color: c.primary, textTransform: 'uppercase' },
  projectTitle: { fontSize: 16, fontWeight: '700', color: c.textBrown, marginBottom: 4 },
  projectSub: { fontSize: 12, color: c.textMuted, marginBottom: 16 },
  projectBtn: { backgroundColor: c.primary, paddingVertical: 8, borderRadius: 8, alignItems: 'center', ...themeShadow(c.orange200, 0.4, 4, 3) },
  projectBtnText: { color: c.cardBg, fontSize: 14, fontWeight: '700' },

  // NEWS
  newsStack: { gap: 12 },
  newsCard: { flexDirection: 'row', backgroundColor: c.cardBg, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: c.orange50, gap: 12, ...themeShadow() },
  newsImg: { width: 96, height: 96, borderRadius: 8, backgroundColor: '#E0E0E0' },
  newsContent: { flex: 1, justifyContent: 'space-between', paddingVertical: 4 },
  newsTitle: { fontSize: 14, fontWeight: '700', color: c.textBrown },
  newsSub: { fontSize: 12, color: c.textMuted, marginTop: 4 },
  newsLink: { fontSize: 12, fontWeight: '700', color: c.primary, textAlign: 'left' },

  // INVESTMENT INDEX
  statCard: { width: 160, height: 96, borderRadius: 16, overflow: 'hidden' },
  statImg: { width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' },
  statOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.4)' },
  statContent: { zIndex: 10, alignItems: 'center' },
  statLabel: { color: c.cardBg, fontSize: 12, fontWeight: '500' },
  statValue: { color: c.cardBg, fontSize: 18, fontWeight: '700' },

  // GUIDES
  guidesGrid: { flexDirection: 'row', gap: 12 },
  guideCard: { flex: 1, backgroundColor: c.cardBg, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: c.orange50, alignItems: 'center', ...themeShadow() },
  guideIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: c.orange50, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  guideText: { fontSize: 14, fontWeight: '700', color: c.textBrown, textAlign: 'center', lineHeight: 18 },

  // PARTNERS
  partnersTitle: { textAlign: 'center', fontSize: 12, fontWeight: '600', color: c.textMuted, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 16 },
  partnersScroll: { paddingHorizontal: 32, gap: 32, alignItems: 'center' },
  partnerItem: { flexDirection: 'row', alignItems: 'center', gap: 8, opacity: 0.6 },
  partnerText: { fontWeight: '700', color: c.textMuted, fontSize: 16 },
});
