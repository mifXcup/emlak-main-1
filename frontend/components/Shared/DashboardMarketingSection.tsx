import React from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  ImageBackground, Image,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { theme } from '../../app/theme';
import { tr } from '../../app/translations';

const c = theme.colors.stitch;

const shadow = (color = '#000', opacity = 0.05, radius = 4, elevation = 2) => ({
  shadowColor: color,
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: opacity,
  shadowRadius: radius,
  elevation,
});

export default function DashboardMarketingSection() {
  return (
    <>
      {/* SPONSORED PROJECTS */}
      <View style={s.section}>
        <View style={s.sectionHeader}>
          <Text style={s.sectionTitle}>{tr.agent.sponsoredProjects}</Text>
          <TouchableOpacity><Text style={s.seeAllText}>{tr.agent.seeAll}</Text></TouchableOpacity>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.hScroll}>
          <View style={s.projectCard}>
            <ImageBackground
              source={{ uri: 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=500' }}
              style={s.projectImg}
            />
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
          <View style={s.projectCard}>
            <ImageBackground
              source={{ uri: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=500' }}
              style={s.projectImg}
            />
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

      {/* REAL ESTATE NEWS */}
      <View style={s.sectionPx}>
        <Text style={[s.sectionTitle, { marginBottom: 12 }]}>{tr.agent.news}</Text>
        <View style={s.newsStack}>
          <View style={s.newsCard}>
            <Image
              source={{ uri: 'https://images.unsplash.com/photo-1590283603385-17ffb3a7f29f?w=200' }}
              style={s.newsImg}
            />
            <View style={s.newsContent}>
              <View>
                <Text style={s.newsTitle} numberOfLines={1}>{tr.content.news1Title}</Text>
                <Text style={s.newsSub} numberOfLines={2}>{tr.content.news1Sub}</Text>
              </View>
              <TouchableOpacity><Text style={s.newsLink}>{tr.agent.readMore}</Text></TouchableOpacity>
            </View>
          </View>
          <View style={s.newsCard}>
            <Image
              source={{ uri: 'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?w=200' }}
              style={s.newsImg}
            />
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

      {/* INVESTMENT INDEX */}
      <View style={s.section}>
        <View style={s.sectionHeader}>
          <Text style={s.sectionTitle}>{tr.agent.investmentIndex}</Text>
          <Text style={s.sectionSubLight}>{tr.agent.popularAreas}</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.hScroll}>
          <View style={s.statCard}>
            <ImageBackground
              source={{ uri: 'https://images.unsplash.com/photo-1524231757912-21f4fe3a7200?w=300' }}
              style={s.statImg}
            >
              <View style={s.statOverlay} />
              <View style={s.statContent}>
                <Text style={s.statLabel}>Nilüfer</Text>
                <Text style={s.statValue}>+18%</Text>
              </View>
            </ImageBackground>
          </View>
          <View style={s.statCard}>
            <ImageBackground
              source={{ uri: 'https://images.unsplash.com/photo-1518398046578-8cca57782e17?w=300' }}
              style={s.statImg}
            >
              <View style={s.statOverlay} />
              <View style={s.statContent}>
                <Text style={s.statLabel}>Osmangazi</Text>
                <Text style={s.statValue}>+14%</Text>
              </View>
            </ImageBackground>
          </View>
          <View style={s.statCard}>
            <ImageBackground
              source={{ uri: 'https://images.unsplash.com/photo-1542475515-d9cb7c40af64?w=300' }}
              style={s.statImg}
            >
              <View style={s.statOverlay} />
              <View style={s.statContent}>
                <Text style={s.statLabel}>Beşiktaş</Text>
                <Text style={s.statValue}>+22%</Text>
              </View>
            </ImageBackground>
          </View>
        </ScrollView>
      </View>

      {/* HOW-TO GUIDES */}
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

      {/* HAPPY CLIENTS */}
      <View style={s.section}>
        <Text style={[s.sectionTitle, { paddingHorizontal: 16, marginBottom: 12 }]}>{tr.content.happyClients}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.hScroll}>
          <View style={s.clientCard}>
            <View style={s.clientHeader}>
              <Image source={{ uri: 'https://i.pravatar.cc/150?img=47' }} style={s.clientAvatar} />
              <View>
                <Text style={s.clientName}>Ayşe Demir</Text>
                <View style={s.starsRow}>
                  {[1,2,3,4].map(i => <MaterialIcons key={i} name="star" size={12} color={c.orange400} />)}
                  <MaterialIcons name="star-half" size={12} color={c.orange400} />
                </View>
              </View>
            </View>
            <Text style={s.clientQuote}>&quot;{tr.content.client1Quote}&quot;</Text>
          </View>
          <View style={s.clientCard}>
            <View style={s.clientHeader}>
              <Image source={{ uri: 'https://i.pravatar.cc/150?img=11' }} style={s.clientAvatar} />
              <View>
                <Text style={s.clientName}>Mert Yılmaz</Text>
                <View style={s.starsRow}>
                  {[1,2,3,4,5].map(i => <MaterialIcons key={i} name="star" size={12} color={c.orange400} />)}
                </View>
              </View>
            </View>
            <Text style={s.clientQuote}>&quot;{tr.content.client2Quote}&quot;</Text>
          </View>
        </ScrollView>
      </View>

      {/* ACHIEVEMENTS */}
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

      {/* SERVICE PARTNERS */}
      <View style={{ paddingBottom: 32 }}>
        <Text style={s.partnersTitle}>{tr.agent.partners}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.partnersScroll}>
          <View style={s.partnerItem}>
            <MaterialIcons name="local-shipping" size={24} color={c.textMuted} />
            <Text style={s.partnerText}>MoveIt</Text>
          </View>
          <View style={s.partnerItem}>
            <MaterialIcons name="construction" size={24} color={c.textMuted} />
            <Text style={s.partnerText}>RenovateCo</Text>
          </View>
          <View style={s.partnerItem}>
            <MaterialIcons name="cleaning-services" size={24} color={c.textMuted} />
            <Text style={s.partnerText}>CleanPro</Text>
          </View>
          <View style={s.partnerItem}>
            <MaterialIcons name="security" size={24} color={c.textMuted} />
            <Text style={s.partnerText}>SafeHome</Text>
          </View>
        </ScrollView>
      </View>
    </>
  );
}

const s = StyleSheet.create({
  section: { marginBottom: 24 },
  sectionPx: { paddingHorizontal: 16, marginBottom: 24 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingHorizontal: 16, marginBottom: 12 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: c.textBrown },
  sectionSubLight: { fontSize: 12, color: c.textMuted },
  seeAllText: { color: c.primary, fontSize: 14, fontWeight: '600' },
  hScroll: { paddingHorizontal: 16, gap: 16 },

  // SPONSORED PROJECTS
  projectCard: { width: 280, backgroundColor: c.cardBg, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: c.orange50, ...shadow() },
  projectImg: { height: 160, width: '100%', backgroundColor: '#E0E0E0' },
  projectInfo: { padding: 16 },
  projectLoc: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 4 },
  projectLocText: { fontSize: 12, fontWeight: '700', color: c.primary, textTransform: 'uppercase' },
  projectTitle: { fontSize: 16, fontWeight: '700', color: c.textBrown, marginBottom: 4 },
  projectSub: { fontSize: 12, color: c.textMuted, marginBottom: 16 },
  projectBtn: { backgroundColor: c.primary, paddingVertical: 8, borderRadius: 8, alignItems: 'center', ...shadow(c.orange200, 0.4, 4, 3) },
  projectBtnText: { color: c.cardBg, fontSize: 14, fontWeight: '700' },

  // NEWS
  newsStack: { gap: 12 },
  newsCard: { flexDirection: 'row', backgroundColor: c.cardBg, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: c.orange50, gap: 12, ...shadow() },
  newsImg: { width: 96, height: 96, borderRadius: 8, backgroundColor: '#E0E0E0' },
  newsContent: { flex: 1, justifyContent: 'space-between', paddingVertical: 4 },
  newsTitle: { fontSize: 14, fontWeight: '700', color: c.textBrown },
  newsSub: { fontSize: 12, color: c.textMuted, marginTop: 4 },
  newsLink: { fontSize: 12, fontWeight: '700', color: c.primary },

  // INVESTMENT INDEX
  statCard: { width: 160, height: 96, borderRadius: 16, overflow: 'hidden' },
  statImg: { width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' },
  statOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.4)' },
  statContent: { zIndex: 10, alignItems: 'center' },
  statLabel: { color: c.cardBg, fontSize: 12, fontWeight: '500' },
  statValue: { color: c.cardBg, fontSize: 18, fontWeight: '700' },

  // GUIDES
  guidesGrid: { flexDirection: 'row', gap: 12 },
  guideCard: { flex: 1, backgroundColor: c.cardBg, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: c.orange50, alignItems: 'center', ...shadow() },
  guideIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: c.orange50, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  guideText: { fontSize: 14, fontWeight: '700', color: c.textBrown, textAlign: 'center', lineHeight: 18 },

  // HAPPY CLIENTS
  clientCard: { width: 260, backgroundColor: c.cardBg, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: c.orange50, ...shadow() },
  clientHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  clientAvatar: { width: 40, height: 40, borderRadius: 20 },
  clientName: { fontSize: 14, fontWeight: '700', color: c.textBrown },
  starsRow: { flexDirection: 'row', gap: 2, marginTop: 2 },
  clientQuote: { fontSize: 12, fontStyle: 'italic', color: c.textMuted },

  // ACHIEVEMENTS
  achieveGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  achieveCardPrimary: { width: '48%', backgroundColor: c.primary, padding: 16, borderRadius: 16, alignItems: 'center', ...shadow() },
  achieveValueP: { fontSize: 20, fontWeight: '700', color: c.cardBg },
  achieveLabelP: { fontSize: 10, fontWeight: '600', color: c.bgLight, marginTop: 2, textTransform: 'uppercase' },
  achieveCard: { width: '48%', backgroundColor: c.cardBg, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: c.orange50, alignItems: 'center', ...shadow() },
  achieveValue: { fontSize: 20, fontWeight: '700', color: c.textBrown },
  achieveLabel: { fontSize: 10, fontWeight: '600', color: c.textMuted, marginTop: 2, textTransform: 'uppercase' },

  // PARTNERS
  partnersTitle: { textAlign: 'center', fontSize: 12, fontWeight: '600', color: c.textMuted, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 16 },
  partnersScroll: { paddingHorizontal: 32, gap: 32, alignItems: 'center' },
  partnerItem: { flexDirection: 'row', alignItems: 'center', gap: 8, opacity: 0.6 },
  partnerText: { fontWeight: '700', color: c.textMuted, fontSize: 16 },
});
