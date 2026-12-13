import { forwardRef } from "react";
import { Link } from "react-router-dom";
import { cx } from "@/utils/classNames";
import "./Button.css";

export const Button = forwardRef(function Button({ variant = "secondary", size = "md", icon: Icon, iconRight: IconRight, className, children, type = "button", ...rest }, ref) {
  return (
    <button ref={ref} type={type} className={cx("btn", `btn--${variant}`, `btn--${size}`, !children && "btn--icon-only", className)} {...rest}>
      {Icon && <Icon size={size === "sm" ? 14 : 15} aria-hidden />}
      {children && <span>{children}</span>}
      {IconRight && <IconRight size={size === "sm" ? 14 : 15} aria-hidden />}
    </button>
  );
});

export const IconButton = forwardRef(function IconButton({ icon: Icon, label, size = "md", badge, className, type = "button", ...rest }, ref) {
  return (
    <button ref={ref} type={type} aria-label={label} title={label} className={cx("icon-btn", `icon-btn--${size}`, className)} {...rest}>
      <Icon size={size === "sm" ? 14 : 17} aria-hidden />
      {badge ? <span className="icon-btn__badge">{badge > 99 ? "99+" : badge}</span> : null}
    </button>
  );
});

/** Router link styled as a button, for navigation actions. */
export function ButtonLink({ to, variant = "secondary", size = "md", icon: Icon, className, children, ...rest }) {
  return (
    <Link to={to} className={cx("btn", `btn--${variant}`, `btn--${size}`, className)} {...rest}>
      {Icon && <Icon size={size === "sm" ? 14 : 15} aria-hidden />}
      <span>{children}</span>
    </Link>
  );
}
