import { seriesColor } from "@/lib/theme";
import { cx } from "@/utils/classNames";
import { initials } from "@/utils/format";
import "./Avatar.css";

export function Avatar({ name, id, size = "sm", status, className }) {
  return (
    <span className={cx("avatar", `avatar--${size}`, className)} style={{ ["--avatar-color"]: seriesColor(id ?? name) }} title={name}>
      <span aria-hidden>{initials(name)}</span>
      <span className="visually-hidden">{name}</span>
      {status && <span className={cx("avatar__status", `avatar__status--${status}`)} aria-hidden />}
    </span>
  );
}

export function AvatarStack({ people, max = 4, size = "xs" }) {
  const visible = people.slice(0, max);
  const rest = people.length - visible.length;
  return (
    <span className="avatar-stack">
      {visible.map((p) => (
        <Avatar key={p.id} id={p.id} name={p.name} size={size} />
      ))}
      {rest > 0 && <span className={cx("avatar", `avatar--${size}`, "avatar--more")}>+{rest}</span>}
    </span>
  );
}

/** Avatar + name + optional secondary line, used in tables and lists. */
export function PersonLabel({ id, name, subtitle, size = "sm" }) {
  return (
    <span className="person-label">
      <Avatar id={id} name={name} size={size} />
      <span className="person-label__text">
        <span className="person-label__name truncate">{name}</span>
        {subtitle && <span className="person-label__sub truncate">{subtitle}</span>}
      </span>
    </span>
  );
}
