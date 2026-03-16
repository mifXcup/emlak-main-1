import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  StatusBar,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { tr } from '../translations';
import { theme } from '../theme';
import { supabase } from '../../services/supabase';

interface DashboardStats {
  total_receipts: number;
  approved_receipts: number;
  pending_receipts: number;
  maintenance_requests: number;
  monthly_rent: number;
}

export default function TenantPropertyScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [property, setProperty] = useState<any>(null);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  const loadData = async () => {
    try {
      const userStr = await AsyncStorage.getItem('user_data');
      if (!userStr) {
        router.replace('/');
        return;
      }

      const user = JSON.parse(userStr);

      const { data: prop, error: propError } = await supabase
        .from('properties')
        .select('*')
        .eq('tenant_id', user.id)
        .limit(1)
        .single();

      if (propError || !prop) {
        setProperty(null);
        setStats({
          total_receipts: 0,
          approved_receipts: 0,
          pending_receipts: 0,
          maintenance_requests: 0,
          monthly_rent: 0,
        });
        return;
      }

      setProperty(prop);
      const propertyId = prop.id;

      const [
        approvedReceiptsRes,
        pendingReceiptsRes,
        maintenanceRes,
      ] = await Promise.all([
        supabase.from('receipts').select('*', { count: 'exact', head: true }).eq('property_id', propertyId).eq('status', 'approved'),
        supabase.from('receipts').select('*', { count: 'exact', head: true }).eq('property_id', propertyId).eq('status', 'pending'),
        supabase.from('maintenance_requests').select('*', { count: 'exact', head: true }).eq('property_id', propertyId),
      ]);

      if (approvedReceiptsRes.error || pendingReceiptsRes.error || maintenanceRes.error) {
        throw new Error(tr.errors.loadFailed);
      }

      setStats({
        total_receipts: 0,
        approved_receipts: approvedReceiptsRes.count || 0,
        pending_receipts: pendingReceiptsRes.count || 0,
        maintenance_requests: maintenanceRes.count || 0,
        monthly_rent: Number(prop.monthly_rent || 0),
      });
    } catch (error) {
      console.error('Property load error:', error);
      Alert.alert(tr.common.error, tr.errors.loadFailed);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />

      <View style={styles.header}>
        <Text style={styles.headerTitle}>Ev Detayları</Text>
      </View>

      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={theme.colors.primary}
          />
        }
      >
        {!property ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="business-outline" size={64} color={theme.colors.textMuted} />
            <Text style={styles.emptyText}>Henüz bir eve tanımlanmamışsınız.</Text>
          </View>
        ) : (
          <>
            {/* Property Card */}
            <View style={styles.propertyCard}>
              <View style={styles.propertyCardHeader}>
                <View style={styles.propertyIconBg}>
                  <Ionicons name="home" size={24} color={theme.colors.primary} />
                </View>
                <Text style={styles.propertyCardLabel}>Evim</Text>
              </View>

              <Text style={styles.propertyAddress}>{property.address}</Text>
              <Text style={styles.propertyCity}>{property.city}, {property.district}</Text>

              <View style={styles.divider} />

              <View style={styles.rentRow}>
                <View>
                  <Text style={styles.rentLabel}>Aylık Kira</Text>
                  <Text style={styles.rentAmount}>₺{stats?.monthly_rent || 0}</Text>
                </View>
                {property.dues_amount ? (
                  <View>
                    <Text style={styles.rentLabel}>Aidat</Text>
                    <Text style={styles.duesAmount}>₺{property.dues_amount}</Text>
                  </View>
                ) : null}
              </View>

              {(property.contract_start || property.contract_end) && (
                <View style={styles.contractDates}>
                  {property.contract_start && (
                    <View style={styles.dateRow}>
                      <Ionicons name="calendar-outline" size={14} color={theme.colors.textMuted} />
                      <Text style={styles.dateText}>
                        Başlangıç: {new Date(property.contract_start).toLocaleDateString('tr-TR')}
                      </Text>
                    </View>
                  )}
                  {property.contract_end && (
                    <View style={styles.dateRow}>
                      <Ionicons name="calendar-outline" size={14} color={theme.colors.textMuted} />
                      <Text style={styles.dateText}>
                        Bitiş: {new Date(property.contract_end).toLocaleDateString('tr-TR')}
                      </Text>
                    </View>
                  )}
                </View>
              )}
            </View>

            {/* Stats Row */}
            <View style={styles.statsRow}>
              {[
                { label: tr.receipts.approved, value: stats?.approved_receipts || 0, color: theme.colors.success, bg: theme.colors.successLight },
                { label: tr.receipts.pending,  value: stats?.pending_receipts || 0,  color: theme.colors.warning, bg: theme.colors.warningLight },
                { label: tr.menu.maintenance,  value: stats?.maintenance_requests || 0, color: theme.colors.info, bg: theme.colors.infoLight },
              ].map(s => (
                <View key={s.label} style={[styles.miniStat, { backgroundColor: s.bg }]}>
                  <Text style={[styles.miniStatValue, { color: s.color }]}>{s.value}</Text>
                  <Text style={styles.miniStatLabel}>{s.label}</Text>
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  headerTitle: {
    fontSize: theme.fontSize.xl,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
  },
  scrollView: {
    flex: 1,
  },
  emptyContainer: {
    padding: theme.spacing.xxxl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    marginTop: theme.spacing.md,
    fontSize: theme.fontSize.md,
    color: theme.colors.textMuted,
    textAlign: 'center',
  },
  propertyCard: {
    margin: theme.spacing.xl,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing.xxl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadows.lg,
  },
  propertyCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
    gap: theme.spacing.md,
  },
  propertyIconBg: {
    width: 44,
    height: 44,
    borderRadius: theme.borderRadius.round,
    backgroundColor: theme.colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  propertyCardLabel: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.textSecondary,
  },
  propertyAddress: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing.xs,
  },
  propertyCity: {
    fontSize: theme.fontSize.md,
    color: theme.colors.textMuted,
    marginBottom: theme.spacing.lg,
  },
  divider: {
    height: 1,
    backgroundColor: theme.colors.border,
    marginBottom: theme.spacing.lg,
  },
  rentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: theme.spacing.md,
  },
  rentLabel: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textMuted,
    marginBottom: theme.spacing.xs,
  },
  rentAmount: {
    fontSize: theme.fontSize.xxl,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.primary,
  },
  duesAmount: {
    fontSize: theme.fontSize.xl,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.textSecondary,
    textAlign: 'right',
  },
  contractDates: {
    marginTop: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  dateText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textMuted,
  },
  statsRow: {
    flexDirection: 'row',
    paddingHorizontal: theme.spacing.xl,
    gap: theme.spacing.md,
    marginBottom: theme.spacing.xl,
  },
  miniStat: {
    flex: 1,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.md,
    alignItems: 'center',
  },
  miniStatValue: {
    fontSize: theme.fontSize.xl,
    fontWeight: theme.fontWeight.bold,
    marginBottom: theme.spacing.xs,
  },
  miniStatLabel: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSecondary,
    textAlign: 'center',
  },
});
