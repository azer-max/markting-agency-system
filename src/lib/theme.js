import { BRAND } from "@/config/brand";

const kebab = (value) => value.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);

export const colorVarName = (key) => `--color-${kebab(key)}`;

/**
 * Projects the BRAND config onto CSS custom properties so stylesheets
 * reference tokens (var(--color-primary)) and never hard-code values.
 */
export function applyBrandTheme(root = document.documentElement) {
  Object.entries(BRAND.colors).forEach(([key, value]) => root.style.setProperty(colorVarName(key), value));
  BRAND.series.forEach((value, index) => root.style.setProperty(`--series-${index}`, value));
  Object.entries(BRAND.gradients).forEach(([key, value]) => root.style.setProperty(`--gradient-${kebab(key)}`, value));
  root.style.setProperty("--font-sans", `"${BRAND.typography.fontFamily}", "${BRAND.typography.displayFontFamily}", system-ui, -apple-system, sans-serif`);
  root.style.setProperty("--font-mono", `"${BRAND.typography.monoFontFamily}", ui-monospace, monospace`);
  root.style.setProperty("--radius", BRAND.ui.radius);
  root.style.setProperty("--radius-sm", BRAND.ui.radiusSmall);
  root.style.setProperty("--radius-lg", BRAND.ui.radiusLarge);
  root.style.setProperty("--border-width", BRAND.ui.borderWidth);
  root.style.setProperty("--blur", BRAND.ui.blur);

  document.title = BRAND.name;
  setFavicon();
}

function setFavicon() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="${BRAND.colors.primary}"/><path d="M9 22 16 9l7 13h-4.2L16 16.6 13.2 22Z" fill="${BRAND.colors.textOnPrimary}"/></svg>`;
  let link = document.querySelector("link[rel='icon']");
  if (!link) {
    link = document.createElement("link");
    link.rel = "icon";
    document.head.appendChild(link);
  }
  link.type = "image/svg+xml";
  link.href = `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export const setPageTitle = (title) => {
  document.title = title ? `${title} · ${BRAND.name}` : BRAND.name;
};

/** Series color token for charts/avatars by index or stable string hash. */
export function seriesColor(key) {
  const index = typeof key === "number" ? key : Array.from(key).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return `var(--series-${index % BRAND.series.length})`;
}

/** CSS color token for a status tone ("success", "danger", …). */
export const toneColor = (tone) => `var(--color-${tone})`;
