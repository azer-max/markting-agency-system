/**
 * Single source of truth for the application identity.
 * Every color, font and name rendered in the UI is derived from this object
 * (exposed to CSS as custom properties by `lib/theme.ts`).
 */
export const BRAND = {
  name: "AgencyOS",

  shortName: "AOS",

  tagline: "The Operating System for Modern Agencies",

  description: "Enterprise management platform for marketing agencies.",

  logo: {
    light: "/brand/logo-light.svg",
    dark: "/brand/logo-dark.svg",
    icon: "/brand/icon.svg",
  },

  colors: {
    primary: "#6366F1",
    primaryHover: "#4F46E5",
    accent: "#8B5CF6",

    background: "#020617",
    surface: "#0F172A",
    surfaceElevated: "#111827",
    surfaceHover: "#162033",

    border: "#1E293B",
    borderStrong: "#334155",

    textPrimary: "#F8FAFC",
    textSecondary: "#94A3B8",
    textMuted: "#64748B",
    textOnPrimary: "#FFFFFF",

    success: "#34D399",
    warning: "#FBBF24",
    danger: "#F43F5E",
    info: "#38BDF8",
    neutral: "#64748B",
    violet: "#A78BFA",
    orange: "#FB923C",

    emergency: "#F43F5E",

    overlay: "rgba(2, 6, 23, 0.72)",
  },

  /** Palette used for avatars, charts and categorical series. */
  series: ["#6366F1", "#34D399", "#38BDF8", "#FBBF24", "#A78BFA", "#FB923C", "#F472B6", "#2DD4BF"],

  gradients: {
    primary: "linear-gradient(135deg, #6366F1 0%, #8B5CF6 100%)",
    emergency: "linear-gradient(135deg, #F43F5E 0%, #E11D48 100%)",
  },

  typography: {
    fontFamily: "Inter",
    displayFontFamily: "Geist Sans",
    monoFontFamily: "JetBrains Mono",
  },

  ui: {
    radius: "8px",
    radiusSmall: "6px",
    radiusLarge: "12px",
    borderWidth: "1px",
    blur: "12px",
  },
};
