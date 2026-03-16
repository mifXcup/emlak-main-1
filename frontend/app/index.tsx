import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  StatusBar,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { theme } from './theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const ADVANTAGES: { icon: IconName; title: string; desc: string }[] = [
  { icon: 'analytics-outline',        title: 'Kolay Takip',       desc: 'Tüm mülklerinizi tek yerden yönetin' },
  { icon: 'shield-checkmark-outline', title: 'Güvenli Ödeme',     desc: 'Kira makbuzlarınız güvende' },
  { icon: 'notifications-outline',    title: 'Anlık Bildirim',    desc: 'Önemli tarihleri asla kaçırmayın' },
];

const TESTIMONIALS: { name: string; role: string; text: string }[] = [
  { name: 'Ahmet Y.', role: 'Ev Sahibi', text: 'Mülklerimi takip etmek çok kolaylaştı.' },
  { name: 'Selin K.', role: 'Kiracı',    text: 'Arıza bildirimim anında iletildi.' },
];

const SERVICES: { icon: IconName; label: string }[] = [
  { icon: 'business-outline',  label: 'Mülk Yönetimi' },
  { icon: 'receipt-outline',   label: 'Kira Takibi' },
  { icon: 'construct-outline', label: 'Bakım & Arıza' },
  { icon: 'document-outline',  label: 'Sözleşme & Belgeler' },
];

export default function LandingScreen() {
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkExistingAuth();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const checkExistingAuth = async () => {
    try {
      const userStr = await AsyncStorage.getItem('user_data');
      if (userStr) {
        const user = JSON.parse(userStr);
        navigateBasedOnRole(user.role);
        return;
      }
    } catch (error) {
      console.error('Auth check error:', error);
    } finally {
      setTimeout(() => setLoading(false), 800);
    }
  };

  const navigateBasedOnRole = (role: string) => {
    switch (role) {
      case 'admin':
      case 'manager':
      case 'staff':
      case 'agent':
        router.replace('/agent/dashboard');
        break;
      case 'landlord':
        router.replace('/landlord/dashboard');
        break;
      case 'tenant':
        router.replace('/tenant/dashboard');
        break;
      default:
        break;
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <Animated.View entering={FadeInDown.duration(800)} style={styles.loadingLogoCircle}>
          <Ionicons name="home" size={48} color={theme.colors.textInverse} />
        </Animated.View>
        <ActivityIndicator size="large" color={theme.colors.primary} style={{ marginTop: theme.spacing.xl }} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* HERO */}
        <Animated.View entering={FadeInDown.delay(100).duration(700)} style={styles.heroSection}>
          <View style={styles.logoCircle}>
            <Ionicons name="home" size={48} color={theme.colors.textInverse} />
          </View>
          <Text style={styles.appName}>Estatesy</Text>
          <Text style={styles.tagline}>Mülk yönetimi artık çok daha kolay</Text>
        </Animated.View>

        {/* AVANTAJLAR */}
        <Animated.View entering={FadeInUp.delay(200).duration(700)} style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>Neden Estatesy?</Text>
          <View style={styles.cardsRow}>
            {ADVANTAGES.map((item) => (
              <View key={item.title} style={styles.advantageCard}>
                <View style={styles.advantageIconWrap}>
                  <Ionicons name={item.icon} size={26} color={theme.colors.primary} />
                </View>
                <Text style={styles.advantageTitle}>{item.title}</Text>
                <Text style={styles.advantageDesc}>{item.desc}</Text>
              </View>
            ))}
          </View>
        </Animated.View>

        {/* MUTLU MÜŞTERİLER */}
        <Animated.View entering={FadeInUp.delay(300).duration(700)} style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>Kullanıcılarımız Ne Diyor?</Text>
          {TESTIMONIALS.map((item) => (
            <View key={item.name} style={styles.testimonialCard}>
              <View style={styles.testimonialHeader}>
                <View style={styles.testimonialAvatar}>
                  <Text style={styles.testimonialInitial}>{item.name.charAt(0)}</Text>
                </View>
                <View>
                  <Text style={styles.testimonialName}>{item.name}</Text>
                  <Text style={styles.testimonialRole}>{item.role}</Text>
                </View>
              </View>
              <Text style={styles.testimonialText}>{item.text}</Text>
            </View>
          ))}
        </Animated.View>

        {/* HİZMETLER */}
        <Animated.View entering={FadeInUp.delay(400).duration(700)} style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>Hizmetlerimiz</Text>
          <View style={styles.servicesGrid}>
            {SERVICES.map((item) => (
              <View key={item.label} style={styles.serviceItem}>
                <View style={styles.serviceIconWrap}>
                  <Ionicons name={item.icon} size={24} color={theme.colors.primary} />
                </View>
                <Text style={styles.serviceLabel}>{item.label}</Text>
              </View>
            ))}
          </View>
        </Animated.View>

        {/* GİRİŞ YAP BUTONU */}
        <Animated.View entering={FadeInUp.delay(500).duration(700)} style={styles.ctaContainer}>
          <TouchableOpacity
            style={styles.ctaButton}
            onPress={() => router.push('/login')}
            activeOpacity={0.85}
            accessibilityLabel="Giriş Yap"
            accessibilityRole="button"
          >
            <Text style={styles.ctaText}>Giriş Yap</Text>
            <Ionicons name="arrow-forward" size={20} color={theme.colors.textInverse} />
          </TouchableOpacity>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scrollContent: {
    paddingBottom: theme.spacing.xxxl,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.colors.background,
  },
  loadingLogoCircle: {
    width: 96,
    height: 96,
    borderRadius: theme.borderRadius.round,
    backgroundColor: theme.colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // HERO
  heroSection: {
    alignItems: 'center',
    paddingTop: theme.spacing.xxxl,
    paddingBottom: theme.spacing.xxl,
    paddingHorizontal: theme.spacing.xl,
  },
  logoCircle: {
    width: 96,
    height: 96,
    borderRadius: theme.borderRadius.round,
    backgroundColor: theme.colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: theme.spacing.lg,
    ...theme.shadows.lg,
  },
  appName: {
    fontSize: theme.fontSize.xxxl,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
    letterSpacing: 1,
    marginBottom: theme.spacing.sm,
  },
  tagline: {
    fontSize: theme.fontSize.base,
    color: theme.colors.textSecondary,
    fontWeight: theme.fontWeight.medium,
    textAlign: 'center',
  },

  // SECTIONS
  sectionContainer: {
    paddingHorizontal: theme.spacing.xl,
    marginBottom: theme.spacing.xxl,
  },
  sectionTitle: {
    fontSize: theme.fontSize.xl,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing.lg,
  },

  // ADVANTAGES
  cardsRow: {
    flexDirection: 'row',
    gap: theme.spacing.md,
  },
  advantageCard: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadows.sm,
  },
  advantageIconWrap: {
    width: 48,
    height: 48,
    borderRadius: theme.borderRadius.round,
    backgroundColor: theme.colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  advantageTitle: {
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing.xs,
    textAlign: 'center',
  },
  advantageDesc: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    textAlign: 'center',
    lineHeight: 16,
  },

  // TESTIMONIALS
  testimonialCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadows.sm,
  },
  testimonialHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
    gap: theme.spacing.md,
  },
  testimonialAvatar: {
    width: 40,
    height: 40,
    borderRadius: theme.borderRadius.round,
    backgroundColor: theme.colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  testimonialInitial: {
    fontSize: theme.fontSize.base,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.primary,
  },
  testimonialName: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.textPrimary,
  },
  testimonialRole: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textMuted,
  },
  testimonialText: {
    fontSize: theme.fontSize.md,
    color: theme.colors.textSecondary,
    lineHeight: 22,
  },

  // SERVICES
  servicesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.md,
  },
  serviceItem: {
    width: '47%',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadows.sm,
  },
  serviceIconWrap: {
    width: 40,
    height: 40,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  serviceLabel: {
    flex: 1,
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.textPrimary,
  },

  // CTA
  ctaContainer: {
    paddingHorizontal: theme.spacing.xl,
    marginTop: theme.spacing.sm,
  },
  ctaButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.xl,
    paddingVertical: theme.spacing.lg,
    paddingHorizontal: theme.spacing.xxl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    ...theme.shadows.md,
  },
  ctaText: {
    fontSize: theme.fontSize.base,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textInverse,
    letterSpacing: 0.5,
  },
});
