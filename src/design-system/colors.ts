export const COLORS = {
  TEAL: '#10a37f',
  TURQUOISE: '#66d9bd',
  GOLD: '#D4A017',

  INK: '#1A1A1A',
  CARBON: '#2E3A47',
  DRIFT: '#9A9590',

  ASH: '#F9F8F5',

  NIGHT: '#171717',
  STEEL: '#1c1c1c',
  DEEP: '#202020',

  SUCCESS: '#16A34A',
  WARNING: '#F59E0B',
  ERROR: '#DC2626',
} as const;

export type ColorKey = keyof typeof COLORS;

// Semantic color aliases for UI
export const SEMANTIC = {
  // Backgrounds
  bgPrimary: COLORS.NIGHT,
  bgSecondary: COLORS.STEEL,
  bgCard: COLORS.DEEP,
  bgElevated: '#2a2a2a',
  bgSidebar: '#111111',

  // Borders
  borderSubtle: 'rgba(0, 180, 216, 0.08)',
  borderAccent: 'rgba(212, 160, 23, 0.20)',
  borderHover: 'rgba(0, 180, 216, 0.25)',

  // Text
  textPrimary: '#F1F5F9',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
  textCode: COLORS.TURQUOISE,

  // Brand
  accentTeal: COLORS.TEAL,
  accentTurquoise: COLORS.TURQUOISE,
  accentGold: COLORS.GOLD,
  accentGoldMuted: 'rgba(212, 160, 23, 0.15)',

  // Status
  success: COLORS.SUCCESS,
  warning: COLORS.WARNING,
  error: COLORS.ERROR,
} as const;
