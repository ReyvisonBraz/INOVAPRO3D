/**
 * Tokens centrais de movimento (GPU-composited: transform & opacity).
 * Separados em .ts para manter compatibilidade com react-refresh.
 */

export const SPRING_SHEET = {
  type: "spring",
  damping: 32,
  stiffness: 340,
  mass: 0.8,
} as const;

export const SPRING_PILL = {
  type: "spring",
  damping: 28,
  stiffness: 380,
} as const;

export const SPRING_TACTILE = {
  type: "spring",
  damping: 22,
  stiffness: 450,
} as const;

export const EASE_STUDIO = [0.22, 1, 0.36, 1] as const;
