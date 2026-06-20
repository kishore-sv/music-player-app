export const TOKENS = {
  colors: {
    background: "#121212",
    surface: "#1c1c1e",
    surfaceLight: "#2c2c2e",
    primaryRose: "#ff2d55",
    textPrimary: "#ffffff",
    textSecondary: "#8e8e93",
    border: "#2c2c2e",
  },
  springs: {
    appleStandard: { damping: 15, stiffness: 120, mass: 0.8 },
    appleBouncy: { damping: 12, stiffness: 150, mass: 0.6 },
  },
} as const;
