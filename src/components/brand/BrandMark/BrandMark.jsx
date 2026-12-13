import { BRAND } from "@/config/brand";
import "./BrandMark.css";

/** Logo lockup rendered from the brand config (no hard-coded name or colors). */
export function BrandMark({ showName = true, size = 28 }) {
  return (
    <span className="brand-mark">
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden className="brand-mark__icon">
        <rect width="32" height="32" rx="8" className="brand-mark__bg" />
        <path d="M9 22 16 9l7 13h-4.2L16 16.6 13.2 22Z" className="brand-mark__glyph" />
      </svg>
      {showName && (
        <span className="brand-mark__text">
          <span className="brand-mark__name">{BRAND.name}</span>
        </span>
      )}
    </span>
  );
}
