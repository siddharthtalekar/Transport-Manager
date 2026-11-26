/** 4-pt spacing scale — keeps layout consistent across screens */
export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const BorderRadius = {
  sm: 6,
  md: 10,
  lg: 16,
  full: 999,
} as const;

/** Minimum touch target size per Material Guidelines (48dp) */
export const TouchTarget = 48;
