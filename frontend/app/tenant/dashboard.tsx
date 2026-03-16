import React, { useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  ActivityIndicator, StatusBar, RefreshControl, Pressable,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { theme } from '../theme';
import { supabase } from '../../services/supabase';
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

export default function TenantDashboard() {
  const insets = useSafeAreaInsets();
  const [userData, setUserData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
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
      setUserData(JSON.parse(userStr));
    } catch (error) {
      console.error('Dashboard load error:', error);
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
              <Text style={s.bannerSub}>Bugün emlak sektöründeki en iyi fırsatları keşfedin.</Text>
            </View>
            <MaterialIcons name="home-work" size={140} color={c.primary} style={s.bannerBgIcon} />
          </View>
        </Animated.View>

        {/* CALENDAR WIDGET */}
        {userData && (
          <Animated.View entering={FadeInDown.delay(150).duration(500)}>
            <CalendarWidget role="tenant" userId={userData.id} />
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
});
