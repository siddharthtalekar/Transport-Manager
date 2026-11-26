/** Shared color palette — clean white & royal blue theme */
export const Colors = {
  primary: '#1D4ED8',        // Royal Blue
  primaryDark: '#1E3A8A',    // Deep Royal Blue
  primaryLight: '#2563EB',   // Bright Royal Blue
  primaryMuted: '#BFDBFE',   // Soft Blue
  primarySurface: '#EFF6FF', // Very light blue tint

  accent: '#0284C7',         // Sky Blue accent
  accentSurface: '#E0F2FE',

  danger: '#DC2626',
  dangerSurface: '#FEF2F2',
  success: '#16A34A',
  successSurface: '#F0FDF4',
  warning: '#D97706',
  warningSurface: '#FFFBEB',
  info: '#1D4ED8',

  // Clean White & Slate Neutrals
  text: '#0F172A',
  textSecondary: '#64748B',
  textDisabled: '#94A3B8',
  textInverse: '#FFFFFF',

  border: '#E2E8F0',
  borderFocus: '#1D4ED8',

  background: '#F8FAFC',     // Clean off-white canvas
  surface: '#FFFFFF',        // Pure white cards & bars
  surfaceElevated: '#FFFFFF',

  // Dark mode
  dark: {
    primary: '#3B82F6',
    primarySurface: '#1E293B',
    text: '#F8FAFC',
    textSecondary: '#94A3B8',
    background: '#0F172A',
    surface: '#1E293B',
    surfaceElevated: '#334155',
    border: '#334155',
    accent: '#38BDF8',
    accentSurface: '#0C4A6E',
  },
} as const;
