import React, { useState, useCallback, useMemo } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, FlatList,
  ActivityIndicator, StatusBar, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { theme } from '../theme';
import { tr } from '../translations';
import { supabase } from '../../services/supabase';

// ─── Types ───────────────────────────────────────────────────────
type EventType = 'rent' | 'dues' | 'maintenance' | 'reminder';
type EventStatus = 'pending' | 'paid' | 'overdue';
type UserRole = 'agent' | 'landlord' | 'tenant';

interface CalendarEvent {
  id: string;
  property_id: string;
  tenant_id: string | null;
  event_type: EventType;
  event_date: string;
  amount: number;
  description: string;
  status: EventStatus;
  property_address?: string;
  tenant_name?: string;
}

// ─── Helpers ─────────────────────────────────────────────────────
const MONTH_NAMES_TR = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
];
const DAY_NAMES_TR = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

const isSameDay = (a: string, b: string) => a === b;
const toDateStr = (d: Date) => d.toISOString().split('T')[0];

const getEventColor = (type: EventType) => {
  switch (type) {
    case 'rent': return { bg: theme.calendar.rentDayLight, fg: theme.calendar.rentDay };
    case 'dues': return { bg: theme.calendar.duesDayLight, fg: theme.calendar.duesDay };
    case 'maintenance': return { bg: theme.calendar.maintenanceDayLight, fg: theme.calendar.maintenanceDay };
    case 'reminder': return { bg: theme.calendar.reminderDayLight, fg: theme.calendar.reminderDay };
  }
};

const getEventIcon = (type: EventType): keyof typeof Ionicons.glyphMap => {
  switch (type) {
    case 'rent': return 'cash-outline';
    case 'dues': return 'receipt-outline';
    case 'maintenance': return 'construct-outline';
    case 'reminder': return 'notifications-outline';
  }
};

const getEventLabel = (type: EventType) => {
  switch (type) {
    case 'rent': return tr.calendar.rent;
    case 'dues': return tr.calendar.dues;
    case 'maintenance': return tr.calendar.maintenance;
    case 'reminder': return tr.calendar.reminder;
  }
};

const getStatusBadge = (status: EventStatus) => {
  switch (status) {
    case 'paid': return { label: tr.calendar.paid, color: theme.colors.success };
    case 'overdue': return { label: tr.calendar.overdue, color: theme.colors.error };
    default: return { label: tr.calendar.pending, color: theme.colors.warning };
  }
};

// ─── Calendar Grid Generator ─────────────────────────────────────
function generateCalendarDays(year: number, month: number) {
  const firstDay = new Date(year, month, 1);
  let startDow = firstDay.getDay() - 1; // Monday = 0
  if (startDow < 0) startDow = 6;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const days: (number | null)[] = [];
  for (let i = 0; i < startDow; i++) days.push(null);
  for (let d = 1; d <= daysInMonth; d++) days.push(d);
  while (days.length % 7 !== 0) days.push(null);
  return days;
}

// ═══════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════
export default function CalendarScreen() {
  const today = new Date();
  const todayStr = toDateStr(today);
  const [currentMonth, setCurrentMonth] = useState(today.getMonth());
  const [currentYear, setCurrentYear] = useState(today.getFullYear());
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [userRole, setUserRole] = useState<UserRole>('agent');
  const [userId, setUserId] = useState<string>('');

  useFocusEffect(
    useCallback(() => {
      loadUserAndEvents();
    }, [currentMonth, currentYear])
  );

  const loadUserAndEvents = async () => {
    try {
      const userStr = await AsyncStorage.getItem('user_data');
      if (!userStr) { router.replace('/'); return; }
      const user = JSON.parse(userStr);
      setUserRole(user.role);
      setUserId(user.id);
      await fetchEvents(user.role, user.id);
    } catch (error) {
      console.error('Calendar load error:', error);
    }
  };

  const fetchEvents = async (role: UserRole, uid: string) => {
    try {
      const startDate = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-01`;
      const endDate = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${new Date(currentYear, currentMonth + 1, 0).getDate()}`;

      let query = supabase
        .from('calendar_events')
        .select('*, properties(address), users!calendar_events_tenant_id_fkey(full_name)')
        .gte('event_date', startDate)
        .lte('event_date', endDate)
        .order('event_date', { ascending: true });

      if (role === 'tenant') {
        query = query.eq('tenant_id', uid);
      } else if (role === 'landlord') {
        // Landlord owns properties — filter via property ownership
        const { data: ownedProps } = await supabase
          .from('properties')
          .select('id')
          .eq('landlord_id', uid);
        const propIds = (ownedProps || []).map(p => p.id);
        if (propIds.length > 0) {
          query = query.in('property_id', propIds);
        } else {
          setEvents([]);
          setLoading(false);
          setRefreshing(false);
          return;
        }
      }

      const { data, error } = await query;
      if (!error && data) {
        const mapped: CalendarEvent[] = data.map((e: any) => ({
          ...e,
          property_address: e.properties?.address || '',
          tenant_name: e.users?.full_name || '',
        }));
        setEvents(mapped);
      }
    } catch (error) {
      console.error('Fetch events error:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadUserAndEvents();
  };

  // ─── Derived Data ──────────────────────────────────────────────
  const calendarDays = useMemo(
    () => generateCalendarDays(currentYear, currentMonth),
    [currentYear, currentMonth]
  );

  const eventsByDate = useMemo(() => {
    const map: Record<string, CalendarEvent[]> = {};
    events.forEach(e => {
      if (!map[e.event_date]) map[e.event_date] = [];
      map[e.event_date].push(e);
    });
    return map;
  }, [events]);

  const selectedEvents = useMemo(
    () => eventsByDate[selectedDate] || [],
    [eventsByDate, selectedDate]
  );

  // ─── Navigation ────────────────────────────────────────────────
  const goToPrevMonth = () => {
    if (currentMonth === 0) { setCurrentMonth(11); setCurrentYear(y => y - 1); }
    else setCurrentMonth(m => m - 1);
  };
  const goToNextMonth = () => {
    if (currentMonth === 11) { setCurrentMonth(0); setCurrentYear(y => y + 1); }
    else setCurrentMonth(m => m + 1);
  };
  const goToToday = () => {
    setCurrentMonth(today.getMonth());
    setCurrentYear(today.getFullYear());
    setSelectedDate(todayStr);
  };

  // ─── Mark as Paid ──────────────────────────────────────────────
  const handleMarkPaid = async (eventId: string) => {
    await supabase.from('calendar_events').update({ status: 'paid' }).eq('id', eventId);
    loadUserAndEvents();
  };

  // ─── Role-specific summary ────────────────────────────────────
  const renderRoleSummary = () => {
    const pendingRent = events.filter(e => e.event_type === 'rent' && e.status === 'pending');
    const totalDue = pendingRent.reduce((sum, e) => sum + (e.amount || 0), 0);

    if (userRole === 'agent') {
      return (
        <View style={styles.summaryCard}>
          <MaterialIcons name="analytics" size={22} color={theme.colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={styles.summaryTitle}>{tr.calendar.allProperties}</Text>
            <Text style={styles.summaryValue}>
              {pendingRent.length} {tr.calendar.pending.toLowerCase()} | ₺{totalDue.toLocaleString('tr-TR')}
            </Text>
          </View>
        </View>
      );
    }

    if (userRole === 'landlord') {
      return (
        <View style={styles.summaryCard}>
          <MaterialIcons name="account-balance-wallet" size={22} color={theme.colors.success} />
          <View style={{ flex: 1 }}>
            <Text style={styles.summaryTitle}>{tr.calendar.collection}</Text>
            <Text style={styles.summaryValue}>
              {tr.calendar.totalDue}: ₺{totalDue.toLocaleString('tr-TR')}
            </Text>
          </View>
        </View>
      );
    }

    // Tenant: countdown
    const nextRent = pendingRent.find(e => e.event_date >= todayStr);
    if (nextRent) {
      const diff = Math.ceil(
        (new Date(nextRent.event_date).getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
      );
      const isOverdue = diff < 0;
      return (
        <View style={[styles.summaryCard, isOverdue && { borderColor: theme.colors.error }]}>
          <MaterialIcons
            name={isOverdue ? 'warning' : 'timer'}
            size={22}
            color={isOverdue ? theme.colors.error : theme.colors.primary}
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.summaryTitle}>{tr.calendar.countdown}</Text>
            <Text style={[styles.summaryValue, isOverdue && { color: theme.colors.error }]}>
              {isOverdue
                ? `${Math.abs(diff)} ${tr.calendar.daysOverdue}`
                : `${diff} ${tr.calendar.daysLeft}`}
              {' '}— ₺{nextRent.amount?.toLocaleString('tr-TR')}
            </Text>
          </View>
        </View>
      );
    }
    return null;
  };

  // ─── Render Event Item ─────────────────────────────────────────
  const renderEventItem = ({ item, index }: { item: CalendarEvent; index: number }) => {
    const color = getEventColor(item.event_type);
    const statusBadge = getStatusBadge(item.status as EventStatus);
    const canMarkPaid = (userRole === 'agent' || userRole === 'landlord') && item.status === 'pending';

    return (
      <Animated.View entering={FadeInDown.delay(index * 80).duration(300)} style={[styles.eventCard, { borderLeftColor: color.fg }]}>
        <View style={styles.eventHeader}>
          <View style={[styles.eventIconWrap, { backgroundColor: color.bg }]}>
            <Ionicons name={getEventIcon(item.event_type)} size={20} color={color.fg} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.eventTitle}>{getEventLabel(item.event_type)}</Text>
            {item.property_address ? (
              <Text style={styles.eventSubtitle} numberOfLines={1}>{item.property_address}</Text>
            ) : null}
            {item.tenant_name ? (
              <Text style={styles.eventTenant}>{item.tenant_name}</Text>
            ) : null}
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            {item.amount > 0 && (
              <Text style={styles.eventAmount}>₺{item.amount.toLocaleString('tr-TR')}</Text>
            )}
            <View style={[styles.statusPill, { backgroundColor: statusBadge.color + '18' }]}>
              <Text style={[styles.statusPillText, { color: statusBadge.color }]}>{statusBadge.label}</Text>
            </View>
          </View>
        </View>
        {canMarkPaid && (
          <TouchableOpacity style={styles.markPaidBtn} onPress={() => handleMarkPaid(item.id)} activeOpacity={0.7}>
            <Ionicons name="checkmark-circle-outline" size={18} color={theme.colors.success} />
            <Text style={styles.markPaidText}>{tr.calendar.markPaid}</Text>
          </TouchableOpacity>
        )}
      </Animated.View>
    );
  };

  // ═══════════════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════════════
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerBtn}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{tr.calendar.title}</Text>
        <TouchableOpacity onPress={goToToday} style={styles.headerBtn}>
          <Text style={styles.todayBtn}>{tr.calendar.today}</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={selectedEvents}
        keyExtractor={(item) => item.id}
        renderItem={renderEventItem}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[theme.colors.primary]} />}
        ListHeaderComponent={
          <>
            {/* Month Navigator */}
            <View style={styles.monthNav}>
              <TouchableOpacity onPress={goToPrevMonth} hitSlop={12}>
                <Ionicons name="chevron-back" size={26} color={theme.colors.textPrimary} />
              </TouchableOpacity>
              <Text style={styles.monthTitle}>
                {MONTH_NAMES_TR[currentMonth]} {currentYear}
              </Text>
              <TouchableOpacity onPress={goToNextMonth} hitSlop={12}>
                <Ionicons name="chevron-forward" size={26} color={theme.colors.textPrimary} />
              </TouchableOpacity>
            </View>

            {/* Day Names */}
            <View style={styles.dayNamesRow}>
              {DAY_NAMES_TR.map(d => (
                <Text key={d} style={styles.dayName}>{d}</Text>
              ))}
            </View>

            {/* Calendar Grid */}
            <View style={styles.calendarGrid}>
              {calendarDays.map((day, i) => {
                if (day === null) return <View key={`e-${i}`} style={styles.dayCell} />;
                const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const isToday = dateStr === todayStr;
                const isSelected = dateStr === selectedDate;
                const dayEvents = eventsByDate[dateStr];
                const hasEvents = !!dayEvents && dayEvents.length > 0;

                return (
                  <TouchableOpacity
                    key={`d-${i}`}
                    style={[
                      styles.dayCell,
                      isToday && styles.todayCell,
                      isSelected && styles.selectedCell,
                    ]}
                    onPress={() => setSelectedDate(dateStr)}
                    activeOpacity={0.6}
                  >
                    <Text style={[
                      styles.dayText,
                      isToday && styles.todayText,
                      isSelected && styles.selectedText,
                    ]}>
                      {day}
                    </Text>
                    {hasEvents && (
                      <View style={styles.dotRow}>
                        {dayEvents.slice(0, 3).map((ev, idx) => (
                          <View key={idx} style={[styles.eventDot, { backgroundColor: getEventColor(ev.event_type).fg }]} />
                        ))}
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Role-specific Summary */}
            {renderRoleSummary()}

            {/* Selected Date Label */}
            <View style={styles.eventsHeader}>
              <Text style={styles.eventsTitle}>
                {selectedDate === todayStr ? tr.calendar.today : selectedDate.split('-').reverse().join('.')}
              </Text>
              <Text style={styles.eventsCount}>
                {selectedEvents.length} etkinlik
              </Text>
            </View>
          </>
        }
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator color={theme.colors.primary} style={{ marginTop: 32 }} />
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="calendar-outline" size={48} color={theme.colors.textMuted} />
              <Text style={styles.emptyText}>{tr.calendar.noEvents}</Text>
            </View>
          )
        }
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }}
      />
    </SafeAreaView>
  );
}

// ═══════════════════════════════════════════════════════════════
// STYLES
// ═══════════════════════════════════════════════════════════════
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
  },
  headerBtn: { padding: 6, borderRadius: 8 },
  headerTitle: { fontSize: 18, fontWeight: '700', color: theme.colors.textPrimary },
  todayBtn: { fontSize: 14, fontWeight: '600', color: theme.colors.primary },

  // Month nav
  monthNav: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 12, paddingHorizontal: 8,
  },
  monthTitle: { fontSize: 20, fontWeight: '700', color: theme.colors.textPrimary },

  // Day names
  dayNamesRow: { flexDirection: 'row', marginBottom: 4 },
  dayName: {
    flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '600',
    color: theme.colors.textMuted, paddingVertical: 6,
  },

  // Calendar grid
  calendarGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: {
    width: '14.285%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center',
    paddingVertical: 2,
  },
  todayCell: {
    backgroundColor: theme.calendar.todayBg,
    borderRadius: theme.borderRadius.md,
  },
  selectedCell: {
    backgroundColor: theme.calendar.selectedDayBg,
    borderRadius: theme.borderRadius.md,
  },
  dayText: { fontSize: 15, fontWeight: '500', color: theme.colors.textPrimary },
  todayText: { fontWeight: '700', color: theme.colors.primary },
  selectedText: { color: theme.calendar.selectedDayText, fontWeight: '700' },
  dotRow: { flexDirection: 'row', gap: 2, marginTop: 2 },
  eventDot: { width: 5, height: 5, borderRadius: 2.5 },

  // Summary card
  summaryCard: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    backgroundColor: theme.colors.surface, borderRadius: theme.borderRadius.lg,
    padding: 16, marginTop: 12, borderWidth: 1, borderColor: theme.colors.border,
    ...theme.shadows.sm,
  },
  summaryTitle: { fontSize: 13, fontWeight: '600', color: theme.colors.textSecondary },
  summaryValue: { fontSize: 15, fontWeight: '700', color: theme.colors.textPrimary, marginTop: 2 },

  // Events section
  eventsHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginTop: 20, marginBottom: 12,
  },
  eventsTitle: { fontSize: 16, fontWeight: '700', color: theme.colors.textPrimary },
  eventsCount: { fontSize: 13, color: theme.colors.textMuted },

  // Event card
  eventCard: {
    backgroundColor: theme.colors.surface, borderRadius: theme.borderRadius.lg,
    padding: 16, marginBottom: 10, borderWidth: 1, borderColor: theme.colors.border,
    borderLeftWidth: 4, ...theme.shadows.sm,
  },
  eventHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  eventIconWrap: {
    width: 40, height: 40, borderRadius: 10, justifyContent: 'center', alignItems: 'center',
  },
  eventTitle: { fontSize: 15, fontWeight: '600', color: theme.colors.textPrimary },
  eventSubtitle: { fontSize: 12, color: theme.colors.textSecondary, marginTop: 2 },
  eventTenant: { fontSize: 12, color: theme.colors.textMuted, marginTop: 1 },
  eventAmount: { fontSize: 16, fontWeight: '700', color: theme.colors.textPrimary },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, marginTop: 4 },
  statusPillText: { fontSize: 11, fontWeight: '600' },
  markPaidBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: theme.colors.border,
    alignSelf: 'flex-start',
  },
  markPaidText: { fontSize: 13, fontWeight: '600', color: theme.colors.success },

  // Empty state
  emptyState: { alignItems: 'center', paddingVertical: 40 },
  emptyText: { fontSize: 15, color: theme.colors.textMuted, marginTop: 12 },
});
