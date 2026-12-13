import { useEffect, useRef, useState } from "react";
import { cx } from "@/utils/classNames";
import "./Menu.css";

/** Lightweight accessible dropdown menu. */
export function Menu({ trigger, items, align = "start", label }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (!ref.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="menu" ref={ref}>
      {trigger({ onClick: () => setOpen((o) => !o), "aria-expanded": open, "aria-haspopup": "menu" })}
      {open && (
        <div role="menu" aria-label={label} className={cx("menu__list", `menu__list--${align}`)}>
          {items.map(({ key, label: itemLabel, icon: Icon, onSelect, disabled, danger, active, hint }) => (
            <button
              key={key}
              role="menuitem"
              type="button"
              disabled={disabled}
              className={cx("menu__item", danger && "menu__item--danger", active && "is-active")}
              onClick={() => {
                setOpen(false);
                onSelect();
              }}
            >
              {Icon && <Icon size={14} aria-hidden />}
              <span className="menu__label">{itemLabel}</span>
              {hint && <span className="menu__hint">{hint}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
