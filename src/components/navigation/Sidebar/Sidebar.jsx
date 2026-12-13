import { NavLink } from "react-router-dom";
import { NAVIGATION } from "@/config/navigation";
import { SYSTEM_CONFIG } from "@/config/system";
import { usePermissions } from "@/hooks/useCurrentUser";
import { useNavBadges } from "@/hooks/useNavBadges";
import { BrandMark } from "@/components/brand/BrandMark/BrandMark";
import { Avatar } from "@/components/ui/Avatar/Avatar";
import { cx } from "@/utils/classNames";
import "./Sidebar.css";

/** Role-aware navigation: items render only when the user holds a matching permission. */
export function Sidebar({ onNavigate }) {
  const { user, role, canAny } = usePermissions();
  const badges = useNavBadges();

  const groups = NAVIGATION.map((group) => ({ ...group, items: group.items.filter((item) => canAny(item.anyOf)) })).filter((g) => g.items.length);

  return (
    <nav className="sidebar" aria-label="Main navigation">
      <div className="sidebar__brand">
        <BrandMark />
      </div>
      <div className="sidebar__org">
        <span className="sidebar__org-name">{SYSTEM_CONFIG.organizationName}</span>
        <span className="sidebar__org-meta">
          {SYSTEM_CONFIG.defaultTimezone.replace("_", " ")} · {SYSTEM_CONFIG.currency}
        </span>
      </div>
      <div className="sidebar__scroll">
        {groups.map((group) => (
          <div key={group.label ?? "root"} className="sidebar__group">
            {group.label && <p className="sidebar__group-label">{group.label}</p>}
            <ul>
              {group.items.map(({ path, label, icon: Icon, badgeKey }) => {
                const count = badgeKey ? badges[badgeKey] : 0;
                return (
                  <li key={path}>
                    <NavLink to={path} end={path === "/"} onClick={onNavigate} className={({ isActive }) => cx("sidebar__link", isActive && "is-active")}>
                      <Icon size={15} aria-hidden />
                      <span className="sidebar__label">{label}</span>
                      {count > 0 && <span className={cx("sidebar__badge", (badgeKey === "invoices" || badgeKey === "approvals") && "sidebar__badge--alert")}>{count}</span>}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      {user && (
        <div className="sidebar__user">
          <Avatar id={user.id} name={user.name} size="md" status="online" />
          <div className="sidebar__user-text">
            <span className="truncate">{user.name}</span>
            <span className="sidebar__user-role truncate">{role?.label}</span>
          </div>
        </div>
      )}
    </nav>
  );
}
