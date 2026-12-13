import { Link } from "react-router-dom";
import { cx } from "@/utils/classNames";
import "./Panel.css";

/** The standard dense content container used across every module. */
export function Panel({ title, subtitle, icon: Icon, actions, link, children, flush, tone = "default", className, id }) {
  return (
    <section className={cx("panel", tone === "emergency" && "panel--emergency", className)} aria-labelledby={id ? `${id}-title` : undefined}>
      {(title || actions || link) && (
        <header className="panel__header">
          <div className="panel__heading">
            {Icon && <Icon size={15} className="panel__icon" aria-hidden />}
            <div>
              {title && (
                <h2 className="panel__title" id={id ? `${id}-title` : undefined}>
                  {title}
                </h2>
              )}
              {subtitle && <p className="panel__subtitle">{subtitle}</p>}
            </div>
          </div>
          <div className="panel__actions">
            {actions}
            {link && (
              <Link to={link.to} className="panel__link">
                {link.label}
              </Link>
            )}
          </div>
        </header>
      )}
      <div className={cx("panel__body", flush && "panel__body--flush")}>{children}</div>
    </section>
  );
}

export function DefinitionList({ items, columns = 2 }) {
  return (
    <dl className={cx("deflist", `deflist--cols-${columns}`)}>
      {items.map((item, index) => (
        <div key={item.key ?? (typeof item.label === "string" ? item.label : index)} className="deflist__item">
          <dt>{item.label}</dt>
          <dd>{item.value ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}
