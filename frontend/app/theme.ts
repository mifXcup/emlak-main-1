// Emlak Yönetim Sistemi - Premium Sıcak Kurumsal Tasarım Paleti
// Alev turuncu + hafif kırmızı vurgu + dokulu krem arka plan

export const theme = {
  colors: {
    // ═══════════════════════════════════════════════════════════════
    // 1. MARKA PALETİ — SICAK KURUMSAL
    // ═══════════════════════════════════════════════════════════════
    
    // Primary (Alev Turuncu — ana marka rengi)
    primary: '#D4622B',            // Butonlar, aktif öğeler, seçili menü
    primaryHover: '#BF5524',       // Hover / basılı durumu
    primaryLight: '#FFF0E8',       // Seçili satır / aktif filtre arka planı
    primaryDark: '#A44A1F',        // Koyu vurgu
    
    // Accent (Kırmızı Vurgu — dikkat çekmesi gereken alanlar)
    accent: '#C0392B',             // Uyarı, kritik bildirim, önemli ikon
    accentHover: '#A93226',
    accentLight: '#FDEDEC',
    
    // Sıcak Nötr (Koyu ton — header, metin vb.)
    dark: '#2C1810',               // Üst bar, başlıklar, koyu alanlar
    darkSecondary: '#3D2518',

    // ═══════════════════════════════════════════════════════════════
    // 2. NÖTR PALET — KREM TEMELLİ
    // ═══════════════════════════════════════════════════════════════
    
    background: '#FAF6F1',         // Ana zemin — yumuşak krem (dokulu his)
    surface: '#FFFCF8',            // Kart/Panel arka planı — krem-beyaz arası
    surface2: '#F5EFE8',           // İkincil yüzey, liste satırı arka planı
    
    border: '#E8DFD5',             // Kenarlık — yumuşak krem ton
    divider: '#D6C9BC',            // Ayraç çizgisi
    
    textPrimary: '#2C1810',        // Ana metin — koyu kahve
    textSecondary: '#6B5344',      // İkincil metin
    textMuted: '#A08E80',          // Placeholder / yardım metni
    textInverse: '#FFFCF8',        // Koyu zemin üstü beyaz

    // ═══════════════════════════════════════════════════════════════
    // 3. DURUM RENKLERİ
    // ═══════════════════════════════════════════════════════════════
    
    success: '#27AE60',
    successLight: '#E8F8EE',
    successText: '#1B7A42',
    
    warning: '#E67E22',
    warningLight: '#FEF5E7',
    warningText: '#935116',
    
    error: '#C0392B',
    errorLight: '#FDEDEC',
    errorText: '#922B21',
    
    info: '#2980B9',
    infoLight: '#EBF5FB',
    infoText: '#1A5276',

    // ═══════════════════════════════════════════════════════════════
    // LEGACY ALIASES
    // ═══════════════════════════════════════════════════════════════
    text: '#2C1810',
    card: '#FFFCF8',
    white: '#FFFCF8',
    
    highlightYellow: '#FFEB3B',

    stitch: {
      primary: '#D4622B',
      bgLight: '#FAF6F1',
      cardBg: '#FFFCF8',
      textBrown: '#2C1810',
      textMuted: '#A08E80',
      orange50: '#FFF0E8',
      orange100: '#E8DFD5',
      orange200: '#D6C9BC',
      orange400: '#F39C12',
    },

  },

  // ═══════════════════════════════════════════════════════════════
  // SPACING SYSTEM
  // ═══════════════════════════════════════════════════════════════
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    xxl: 24,
    xxxl: 32,
  },

  // ═══════════════════════════════════════════════════════════════
  // BORDER RADIUS
  // ═══════════════════════════════════════════════════════════════
  borderRadius: {
    sm: 6,
    md: 10,
    lg: 14,
    xl: 18,
    round: 50,
  },

  // ═══════════════════════════════════════════════════════════════
  // TYPOGRAPHY
  // ═══════════════════════════════════════════════════════════════
  fontSize: {
    xs: 11,
    sm: 12,
    md: 14,
    base: 16,
    lg: 18,
    xl: 20,
    xxl: 24,
    xxxl: 32,
  },

  fontWeight: {
    normal: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
  },

  // ═══════════════════════════════════════════════════════════════
  // SHADOWS — yumuşak, sıcak gölgeler
  // ═══════════════════════════════════════════════════════════════
  shadows: {
    sm: {
      shadowColor: '#2C1810',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 3,
      elevation: 1,
    },
    md: {
      shadowColor: '#2C1810',
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.08,
      shadowRadius: 6,
      elevation: 2,
    },
    lg: {
      shadowColor: '#2C1810',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.10,
      shadowRadius: 12,
      elevation: 4,
    },
  },

  // ═══════════════════════════════════════════════════════════════
  // 5. WIZARD / STEPPER STYLES
  // ═══════════════════════════════════════════════════════════════
  wizard: {
    stepperHeight: 4,
    dotSize: 10,
    activeDotSize: 14,
    activeColor: '#D4622B',
    inactiveColor: '#E8DFD5',
    completedColor: '#27AE60',
    progressBackground: 'rgba(212, 98, 43, 0.1)',
    connectorWidth: 48,
    connectorHeight: 3,
    stepCircleSize: 36,
    // Progress bar variant
    progressBarHeight: 6,
    progressBarRadius: 3,
  },

  // ═══════════════════════════════════════════════════════════════
  // 6. STITCH MOTION TOKENS (Reanimated)
  // ═══════════════════════════════════════════════════════════════
  motion: {
    // Spring configs
    springDefault: { damping: 15, stiffness: 150, mass: 1 },
    springBouncy: { damping: 10, stiffness: 180, mass: 0.8 },
    springGentle: { damping: 20, stiffness: 120, mass: 1 },
    // Timing durations (ms)
    durationFast: 200,
    durationNormal: 300,
    durationSlow: 500,
    // Slide offsets
    slideInOffset: 60,
    fadeInInitial: 0,
    fadeInFinal: 1,
    // Scale
    scalePressed: 0.96,
    scaleNormal: 1,
  },

  // ═══════════════════════════════════════════════════════════════
  // 7. CALENDAR COLOR TOKENS
  // ═══════════════════════════════════════════════════════════════
  calendar: {
    rentDay: '#D4622B',
    rentDayLight: '#FFF0E8',
    duesDay: '#27AE60',
    duesDayLight: '#E8F8EE',
    maintenanceDay: '#C0392B',
    maintenanceDayLight: '#FDEDEC',
    reminderDay: '#2980B9',
    reminderDayLight: '#EBF5FB',
    emptyDay: '#FAF6F1',
    todayOutline: '#2C1810',
    todayBg: 'rgba(212, 98, 43, 0.08)',
    selectedDayBg: '#D4622B',
    selectedDayText: '#FFFCF8',
  },
};

// ═══════════════════════════════════════════════════════════════
// BADGE STYLES
// ═══════════════════════════════════════════════════════════════
export const badgeStyles = {
  pending: {
    background: theme.colors.warningLight,
    text: theme.colors.warningText,
    border: theme.colors.warning,
  },
  in_progress: {
    background: theme.colors.infoLight,
    text: theme.colors.infoText,
    border: theme.colors.info,
  },
  completed: {
    background: theme.colors.successLight,
    text: theme.colors.successText,
    border: theme.colors.success,
  },
  rejected: {
    background: theme.colors.errorLight,
    text: theme.colors.errorText,
    border: theme.colors.error,
  },
  critical: {
    background: theme.colors.errorLight,
    text: theme.colors.errorText,
    border: theme.colors.error,
  },
  approved: {
    background: theme.colors.successLight,
    text: theme.colors.successText,
    border: theme.colors.success,
  },
};

// ═══════════════════════════════════════════════════════════════
// PRIORITY BADGE STYLES
// ═══════════════════════════════════════════════════════════════
export const priorityStyles = {
  high: {
    background: theme.colors.errorLight,
    text: theme.colors.errorText,
    border: theme.colors.error,
  },
  medium: {
    background: theme.colors.warningLight,
    text: theme.colors.warningText,
    border: theme.colors.warning,
  },
  low: {
    background: theme.colors.successLight,
    text: theme.colors.successText,
    border: theme.colors.success,
  },
};

// ═══════════════════════════════════════════════════════════════
// DASHBOARD İKON RENKLERİ
// ═══════════════════════════════════════════════════════════════
export const dashboardIcons = {
  totalProperties: theme.colors.primary,       // Toplam Mülk
  occupied: theme.colors.success,              // Dolu
  vacant: theme.colors.warning,                // Boş
  pendingMaintenance: theme.colors.accent,     // Bekleyen Bakım
};

export default theme;
