import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { IconButton } from "../Button/Button";
import { useEscape } from "../Modal/Modal";
import "./Drawer.css";

export function Drawer({ open, onClose, children, label, side = "right", width = "lg" }) {
  useEscape(open, onClose);
  if (!open) return null;
  return createPortal(
    <div className="drawer-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside role="dialog" aria-modal="true" aria-label={label} className={`drawer drawer--${side} drawer--${width}`}>
        {children}
      </aside>
    </div>,
    document.body,
  );
}

/** Standard drawer content: eyebrow, title, badges, close button and a scrollable body. */
export function DrawerPanel({ eyebrow, title, badges, actions, onClose, children }) {
  return (
    <div className="drawer-panel">
      <header className="drawer-panel__header">
        <div className="drawer-panel__heading">
          {eyebrow && <span className="drawer-panel__eyebrow">{eyebrow}</span>}
          <h2>{title}</h2>
          {badges && <div className="drawer-panel__badges">{badges}</div>}
        </div>
        {actions}
        <IconButton icon={X} label="Close" onClick={onClose} />
      </header>
      <div className="drawer-panel__body">{children}</div>
    </div>
  );
}
