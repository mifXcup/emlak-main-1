import React, { useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  ActivityIndicator, StatusBar, RefreshControl,
  ImageBackground, Image, Pressable
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import Animated, { 
  useSharedValue, useAnimatedStyle, withSpring, withTiming, interpolate, Extrapolate,
  FadeInRight
} from 'react-native-reanimated';

import { theme } from '../theme';
import { tr } from '../translations';
import { supabase } from '../../services/supabase';
import CalendarWidget from '../../components/Shared/CalendarWidget';

const c = theme.colors.stitch;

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
    pendingMaintenance: 0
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
      const { count: mCount, error: mErr } = await supabase.from('maintenance_requests')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'pending');

      if (!pErr && props) {
        const total = props.length;
        const occ = props.filter(p => p.status === 'occupied').length;
        setStats({
          totalProperties: total,
          occupied: occ,
          vacant: total - occ,
          pendingMaintenance: mCount || 0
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
      
      if (!error && data) {
        setRecentActivities(data);
      }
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

      {/* NOTIFICATION SOHBET BALONU */}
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
        {/* BANNER (Section 1) */}
        <View style={s.sectionPx}>
          <View style={s.bannerCard}>
            <View style={{ zIndex: 10 }}>
              <Text style={s.bannerTitle}>{tr.agent.bannerTitle} {userData?.full_name || 'Admin'}</Text>
              <Text style={s.bannerSub}>{tr.agent.bannerSub}</Text>
            </View>
            <MaterialIcons name="apartment" size={140} color={c.primary} style={s.bannerBgIcon} />
          </View>
        </View>

        {/* STATS OVERVIEW (Stitch Addition) */}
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
        {userData && (
          <CalendarWidget role="agent" userId={userData.id} />
        )}

        {/* SPONSORED PROJECTS (Section 2) */}
        <View style={s.section}>
          <View style={s.sectionHeader}>
            <Text style={s.sectionTitle}>{tr.agent.sponsoredProjects}</Text>
            <TouchableOpacity><Text style={s.seeAllText}>{tr.agent.seeAll}</Text></TouchableOpacity>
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
                 <Text style={s.projectTitle}>{tr.content.project1Title}</Text>
                <Text style={s.projectSub}>{tr.content.project1Sub}</Text>
                <TouchableOpacity style={s.projectBtn}>
                  <Text style={s.projectBtnText}>{tr.agent.seeAll}</Text>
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
                <Text style={s.projectTitle}>{tr.content.project2Title}</Text>
                <Text style={s.projectSub}>{tr.content.project2Sub}</Text>
                <TouchableOpacity style={s.projectBtn}>
                  <Text style={s.projectBtnText}>{tr.agent.seeAll}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </View>

        {/* RECENT ACTIVITY (Stitch Addition) */}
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

         {/* REAL ESTATE NEWS (Section 3) */}
        <View style={s.sectionPx}>
          <Text style={[s.sectionTitle, { marginBottom: 12 }]}>{tr.agent.news}</Text>
          <View style={s.newsStack}>
            <View style={s.newsCard}>
              <Image source={{ uri: 'https://images.unsplash.com/photo-1590283603385-17ffb3a7f29f?w=200' }} style={s.newsImg} />
              <View style={s.newsContent}>
                <View>
                  <Text style={s.newsTitle} numberOfLines={1}>{tr.content.news1Title}</Text>
                  <Text style={s.newsSub} numberOfLines={2}>{tr.content.news1Sub}</Text>
                </View>
                <TouchableOpacity><Text style={s.newsLink}>{tr.agent.readMore}</Text></TouchableOpacity>
              </View>
            </View>
            <View style={s.newsCard}>
              <Image source={{ uri: 'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?w=200' }} style={s.newsImg} />
              <View style={s.newsContent}>
                <View>
                  <Text style={s.newsTitle} numberOfLines={1}>{tr.content.news2Title}</Text>
                  <Text style={s.newsSub} numberOfLines={2}>{tr.content.news2Sub}</Text>
                </View>
                <TouchableOpacity><Text style={s.newsLink}>{tr.agent.readMore}</Text></TouchableOpacity>
              </View>
            </View>
          </View>
        </View>

        {/* INVESTMENT INDEX (Section 4) */}
        <View style={s.section}>
          <View style={s.sectionHeader}>
            <Text style={s.sectionTitle}>{tr.agent.investmentIndex}</Text>
            <Text style={s.sectionSubLight}>{tr.agent.popularAreas}</Text>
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
        </View>

        {/* HOW TO GUIDES (Section 5) */}
        <View style={s.sectionPx}>
          <Text style={[s.sectionTitle, { marginBottom: 12 }]}>{tr.agent.howToGuides}</Text>
          <View style={s.guidesGrid}>
            <TouchableOpacity style={s.guideCard}>
              <View style={s.guideIcon}>
                <MaterialIcons name="account-balance" size={24} color={c.primary} />
              </View>
              <Text style={s.guideText}>{tr.content.guide1}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.guideCard}>
              <View style={s.guideIcon}>
                <MaterialIcons name="description" size={24} color={c.primary} />
              </View>
              <Text style={s.guideText}>{tr.content.guide2}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* HAPPY CLIENTS (Section 6) */}
        <View style={s.section}>
          <Text style={[s.sectionTitle, { paddingHorizontal: 16, marginBottom: 12 }]}>{tr.content.happyClients}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.hScroll}>
            {/* Client 1 */}
            <View style={s.clientCard}>
              <View style={s.clientHeader}>
                <Image source={{ uri: 'https://i.pravatar.cc/150?img=47' }} style={s.clientAvatar} />
                <View>
                  <Text style={s.clientName}>Ayşe Demir</Text>
                  <View style={s.starsRow}>
                    <MaterialIcons name="star" size={12} color={c.orange400} />
                    <MaterialIcons name="star" size={12} color={c.orange400} />
                    <MaterialIcons name="star" size={12} color={c.orange400} />
                    <MaterialIcons name="star" size={12} color={c.orange400} />
                    <MaterialIcons name="star-half" size={12} color={c.orange400} />
                  </View>
                </View>
              </View>
              <Text style={s.clientQuote}>&quot;{tr.content.client1Quote}&quot;</Text>
            </View>
            {/* Client 2 */}
            <View style={s.clientCard}>
              <View style={s.clientHeader}>
                <Image source={{ uri: 'https://i.pravatar.cc/150?img=11' }} style={s.clientAvatar} />
                <View>
                  <Text style={s.clientName}>Mert Yılmaz</Text>
                  <View style={s.starsRow}>
                    <MaterialIcons name="star" size={12} color={c.orange400} />
                    <MaterialIcons name="star" size={12} color={c.orange400} />
                    <MaterialIcons name="star" size={12} color={c.orange400} />
                    <MaterialIcons name="star" size={12} color={c.orange400} />
                    <MaterialIcons name="star" size={12} color={c.orange400} />
                  </View>
                </View>
              </View>
              <Text style={s.clientQuote}>&quot;{tr.content.client2Quote}&quot;</Text>
            </View>
          </ScrollView>
        </View>

        {/* OUR ACHIEVEMENTS (Section 7) */}
        <View style={s.sectionPx}>
          <Text style={[s.sectionTitle, { textAlign: 'center', marginBottom: 12 }]}>{tr.agent.achievements}</Text>
          <View style={s.achieveGrid}>
            <View style={s.achieveCardPrimary}>
              <MaterialIcons name="add-shopping-cart" size={24} color={c.cardBg} style={{ marginBottom: 4 }} />
              <Text style={s.achieveValueP}>10.000+</Text>
              <Text style={s.achieveLabelP}>{tr.content.achieve1Label}</Text>
            </View>
            <View style={s.achieveCard}>
              <MaterialIcons name="groups" size={24} color={c.primary} style={{ marginBottom: 4 }} />
              <Text style={s.achieveValue}>50+</Text>
              <Text style={s.achieveLabel}>{tr.content.achieve2Label}</Text>
            </View>
            <View style={s.achieveCard}>
              <MaterialIcons name="emoji-events" size={24} color={c.primary} style={{ marginBottom: 4 }} />
              <Text style={s.achieveValue}>12</Text>
              <Text style={s.achieveLabel}>{tr.content.achieve3Label}</Text>
            </View>
            <View style={s.achieveCard}>
              <MaterialIcons name="apartment" size={24} color={c.primary} style={{ marginBottom: 4 }} />
              <Text style={s.achieveValue}>850+</Text>
              <Text style={s.achieveLabel}>{tr.content.achieve4Label}</Text>
            </View>
          </View>
        </View>

        {/* SERVICE PARTNERS (Section 8) */}
        <View style={{ paddingBottom: 32 }}>
          <Text style={s.partnersTitle}>{tr.agent.partners}</Text>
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

// NOTE: Theme Shadow utility
const themeShadow = (color = '#000', opacity = 0.05, radius = 4, elevation = 2) => ({
  shadowColor: color,
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: opacity,
  shadowRadius: radius,
  elevation,
});

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: c.bgLight, paddingBottom: 0 },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: c.bgLight },

  // HEADER
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 16 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logoBox: { backgroundColor: c.primary, padding: 6, borderRadius: 8 },
  headerTitle: { fontSize: 20, fontWeight: '700', color: c.textBrown },
  headerBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: c.cardBg, borderWidth: 1, borderColor: c.orange100, justifyContent: 'center', alignItems: 'center', ...themeShadow() },

  // NOTIFS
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

  // STATS GRID
  statsGrid: { flexDirection: 'row', gap: 12, marginTop: 16 },
  miniStatCard: { flex: 1, backgroundColor: c.cardBg, borderRadius: 12, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: c.orange50, ...themeShadow() },
  miniStatValue: { fontSize: 18, fontWeight: '700', color: c.primary },
  miniStatLabel: { fontSize: 10, color: c.textMuted, marginTop: 2, textTransform: 'uppercase' },

  // ACTIVITY STACK
  activityStack: { marginTop: 12, gap: 10 },
  activityCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: c.cardBg, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: c.orange50, ...themeShadow() },
  activityIcon: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  activityInfo: { flex: 1 },
  activityTitle: { fontSize: 14, fontWeight: '700', color: c.textBrown },
  activityMsg: { fontSize: 12, color: c.textMuted, marginTop: 2 },
  activityTime: { fontSize: 10, color: c.textMuted, fontWeight: '500' },
  emptyText: { fontSize: 14, color: c.textMuted, textAlign: 'center', fontStyle: 'italic', marginTop: 8 },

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

  // HAPPY CLIENTS
  clientCard: { width: 260, backgroundColor: c.cardBg, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: c.orange50, ...themeShadow() },
  clientHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  clientAvatar: { width: 40, height: 40, borderRadius: 20 },
  clientName: { fontSize: 14, fontWeight: '700', color: c.textBrown },
  starsRow: { flexDirection: 'row', gap: 2, marginTop: 2 },
  clientQuote: { fontSize: 12, fontStyle: 'italic', color: c.textMuted },

  // ACHIEVEMENTS
  achieveGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  achieveCardPrimary: { width: '48%', backgroundColor: c.primary, padding: 16, borderRadius: 16, alignItems: 'center', ...themeShadow() },
  achieveValueP: { fontSize: 20, fontWeight: '700', color: c.cardBg },
  achieveLabelP: { fontSize: 10, fontWeight: '600', color: c.bgLight, marginTop: 2 },

  achieveCard: { width: '48%', backgroundColor: c.cardBg, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: c.orange50, alignItems: 'center', ...themeShadow() },
  achieveValue: { fontSize: 20, fontWeight: '700', color: c.textBrown },
  achieveLabel: { fontSize: 10, fontWeight: '600', color: c.textMuted, marginTop: 2 },

  // PARTNERS
  partnersTitle: { textAlign: 'center', fontSize: 12, fontWeight: '600', color: c.textMuted, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 16 },
  partnersScroll: { paddingHorizontal: 32, gap: 32, alignItems: 'center' },
  partnerItem: { flexDirection: 'row', alignItems: 'center', gap: 8, opacity: 0.6 },
  partnerText: { fontWeight: '700', color: c.textMuted, fontSize: 16 },

});




