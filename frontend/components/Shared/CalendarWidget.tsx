import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { theme } from '../../app/theme';
import { supabase } from '../../services/supabase';

// ─── Types ────────────────────────────────────────────────────────
type CalendarRole = 'agent' | 'landlord' | 'tenant' | 'employee' | 'staff' | 'manager' | 'admin';
type EventType = 'rent' | 'dues' | 'renewal';

interface CalendarEvent {
  id: string;
  type: EventType;
  date: Date;
  propertyName: string;
  tenantName?: string;
  amount?: number;
}

interface PropertyRow {
  id: string;
  description: string | null;
  address: string | null;
  city: string | null;
  district: string | null;
  rent_day: number | null;
  dues_day: number | null;
  contract_duration: number | null;
  created_at: string | null;
  monthly_rent: number | null;
  dues_amount: number | null;
  tenant_user?: { full_name: string } | { full_name: string }[] | null;
}

interface CalendarWidgetProps {
  role: CalendarRole;
  userId: string;
}

// ─── Constants ───────────────────────────────────────────────────
const MONTH_NAMES_TR = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
];
const DAY_NAMES_TR = ['PT', 'SA', 'ÇAR', 'PER', 'CU', 'CM', 'PA'];

const DOT_COLORS: Record<EventType, string> = {
  rent:    theme.calendar.rentDay,      // turuncu
  dues:    theme.calendar.reminderDay,  // mavi
  renewal: theme.colors.warning,        // sarı-amber
};

const EVENT_BG: Record<EventType, string> = {
  rent:    theme.calendar.rentDayLight,
  dues:    theme.calendar.reminderDayLight,
  renewal: theme.colors.warningLight,
};

const EVENT_TITLE: Record<EventType, string> = {
  rent:    'Kira Ödemesi',
  dues:    'Aidat Ödemesi',
  renewal: 'Sözleşme Bitiş',
};

const EVENT_ICON: Record<EventType, keyof typeof MaterialIcons.glyphMap> = {
  rent:    'payments',
  dues:    'receipt',
  renewal: 'assignment',
};

const LEGEND_ITEMS: { label: string; color: string }[] = [
  { label: 'Kira',      color: theme.calendar.rentDay },
  { label: 'Aidat',     color: theme.calendar.reminderDay },
  { label: 'Sözleşme',  color: theme.colors.warning },
];

// ─── Pure Helpers ────────────────────────────────────────────────
function generateCalendarDays(
  year: number,
  month: number,
): { day: number; isOverflow: boolean }[] {
  const firstDay = new Date(year, month, 1);
  let startDow = firstDay.getDay() - 1; // Pazartesi = 0
  if (startDow < 0) startDow = 6;

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevMonthDays = new Date(year, month, 0).getDate();

  const days: { day: number; isOverflow: boolean }[] = [];

  // Önceki ay taşmaları
  for (let i = startDow - 1; i >= 0; i--) {
    days.push({ day: prevMonthDays - i, isOverflow: true });
  }
  // Mevcut ay günleri
  for (let d = 1; d <= daysInMonth; d++) {
    days.push({ day: d, isOverflow: false });
  }
  // Sonraki ay taşmaları
  let nextDay = 1;
  while (days.length % 7 !== 0) {
    days.push({ day: nextDay++, isOverflow: true });
  }

  return days;
}

function toDateKey(year: number, month: number, day: number): string {
  const mm = String(month + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

function buildMonthEvents(
  properties: PropertyRow[],
  year: number,
  month: number,
): CalendarEvent[] {
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const events: CalendarEvent[] = [];

  for (const prop of properties) {
    const propLabel = [prop.city, prop.district, prop.description]
      .filter(Boolean)
      .join(' – ')
      .slice(0, 32) || prop.address || 'Mülk';

    const tenant_user_data = Array.isArray(prop.tenant_user) ? prop.tenant_user[0] : prop.tenant_user;
    const tenantName = tenant_user_data?.full_name ?? undefined;

    if (prop.rent_day) {
      const day = Math.min(prop.rent_day, daysInMonth);
      events.push({
        id: `rent-${prop.id}-${year}-${month}`,
        type: 'rent',
        date: new Date(year, month, day),
        propertyName: propLabel,
        tenantName,
        amount: prop.monthly_rent ?? undefined,
      });
    }

    if (prop.dues_day) {
      const day = Math.min(prop.dues_day, daysInMonth);
      events.push({
        id: `dues-${prop.id}-${year}-${month}`,
        type: 'dues',
        date: new Date(year, month, day),
        propertyName: propLabel,
        tenantName,
        amount: prop.dues_amount ?? undefined,
      });
    }

    if (prop.contract_duration && prop.created_at) {
      const endDate = new Date(prop.created_at);
      endDate.setMonth(endDate.getMonth() + prop.contract_duration);
      if (endDate.getFullYear() === year && endDate.getMonth() === month) {
        events.push({
          id: `renewal-${prop.id}`,
          type: 'renewal',
          date: endDate,
          propertyName: propLabel,
          tenantName,
        });
      }
    }
  }

  events.sort((a, b) => a.date.getTime() - b.date.getTime());
  return events;
}

function buildEventMap(
  events: CalendarEvent[],
): Record<string, CalendarEvent[]> {
  const map: Record<string, CalendarEvent[]> = {};
  for (const ev of events) {
    const key = toDateKey(
      ev.date.getFullYear(),
      ev.date.getMonth(),
      ev.date.getDate(),
    );
    if (!map[key]) map[key] = [];
    map[key].push(ev);
  }
  return map;
}

// Hücre başına max 3 dot, type bazlı tekilleştirilmiş
function getDotColors(eventsForDay: CalendarEvent[]): string[] {
  const seen = new Set<EventType>();
  const colors: string[] = [];
  for (const ev of eventsForDay) {
    if (!seen.has(ev.type)) {
      seen.add(ev.type);
      colors.push(DOT_COLORS[ev.type]);
      if (colors.length === 3) break;
    }
  }
  return colors;
}

function getStatusBadge(
  eventDate: Date,
): { label: string; color: string; bg: string } {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const evDay = new Date(eventDate);
  evDay.setHours(0, 0, 0, 0);
  const diff = Math.round((evDay.getTime() - today.getTime()) / 86400000);

  if (diff < 0)  return { label: 'GECİKTİ',   color: theme.colors.error,   bg: theme.colors.errorLight };
  if (diff === 0) return { label: 'BUGÜN',     color: theme.colors.primary, bg: theme.colors.primaryLight };
  if (diff <= 7)  return { label: 'YAKLAŞIYOR', color: theme.colors.warning, bg: theme.colors.warningLight };
  return            { label: 'PLANLI',      color: theme.colors.textMuted, bg: theme.colors.surface2 };
}

// ─── Component ───────────────────────────────────────────────────
export default function CalendarWidget({ role, userId }: CalendarWidgetProps) {
  const today = new Date();
  const [displayedMonth, setDisplayedMonth] = useState(today.getMonth());
  const [displayedYear, setDisplayedYear] = useState(today.getFullYear());
  const [rawProperties, setRawProperties] = useState<PropertyRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (userId) fetchProperties();
  }, [userId, role]);

  const fetchProperties = async () => {
    try {
      let query = supabase
        .from('properties')
        .select(
          'id, description, address, city, district, rent_day, dues_day, contract_duration, created_at, monthly_rent, dues_amount, tenant_user:users!tenant_id(full_name)',
        )
        .eq('status', 'occupied');

      if (role === 'landlord') query = query.eq('landlord_id', userId);
      else if (role === 'tenant') query = query.eq('tenant_id', userId);
      else if (role === 'employee') query = query.eq('agent_id', userId);

      const { data, error } = await query;
      if (!error && data) setRawProperties(data as PropertyRow[]);
    } catch {
    } finally {
      setLoading(false);
    }
  };

  const calendarDays = useMemo(
    () => generateCalendarDays(displayedYear, displayedMonth),
    [displayedYear, displayedMonth],
  );

  const monthEvents = useMemo(
    () => buildMonthEvents(rawProperties, displayedYear, displayedMonth),
    [rawProperties, displayedYear, displayedMonth],
  );

  const eventMap = useMemo(() => buildEventMap(monthEvents), [monthEvents]);

  const goToPrevMonth = () => {
    if (displayedMonth === 0) { setDisplayedMonth(11); setDisplayedYear(y => y - 1); }
    else setDisplayedMonth(m => m - 1);
  };

  const goToNextMonth = () => {
    if (displayedMonth === 11) { setDisplayedMonth(0); setDisplayedYear(y => y + 1); }
    else setDisplayedMonth(m => m + 1);
  };

  if (loading) {
    return (
      <View style={s.container}>
        <ActivityIndicator size="small" color={theme.colors.primary} />
      </View>
    );
  }

  const todayDay   = today.getDate();
  const todayMonth = today.getMonth();
  const todayYear  = today.getFullYear();

  return (
    <View style={s.container}>

      {/* ── HEADER: Sol başlık | Sağ ay navigasyonu ── */}
      <View style={s.header}>
        <View style={s.headerLeft}>
          <Text style={s.headerTitle}>Takvim</Text>
          <Text style={s.headerSubtitle}>Yaklaşan ödeme ve sözleşme tarihleri</Text>
        </View>
        <View style={s.headerRight}>
          <TouchableOpacity onPress={goToPrevMonth} hitSlop={8} style={s.navBtn}>
            <MaterialIcons name="chevron-left" size={20} color={theme.colors.textMuted} />
          </TouchableOpacity>
          <View style={s.monthYearBox}>
            <Text style={s.monthText}>{MONTH_NAMES_TR[displayedMonth]}</Text>
            <Text style={s.yearText}>{displayedYear}</Text>
          </View>
          <TouchableOpacity onPress={goToNextMonth} hitSlop={8} style={s.navBtn}>
            <MaterialIcons name="chevron-right" size={20} color={theme.colors.textMuted} />
          </TouchableOpacity>
        </View>
      </View>

      {/* ── GÜN ADLARI ── */}
      <View style={s.dayNamesRow}>
        {DAY_NAMES_TR.map(name => (
          <Text key={name} style={s.dayName}>{name}</Text>
        ))}
      </View>

      {/* ── TAKVİM GRİD ── */}
      <View style={s.calendarGrid}>
        {calendarDays.map((cell, idx) => {
          const { day, isOverflow } = cell;

          // Overflow hücreler: gri gün numarası, dot yok
          if (isOverflow) {
            return (
              <View key={`ov-${idx}`} style={s.dayCell}>
                <Text style={s.overflowDayText}>{day}</Text>
              </View>
            );
          }

          const isToday =
            day === todayDay &&
            displayedMonth === todayMonth &&
            displayedYear === todayYear;

          const dateKey     = toDateKey(displayedYear, displayedMonth, day);
          const eventsForDay = eventMap[dateKey] ?? [];
          const dotColors   = getDotColors(eventsForDay);

          return (
            <View key={dateKey} style={s.dayCell}>
              <View style={[s.dayInner, isToday && s.todayCell]}>
                <Text style={[s.dayText, isToday && s.todayText]}>{day}</Text>
              </View>
              {dotColors.length > 0 && (
                <View style={s.dotRow}>
                  {dotColors.map((color, di) => (
                    <View key={di} style={[s.eventDot, { backgroundColor: color }]} />
                  ))}
                </View>
              )}
            </View>
          );
        })}
      </View>

      {/* ── LEGEND ── */}
      <View style={s.legend}>
        {LEGEND_ITEMS.map(item => (
          <View key={item.label} style={s.legendItem}>
            <View style={[s.legendDot, { backgroundColor: item.color }]} />
            <Text style={s.legendLabel}>{item.label}</Text>
          </View>
        ))}
      </View>

      {/* ── YAKLAŞAN İŞLEMLER ── */}
      <View style={s.sectionHeader}>
        <Text style={s.sectionTitle}>Yaklaşan İşlemler</Text>
        <TouchableOpacity onPress={() => router.push(`/${role}/calendar` as any)}>
          <Text style={s.seeAllBtn}>Tümünü Gör</Text>
        </TouchableOpacity>
      </View>

      {monthEvents.length === 0 ? (
        <View style={s.empty}>
          <Text style={s.emptyText}>Bu ay planlanmış işlem yok</Text>
        </View>
      ) : (
        <View style={s.eventList}>
          {monthEvents.map(event => {
            const badge = getStatusBadge(event.date);
            const dateLabel = `${event.date.getDate()} ${MONTH_NAMES_TR[event.date.getMonth()]} ${event.date.getFullYear()}`;
            return (
              <View key={event.id} style={s.eventCard}>
                {/* İkon kutusu */}
                <View style={[s.eventIconBox, { backgroundColor: EVENT_BG[event.type] }]}>
                  <MaterialIcons
                    name={EVENT_ICON[event.type]}
                    size={20}
                    color={DOT_COLORS[event.type]}
                  />
                </View>

                {/* İçerik */}
                <View style={s.eventCardBody}>
                  <View style={s.eventCardTop}>
                    <Text style={s.eventCardTitle} numberOfLines={1}>
                      {EVENT_TITLE[event.type]}
                    </Text>
                    <View style={[s.statusBadge, { backgroundColor: badge.bg }]}>
                      <Text style={[s.statusBadgeText, { color: badge.color }]}>
                        {badge.label}
                      </Text>
                    </View>
                  </View>

                  <Text style={s.eventCardSub} numberOfLines={1}>
                    {event.propertyName}
                  </Text>

                  <View style={s.eventCardFooter}>
                    {event.tenantName && role !== 'tenant' && (
                      <View style={s.footerItem}>
                        <MaterialIcons name="person" size={13} color={theme.colors.textMuted} />
                        <Text style={s.footerText}>{event.tenantName}</Text>
                      </View>
                    )}
                    <View style={s.footerItem}>
                      <MaterialIcons name="calendar-today" size={13} color={theme.colors.textMuted} />
                      <Text style={s.footerText}>{dateLabel}</Text>
                    </View>
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

// ─── Styles ──────────────────────────────────────────────────────
const s = StyleSheet.create({
  container: {
    marginHorizontal: theme.spacing.lg,
    marginBottom: theme.spacing.xxl,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.xl,
    ...theme.shadows.md,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.md,
  },
  headerLeft: {
    flex: 1,
    gap: 2,
  },
  headerTitle: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
  },
  headerSubtitle: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    maxWidth: 160,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  navBtn: {
    width: 32,
    height: 32,
    borderRadius: theme.borderRadius.round,
    backgroundColor: theme.colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthYearBox: {
    alignItems: 'center',
    minWidth: 64,
  },
  monthText: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
  },
  yearText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textMuted,
    fontWeight: theme.fontWeight.medium,
  },

  // Gün adları
  dayNamesRow: {
    flexDirection: 'row',
    marginBottom: theme.spacing.sm,
    paddingBottom: theme.spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  dayName: {
    width: '14.285%',
    textAlign: 'center',
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    fontWeight: theme.fontWeight.semibold,
  },

  // Takvim grid
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: theme.spacing.sm,
    marginTop: theme.spacing.xs,
  },
  dayCell: {
    width: '14.285%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayInner: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayCell: {
    backgroundColor: theme.calendar.selectedDayBg,
    borderRadius: 16,
  },
  dayText: {
    fontSize: theme.fontSize.md,
    color: theme.colors.textPrimary,
    fontWeight: theme.fontWeight.medium,
  },
  todayText: {
    color: theme.calendar.selectedDayText,
    fontWeight: theme.fontWeight.bold,
  },
  overflowDayText: {
    fontSize: theme.fontSize.md,
    color: theme.colors.border,
    fontWeight: theme.fontWeight.normal,
  },
  dotRow: {
    flexDirection: 'row',
    gap: 3,
    marginTop: 2,
  },
  eventDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },

  // Legend
  legend: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: theme.spacing.lg,
    marginBottom: theme.spacing.md,
    paddingTop: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    paddingBottom: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendLabel: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    fontWeight: theme.fontWeight.medium,
  },

  // Yaklaşan İşlemler başlığı
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.sm,
  },
  sectionTitle: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
  },
  seeAllBtn: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.primary,
    fontWeight: theme.fontWeight.semibold,
  },

  // Boş durum
  empty: {
    alignItems: 'center',
    paddingVertical: theme.spacing.sm,
  },
  emptyText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textMuted,
    fontStyle: 'italic',
  },

  // Etkinlik kartları
  eventList: {
    gap: theme.spacing.sm,
  },
  eventCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.md,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadows.sm,
  },
  eventIconBox: {
    width: 42,
    height: 42,
    borderRadius: theme.borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  eventCardBody: {
    flex: 1,
    gap: 2,
  },
  eventCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.xs,
  },
  eventCardTitle: {
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 3,
    borderRadius: theme.borderRadius.sm,
  },
  statusBadgeText: {
    fontSize: theme.fontSize.xs,
    fontWeight: theme.fontWeight.bold,
    letterSpacing: 0.3,
  },
  eventCardSub: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
  },
  eventCardFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
    marginTop: 2,
  },
  footerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  footerText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
  },
});
