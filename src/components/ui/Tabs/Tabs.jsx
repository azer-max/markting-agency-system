import { cx } from "@/utils/classNames";
import "./Tabs.css";

export function Tabs({ items, value, onChange, variant = "underline", ariaLabel }) {
  return (
    <div role="tablist" aria-label={ariaLabel} className={cx("tabs", `tabs--${variant}`)}>
      {items.map(({ key, label, icon: Icon, count }) => (
        <button key={key} role="tab" type="button" aria-selected={value === key} className={cx("tabs__tab", value === key && "is-active")} onClick={() => onChange(key)}>
          {Icon && <Icon size={14} aria-hidden />}
          <span>{label}</span>
          {count !== undefined && <span className="tabs__count">{count}</span>}
        </button>
      ))}
    </div>
  );
}
