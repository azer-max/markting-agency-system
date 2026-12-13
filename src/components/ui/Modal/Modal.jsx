import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cx } from "@/utils/classNames";
import { IconButton } from "../Button/Button";
import "./Modal.css";

export function useEscape(active, onEscape) {
  useEffect(() => {
    if (!active) return;
    const handler = (e) => {
      if (e.key === "Escape") onEscape();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [active, onEscape]);
}

export function Modal({ open, onClose, title, description, children, footer, size = "md", tone = "default" }) {
  const dialogRef = useRef(null);
  useEscape(open, onClose);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement;
    const first = dialogRef.current?.querySelector("input, select, textarea, button:not([aria-label='Close'])");
    first?.focus();
    return () => previous?.focus();
  }, [open]);

  if (!open) return null;
  return createPortal(
    <div className="modal-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : undefined} className={cx("modal", `modal--${size}`, `modal--${tone}`)}>
        <header className="modal__header">
          <div>
            <h2 className="modal__title">{title}</h2>
            {description && <p className="modal__description">{description}</p>}
          </div>
          <IconButton icon={X} label="Close" size="sm" onClick={onClose} />
        </header>
        <div className="modal__body">{children}</div>
        {footer && <footer className="modal__footer">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}
