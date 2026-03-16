import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { theme } from '../../app/theme';
import { supabase } from '../../services/supabase';
import { tr } from '../../app/translations';

type CalendarRole = 'agent' | 'landlord' | 'tenant';

interface CalendarEvent {
  id: string;
  type: 'rent' | 'dues' | 'renewal';
  label: string;
  daysLeft: number;
  date: Date;
  propertyName: string;
  amount?: number;
}

interface CalendarWidgetProps {
  role: CalendarRole;
  userId: string;
}

function getDaysLeft(targetDay: number): number {
  const now = new Date();
  const thisMonth = new Date(now.getFullYear(), now.getMonth(), targetDay);
  const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, targetDay);
  const target = thisMonth >= now ? thisMonth : nextMonth;
  const diff = Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  return diff;
}

function getEventColor(type: CalendarEvent['type'], daysLeft: number): string {
  if (daysLeft < 0) return theme.colors.error;
  if (daysLeft <= 3) return theme.colors.warning;
  if (type === 'rent') return theme.calendar.rentDay;
  if (type === 'dues') return theme.calendar.duesDay;
  return theme.calendar.reminderDay;
}

function getEventBg(type: CalendarEvent['type'], daysLeft: number): string {
  if (daysLeft < 0) return theme.colors.errorLight;
  if (daysLeft <= 3) return theme.colors.warningLight;
  if (type === 'rent') return theme.calendar.rentDayLight;
  if (type === 'dues') return theme.calendar.duesDayLight;
  return theme.calendar.reminderDayLight;
}

export default function CalendarWidget({ role, userId }: CalendarWidgetProps) {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (userId) fetchEvents();
  }, [userId, role]);

  const fetchEvents = async () => {
    try {
      let query = supabase
        .from('properties')
        .select('id, description, address, rent_day, dues_day, contract_duration, created_at, monthly_rent, dues_amount')
        .eq('status', 'occupied');

      if (role === 'landlord') {
        query = query.eq('landlord_id', userId);
      } else if (role === 'tenant') {
        query = query.eq('tenant_id', userId);
      }

      const { data, error } = await query;
      if (error || !data) return;

      const newEvents: CalendarEvent[] = [];

      for (const prop of data) {
        const propName = (prop.description || prop.address || 'Mülk').slice(0, 25);

        // Rent payment event
        if (prop.rent_day) {
          const daysLeft = getDaysLeft(prop.rent_day);
          if (daysLeft <= 30) {
            newEvents.push({
              id: `rent-${prop.id}`,
              type: 'rent',
              label: tr.calendar.rent,
              daysLeft,
              date: new Date(),
              propertyName: propName,
              amount: prop.monthly_rent,
            });
          }
        }

        // Dues payment event
        if (prop.dues_day) {
          const daysLeft = getDaysLeft(prop.dues_day);
          if (daysLeft <= 30) {
            newEvents.push({
              id: `dues-${prop.id}`,
              type: 'dues',
              label: tr.calendar.dues,
              daysLeft,
              date: new Date(),
              propertyName: propName,
              amount: prop.dues_amount,
            });
          }
        }

        // Contract renewal (if contract_duration exists)
        if (prop.contract_duration && prop.created_at) {
          const startDate = new Date(prop.created_at);
          const endDate = new Date(startDate);
          endDate.setMonth(endDate.getMonth() + prop.contract_duration);
          const now = new Date();
          const daysLeft = Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
          if (daysLeft >= 0 && daysLeft <= 30) {
            newEvents.push({
              id: `renewal-${prop.id}`,
              type: 'renewal',
              label: 'Sözleşme Bitiş',
              daysLeft,
              date: endDate,
              propertyName: propName,
            });
          }
        }
      }

      // Sort by daysLeft ascending
      newEvents.sort((a, b) => a.daysLeft - b.daysLeft);
      setEvents(newEvents.slice(0, 5)); // max 5 events
    } catch (err) {
      console.error('CalendarWidget fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={s.container}>
        <ActivityIndicator size="small" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <View style={s.container}>
      {/* Header */}
      <View style={s.header}>
        <View style={s.headerLeft}>
          <MaterialIcons name="event" size={18} color={theme.colors.primary} />
          <Text style={s.title}>{tr.calendar.upcoming}</Text>
        </View>
        <Text style={s.subtitle}>{tr.calendar.countdown}</Text>
      </View>

      {/* Events */}
      {events.length === 0 ? (
        <View style={s.empty}>
          <MaterialIcons name="event-available" size={32} color={theme.colors.textMuted} />
          <Text style={s.emptyText}>{tr.calendar.noEvents}</Text>
        </View>
      ) : (
        <View style={s.eventList}>
          {events.map((event) => {
            const color = getEventColor(event.type, event.daysLeft);
            const bg = getEventBg(event.type, event.daysLeft);
            return (
              <View key={event.id} style={s.eventItem}>
                {/* Left dot */}
                <View style={[s.dot, { backgroundColor: color }]} />
                {/* Content */}
                <View style={s.eventContent}>
                  <Text style={s.eventLabel} numberOfLines={1}>
                    {event.label}
                    {event.amount ? ` — ₺${event.amount.toLocaleString('tr-TR')}` : ''}
                  </Text>
                  <Text style={s.eventProperty} numberOfLines={1}>{event.propertyName}</Text>
                </View>
                {/* Days badge */}
                <View style={[s.daysBadge, { backgroundColor: bg }]}>
                  <Text style={[s.daysText, { color }]}>
                    {event.daysLeft < 0
                      ? `${Math.abs(event.daysLeft)} ${tr.calendar.daysOverdue}`
                      : event.daysLeft === 0
                        ? tr.calendar.today
                        : `${event.daysLeft} ${tr.calendar.daysLeft}`}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    marginHorizontal: theme.spacing.lg,
    marginBottom: theme.spacing.xxl,
    backgroundColor: 'rgba(255, 252, 248, 0.85)',
    borderRadius: theme.borderRadius.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.lg,
    ...theme.shadows.md,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  title: {
    fontSize: theme.fontSize.base,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
  },
  subtitle: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    fontWeight: theme.fontWeight.medium,
  },
  empty: {
    alignItems: 'center',
    paddingVertical: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  emptyText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textMuted,
    fontStyle: 'italic',
  },
  eventList: {
    gap: theme.spacing.sm,
  },
  eventItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  eventContent: {
    flex: 1,
  },
  eventLabel: {
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.textPrimary,
  },
  eventProperty: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  daysBadge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 3,
    borderRadius: theme.borderRadius.sm,
  },
  daysText: {
    fontSize: theme.fontSize.xs,
    fontWeight: theme.fontWeight.bold,
  },
});
