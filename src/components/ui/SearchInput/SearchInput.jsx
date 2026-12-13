import { Search, X } from "lucide-react";
import { cx } from "@/utils/classNames";
import "./SearchInput.css";

export function SearchInput({ value, onChange, placeholder = "Search…", label, className }) {
  return (
    <div className={cx("search-input", className)}>
      <Search size={14} aria-hidden className="search-input__icon" />
      <input type="search" className="input" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={label ?? placeholder} />
      {value && (
        <button type="button" className="search-input__clear" onClick={() => onChange("")} aria-label="Clear search">
          <X size={12} />
        </button>
      )}
    </div>
  );
}
