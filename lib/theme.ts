export const colors = {
  bg: '#0A0A0C',
  bgSoft: '#0E0E12',
  card: '#15151B',
  cardAlt: '#1B1B23',
  cardHigh: '#22222C',
  border: '#26262F',
  borderStrong: '#35353F',
  text: '#F5F5F8',
  textMuted: '#9B9BA8',
  textFaint: '#666672',
  accent: '#C9F53F',
  accentDim: '#9BBF2C',
  accentSoft: 'rgba(201,245,63,0.12)',
  onAccent: '#0A0A0C',
  protein: '#FF8A5B',
  carbs: '#5BA8FF',
  fat: '#FFCE5C',
  danger: '#FF6161',
  dangerSoft: 'rgba(255,97,97,0.12)',
  success: '#4ADE80',
  successSoft: 'rgba(74,222,128,0.12)',
  info: '#8B9BFF',
  white: '#FFFFFF',
  black: '#000000',
  overlay: 'rgba(0,0,0,0.6)',
} as const;

export const spacing = {
  xxs: 4,
  xs: 6,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 44,
} as const;

export const radius = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  xxl: 30,
  pill: 999,
} as const;

export const font = {
  display: 32,
  h1: 26,
  h2: 21,
  h3: 17,
  body: 15,
  small: 13,
  tiny: 11,
} as const;

export const layout = {
  screenPadding: 20,
  maxWidth: 560,
} as const;

export const macroColor = {
  calories: colors.accent,
  protein: colors.protein,
  carbs: colors.carbs,
  fat: colors.fat,
} as const;

export const shadow = {
  card: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 18,
    elevation: 6,
  },
  soft: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 3,
  },
} as const;
