import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../app/theme';

export interface DashboardStatCardProps {
    title: string;
    value: string | number;
    iconName: any;
    iconColor: string;
    dotColor?: string;
    backgroundColor?: string;
    textColor?: string;
    iconSize?: number;
}

export function DashboardStatCard({ title, value, iconName, iconColor, dotColor, backgroundColor = theme.colors.surface, textColor = theme.colors.textPrimary, iconSize = 20 }: DashboardStatCardProps) {
    return (
        <View style={[styles.statCard, { backgroundColor }]}>
            <View style={styles.statHeader}>
                {dotColor && <View style={[styles.statDot, { backgroundColor: dotColor }]} />}
                <Ionicons name={iconName} size={iconSize} color={iconColor} />
            </View>
            <Text style={[styles.statValue, { color: textColor }]}>{value}</Text>
            <Text style={[styles.statLabel, { color: textColor === theme.colors.textInverse ? 'rgba(255,252,248,0.7)' : theme.colors.textSecondary }]}>{title}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    statCard: {
        flex: 1,
        borderRadius: theme.borderRadius.lg,
        padding: 16,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: theme.colors.border,
        minWidth: '45%',
        ...theme.shadows.sm,
    },
    statHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
    statDot: { width: 8, height: 8, borderRadius: 4 },
    statValue: { fontSize: 28, fontWeight: '700' },
    statLabel: { fontSize: 13, marginTop: 2 },
});
