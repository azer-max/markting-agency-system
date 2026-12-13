import { useId } from "react";
import { cx } from "@/utils/classNames";
import "./Field.css";

export function Field({ label, hint, error, required, children, className }) {
  const id = useId();
  return (
    <div className={cx("field", error && "field--error", className)}>
      <label htmlFor={id} className="field__label">
        {label}
        {required && (
          <span className="field__required" aria-hidden>
            {" "}
            *
          </span>
        )}
      </label>
      {children(id)}
      {error ? <p className="field__error">{error}</p> : hint ? <p className="field__hint">{hint}</p> : null}
    </div>
  );
}

export const Input = ({ className, ...props }) => <input className={cx("input", className)} {...props} />;

export const Select = ({ className, children, ...props }) => (
  <select className={cx("input", "input--select", className)} {...props}>
    {children}
  </select>
);

export const Textarea = ({ className, ...props }) => <textarea className={cx("input", "input--textarea", className)} {...props} />;

export function FormGrid({ children, columns = 2 }) {
  return <div className={cx("form-grid", `form-grid--${columns}`)}>{children}</div>;
}
