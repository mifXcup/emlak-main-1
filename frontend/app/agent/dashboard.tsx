import React, { useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  ActivityIndicator, StatusBar, RefreshControl, Pressable,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, FadeInRight } from 'react-native-reanimated';

import { theme } from '../theme';
import { tr } from '../translations';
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

export default function AgentDashboard() {
  const insets = useSafeAreaInsets();
  const [userData, setUserData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [notifVisible, setNotifVisible] = useState(false);
  const [stats, setStats] = useState({
    totalProperties: 0,
    occupied: 0,
    vacant: 0,
    pendingMaintenance: 0,
  });
  const [recentActivities, setRecentActivities] = useState<any[]>([]);

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
      fetchStats();
      fetchRecentActivity();
    }, [])
  );

  const loadDashboard = async () => {
    try {
      const userStr = await AsyncStorage.getItem('user_data');
      if (!userStr) { router.replace('/'); return; }
      setUserData(JSON.parse(userStr));
    } catch (error) {
      console.error('Dashboard load error:', error);
    }
  };

  const fetchStats = async () => {
    try {
      const { data: props, error: pErr } = await supabase.from('properties').select('status');
      const { count: mCount } = await supabase
        .from('maintenance_requests')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'pending');

      if (!pErr && props) {
        const total = props.length;
        const occ = props.filter((p: any) => p.status === 'occupied').length;
        setStats({
          totalProperties: total,
          occupied: occ,
          vacant: total - occ,
          pendingMaintenance: mCount || 0,
        });
      }
    } catch (error) {
      console.error('Stats fetch error:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const fetchRecentActivity = async () => {
    try {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(5);
      if (!error && data) setRecentActivities(data);
    } catch (error) {
      console.error('Activity fetch error:', error);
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
          <Text style={s.headerTitle}>Estatesy</Text>
        </View>
        <TouchableOpacity style={s.headerBtn} onPress={() => setNotifVisible(!notifVisible)}>
          <MaterialIcons name="notifications" size={22} color={c.primary} />
        </TouchableOpacity>
      </View>

      {notifVisible && (
        <Pressable style={s.notifOverlay} onPress={() => setNotifVisible(false)}>
          <View style={s.notifCard}>
            <Text style={s.notifTitle}>{tr.maintenance.title}</Text>
            <Text style={s.notifText}>{tr.agent.noActivity}</Text>
          </View>
        </Pressable>
      )}

      <ScrollView
        contentContainerStyle={s.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.primary} />}
      >
        {/* BANNER */}
        <View style={s.sectionPx}>
          <View style={s.bannerCard}>
            <View style={{ zIndex: 10 }}>
              <Text style={s.bannerTitle}>{tr.agent.bannerTitle} {userData?.full_name || 'Admin'}</Text>
              <Text style={s.bannerSub}>{tr.agent.bannerSub}</Text>
            </View>
            <MaterialIcons name="apartment" size={140} color={c.primary} style={s.bannerBgIcon} />
          </View>
        </View>

        {/* STATS GRID */}
        <View style={s.sectionPx}>
          <View style={s.statsGrid}>
            <View style={s.miniStatCard}>
              <Text style={s.miniStatValue}>{stats.totalProperties}</Text>
              <Text style={s.miniStatLabel}>{tr.agent.total}</Text>
            </View>
            <View style={s.miniStatCard}>
              <Text style={s.miniStatValue}>{stats.occupied}</Text>
              <Text style={s.miniStatLabel}>{tr.agent.occupied}</Text>
            </View>
            <View style={s.miniStatCard}>
              <Text style={s.miniStatValue}>{stats.vacant}</Text>
              <Text style={s.miniStatLabel}>{tr.agent.vacant}</Text>
            </View>
            <View style={s.miniStatCard}>
              <Text style={s.miniStatValue}>{stats.pendingMaintenance}</Text>
              <Text style={s.miniStatLabel}>{tr.agent.pending}</Text>
            </View>
          </View>
        </View>

        {/* CALENDAR WIDGET */}
        {userData && <CalendarWidget role="agent" userId={userData.id} />}

        {/* RECENT ACTIVITY */}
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
  sectionTitle: { fontSize: 18, fontWeight: '700', color: c.textBrown },

  bannerCard: { backgroundColor: c.orange50, borderWidth: 1, borderColor: c.orange100, borderRadius: 16, padding: 24, overflow: 'hidden', position: 'relative' },
  bannerTitle: { fontSize: 24, fontWeight: '700', color: c.textBrown, marginBottom: 4 },
  bannerSub: { fontSize: 14, color: c.textMuted, maxWidth: '70%' },
  bannerBgIcon: { position: 'absolute', right: -20, bottom: -40, opacity: 0.05 },

  statsGrid: { flexDirection: 'row', gap: 12, marginTop: 16 },
  miniStatCard: { flex: 1, backgroundColor: c.cardBg, borderRadius: 12, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: c.orange50, ...shadow() },
  miniStatValue: { fontSize: 18, fontWeight: '700', color: c.primary },
  miniStatLabel: { fontSize: 10, color: c.textMuted, marginTop: 2, textTransform: 'uppercase' },

  activityStack: { marginTop: 12, gap: 10 },
  activityCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: c.cardBg, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: c.orange50, ...shadow() },
  activityIcon: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  activityInfo: { flex: 1 },
  activityTitle: { fontSize: 14, fontWeight: '700', color: c.textBrown },
  activityMsg: { fontSize: 12, color: c.textMuted, marginTop: 2 },
  activityTime: { fontSize: 10, color: c.textMuted, fontWeight: '500' },
  emptyText: { fontSize: 14, color: c.textMuted, textAlign: 'center', fontStyle: 'italic', marginTop: 8 },
});
