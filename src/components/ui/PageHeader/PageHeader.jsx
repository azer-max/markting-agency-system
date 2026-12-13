import { useEffect } from "react";
import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { setPageTitle } from "@/lib/theme";
import "./PageHeader.css";

/** Page title bar. Also sets the document title from the central brand config. */
export function PageHeader({ title, description, breadcrumbs, actions, meta }) {
  useEffect(() => setPageTitle(title), [title]);
  return (
    <header className="page-header">
      <div className="page-header__main">
        {breadcrumbs && (
          <nav className="page-header__crumbs" aria-label="Breadcrumb">
            {breadcrumbs.map((crumb, i) => (
              <span key={crumb.label} className="page-header__crumb">
                {crumb.to ? <Link to={crumb.to}>{crumb.label}</Link> : <span>{crumb.label}</span>}
                {i < breadcrumbs.length - 1 && <ChevronRight size={12} aria-hidden />}
              </span>
            ))}
          </nav>
        )}
        <div className="page-header__title-row">
          <h1 className="page-header__title">{title}</h1>
          {meta}
        </div>
        {description && <p className="page-header__description">{description}</p>}
      </div>
      {actions && <div className="page-header__actions">{actions}</div>}
    </header>
  );
}
