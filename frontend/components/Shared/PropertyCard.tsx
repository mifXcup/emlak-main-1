import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme, badgeStyles } from '../../app/theme';

export interface PropertyCardProps {
    item: any;
    onPress: () => void;
}

const getStatusBadge = (status: string) => {
    switch (status) {
        case 'occupied': return { label: 'Dolu', style: badgeStyles.completed };
        case 'vacant': return { label: 'Boş', style: badgeStyles.pending };
        case 'maintenance': return { label: 'Bakımda', style: badgeStyles.critical };
        default: return { label: status, style: badgeStyles.pending };
    }
};

const getPropertyTypeLabel = (type: string) => {
    switch (type) {
        case 'apartment': return 'Daire';
        case 'house': return 'Müstakil';
        case 'commercial': return 'Ticari';
        case 'studio': return 'Stüdyo';
        default: return type;
    }
};

export function PropertyCard({ item, onPress }: PropertyCardProps) {
    const statusBadge = getStatusBadge(item.status);

    return (
        <TouchableOpacity style={styles.propertyCard} onPress={onPress} activeOpacity={0.7}>
            <View style={styles.cardHeader}>
                <View style={styles.propertyIcon}>
                    <Ionicons name="business" size={22} color={theme.colors.primary} />
                </View>
                <View style={[styles.statusBadge, {
                    backgroundColor: statusBadge.style.background,
                    borderColor: statusBadge.style.border
                }]}>
                    <Text style={[styles.statusText, { color: statusBadge.style.text }]}>
                        {statusBadge.label}
                    </Text>
                </View>
            </View>

            <Text style={styles.propertyAddress}>{item.address}</Text>
            <Text style={styles.propertyLocation}>{item.city}, {item.district}</Text>

            <View style={styles.propertyDetails}>
                <View style={styles.detailItem}>
                    <Ionicons name="home-outline" size={16} color={theme.colors.textMuted} />
                    <Text style={styles.detailText}>{getPropertyTypeLabel(item.property_type)}</Text>
                </View>
                <View style={styles.detailItem}>
                    <Ionicons name="cash-outline" size={16} color={theme.colors.textMuted} />
                    <Text style={styles.detailText}>₺{item.monthly_rent?.toLocaleString('tr-TR')}</Text>
                </View>
            </View>

            <View style={styles.propertyFooter}>
                <View style={styles.footerItem}>
                    <Text style={styles.footerLabel}>Ev Sahibi:</Text>
                    <Text style={styles.footerValue}>{item.landlord_name || 'Yok'}</Text>
                </View>
            </View>

            {item.tenant_name && (
                <View style={styles.tenantInfo}>
                    <View style={[styles.tenantDot, { backgroundColor: theme.colors.success }]} />
                    <Ionicons name="person" size={14} color={theme.colors.success} />
                    <Text style={styles.tenantText}>{item.tenant_name}</Text>
                </View>
            )}
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    propertyCard: {
        backgroundColor: theme.colors.surface,
        borderRadius: theme.borderRadius.lg,
        padding: 16,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: theme.colors.border,
        ...theme.shadows.sm,
    },
    cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    propertyIcon: { width: 44, height: 44, borderRadius: theme.borderRadius.md, backgroundColor: theme.colors.primaryLight, justifyContent: 'center', alignItems: 'center' },
    statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, borderWidth: 1 },
    statusText: { fontSize: 12, fontWeight: '600' },
    propertyAddress: { fontSize: 16, fontWeight: '600', color: theme.colors.textPrimary, marginBottom: 4 },
    propertyLocation: { fontSize: 14, color: theme.colors.textSecondary, marginBottom: 12 },
    propertyDetails: { flexDirection: 'row', gap: 16, marginBottom: 12 },
    detailItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    detailText: { fontSize: 13, color: theme.colors.textSecondary },
    propertyFooter: { paddingTop: 12, borderTopWidth: 1, borderTopColor: theme.colors.border },
    footerItem: { flexDirection: 'row', alignItems: 'center' },
    footerLabel: { fontSize: 13, color: theme.colors.textMuted, marginRight: 6 },
    footerValue: { fontSize: 13, color: theme.colors.textPrimary, fontWeight: '500' },
    tenantInfo: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, backgroundColor: theme.colors.successLight, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6, alignSelf: 'flex-start' },
    tenantDot: { width: 6, height: 6, borderRadius: 3 },
    tenantText: { fontSize: 12, color: theme.colors.successText, fontWeight: '600' },
});
