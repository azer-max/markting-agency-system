import { SYSTEM_CONFIG } from "@/config/system";

const currencyFormatter = new Intl.NumberFormat(SYSTEM_CONFIG.locale, {
  style: "currency",
  currency: SYSTEM_CONFIG.currency,
  maximumFractionDigits: 0,
});

const compactFormatter = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

export const formatMoney = (value) => currencyFormatter.format(Math.round(value));

export const formatCompactMoney = (value) => `${SYSTEM_CONFIG.currency} ${compactFormatter.format(value)}`;

export const formatNumber = (value) => new Intl.NumberFormat("en").format(Math.round(value));

/** Formats a ratio (0.64 → "64%"). */
export const formatPercent = (ratio, digits = 0) => `${(ratio * 100).toFixed(digits)}%`;

export const initials = (name) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

export const pluralize = (count, singular, plural = `${singular}s`) => `${count} ${count === 1 ? singular : plural}`;

export const formatFileSize = (kb) => (kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${Math.round(kb)} KB`);

export const sum = (values) => values.reduce((acc, value) => acc + value, 0);

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
