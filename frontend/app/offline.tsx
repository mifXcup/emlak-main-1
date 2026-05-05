import React from 'react';
import { ActivityIndicator, ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import BrandLockup from '../components/Shared/BrandLockup';
import { createThemedStyles, useAppTheme } from './theme';
import { useNetworkStatus } from '../hooks/useNetworkStatus';

export default function OfflineScreen() {
  const theme = useAppTheme();
  const styles = useStyles();
  const router = useRouter();
  const { isOnline, isLoading } = useNetworkStatus();

  const handleRetry = () => {
    if (isOnline && !isLoading) {
      router.replace('/');
    }
  };

  // Redirect to home when coming back online
  React.useEffect(() => {
    if (isOnline && !isLoading) {
      router.replace('/');
    }
  }, [isOnline, isLoading]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />

      <ScrollView
        contentContainerStyle={styles.contentContainer}
        scrollEnabled={false}
      >
        <View style={styles.header}>
          <BrandLockup size="section" variant="logo" align="center" />
        </View>

        <View style={styles.centerContent}>
          <View style={styles.iconContainer}>
            <Ionicons name="wifi-outline" size={64} color={theme.colors.textSecondary} />
          </View>

          <Text style={styles.title}>İnternet Bağlantısı Yok</Text>

          <Text style={styles.description}>
            Uygulamayı kullanmak için lütfen internet bağlantısını kontrol ediniz.
          </Text>

          <TouchableOpacity
            style={[
              styles.retryButton,
              isLoading && { opacity: 0.6 },
            ]}
            onPress={handleRetry}
            disabled={isLoading}
            activeOpacity={0.8}
          >
            {isLoading ? (
              <ActivityIndicator size="small" color={theme.colors.white} />
            ) : (
              <Text style={styles.retryButtonText}>Tekrar Dene</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = () => {
  const theme = useAppTheme();

  return StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    contentContainer: {
      flex: 1,
      justifyContent: 'space-between',
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.lg,
    },
    header: {
      alignItems: 'center',
      marginBottom: theme.spacing.lg,
    },
    centerContent: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
    },
    iconContainer: {
      marginBottom: theme.spacing.xl,
      opacity: 0.6,
    },
    title: {
      fontSize: 24,
      fontWeight: '600',
      color: theme.colors.text,
      marginBottom: theme.spacing.md,
      textAlign: 'center',
    },
    description: {
      fontSize: 16,
      lineHeight: 24,
      color: theme.colors.textSecondary,
      textAlign: 'center',
      marginBottom: theme.spacing.xl,
      paddingHorizontal: theme.spacing.md,
    },
    retryButton: {
      backgroundColor: theme.colors.primary,
      paddingVertical: theme.spacing.md,
      paddingHorizontal: theme.spacing.lg,
      borderRadius: theme.radius.md,
      minWidth: 140,
      justifyContent: 'center',
      alignItems: 'center',
    },
    retryButtonText: {
      color: theme.colors.white,
      fontSize: 16,
      fontWeight: '600',
    },
  });
};
