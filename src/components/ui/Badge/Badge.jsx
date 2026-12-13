import { cx } from "@/utils/classNames";
import "./Badge.css";

export function Badge({ tone = "neutral", children, dot, icon: Icon, variant = "soft", pulse, className, title }) {
  return (
    <span data-tone={tone} title={title} className={cx("badge", `badge--${variant}`, pulse && "badge--pulse", className)}>
      {dot && <span className="badge__dot" aria-hidden />}
      {Icon && <Icon size={12} aria-hidden />}
      {children}
    </span>
  );
}
