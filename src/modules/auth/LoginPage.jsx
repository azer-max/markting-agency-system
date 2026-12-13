import { useEffect, useMemo } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { BRAND } from "@/config/brand";
import { ROLES, ROLE_KEYS } from "@/config/roles";
import { SYSTEM_CONFIG } from "@/config/system";
import { useCollection } from "@/hooks/useData";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { session } from "@/lib/session";
import { setPageTitle } from "@/lib/theme";
import { BrandMark } from "@/components/brand/BrandMark/BrandMark";
import { Avatar } from "@/components/ui/Avatar/Avatar";
import "./LoginPage.css";

/** Demo sign-in: pick a seeded employee to experience their role-specific workspace. */
export default function LoginPage() {
  const user = useCurrentUser();
  const employees = useCollection("employees");
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from ?? "/";
  useEffect(() => setPageTitle("Sign in"), []);

  const byRole = useMemo(() => ROLE_KEYS.map((role) => ({ role, people: employees.filter((e) => e.role === role) })).filter((g) => g.people.length), [employees]);

  if (user) return <Navigate to={from} replace />;

  return (
    <div className="login">
      <section className="login__intro">
        <BrandMark />
        <h1 className="login__title">{BRAND.tagline}</h1>
        <p className="login__description">
          {BRAND.description} Signed in as {SYSTEM_CONFIG.organizationName}. Choose a team member to see the workspace, dashboard and permissions of their role.
        </p>
        <p className="login__security">
          <ShieldCheck size={14} aria-hidden /> Production auth uses hashed passwords, short-lived JWT access tokens and RBAC permission guards on every API call.
        </p>
      </section>

      <section className="login__accounts" aria-label="Demo accounts">
        {byRole.map(({ role, people }) => (
          <div key={role} className="login__group">
            <h2 className="login__role">
              {ROLES[role].label}
              <span>{ROLES[role].description}</span>
            </h2>
            <div className="login__people">
              {people.map((e) => (
                <button
                  key={e.id}
                  type="button"
                  className="login__person"
                  onClick={() => {
                    session.signIn(e.id);
                    navigate(from, { replace: true });
                  }}
                >
                  <Avatar id={e.id} name={e.name} size="md" status={e.status === "ON_LEAVE" ? "leave" : null} />
                  <span className="login__person-text">
                    <strong>{e.name}</strong>
                    <span className="subtle">{e.title}</span>
                  </span>
                  <ArrowRight size={14} className="login__arrow" aria-hidden />
                </button>
              ))}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
