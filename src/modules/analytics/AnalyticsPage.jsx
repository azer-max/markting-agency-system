import { NavLink } from "react-router-dom";
import { ANALYTICS_VIEWS, NAVIGATION } from "@/config/navigation";
import { usePermissions } from "@/hooks/useCurrentUser";
import { PageHeader } from "@/components/ui/PageHeader/PageHeader";
import { EmptyState } from "@/components/ui/States/States";
import { AgencyAnalytics } from "./views/AgencyAnalytics/AgencyAnalytics";
import { ClientAnalytics } from "./views/ClientAnalytics/ClientAnalytics";
import { ProfitabilityAnalytics } from "./views/ProfitabilityAnalytics/ProfitabilityAnalytics";
import { ProjectAnalytics } from "./views/ProjectAnalytics/ProjectAnalytics";
import { TeamAnalytics } from "./views/TeamAnalytics/TeamAnalytics";
import "@/components/ui/Tabs/Tabs.css";

const VIEWS = { agency: AgencyAnalytics, projects: ProjectAnalytics, clients: ClientAnalytics, team: TeamAnalytics, profitability: ProfitabilityAnalytics };
const NAV_PERMISSIONS = new Map(NAVIGATION.flatMap((g) => g.items).map((i) => [i.path, i.anyOf]));

export default function AnalyticsPage({ view }) {
  const { canAny } = usePermissions();
  const meta = ANALYTICS_VIEWS[view];
  const View = VIEWS[view];
  const tabs = Object.entries(ANALYTICS_VIEWS).filter(([key]) => canAny(NAV_PERMISSIONS.get(`/analytics/${key}`) ?? []));

  if (!meta || !View) return <EmptyState title="Unknown report" description="Pick a report from the Analytics section." />;

  return (
    <div className="page">
      <PageHeader title={meta.title} description="Live figures computed from tasks, time entries, invoices, payments and expenses" />
      <nav className="tabs tabs--underline" aria-label="Analytics reports">
        {tabs.map(([key, v]) => (
          <NavLink key={key} to={`/analytics/${key}`} className={({ isActive }) => (isActive ? "tabs__tab is-active" : "tabs__tab")}>
            <v.icon size={14} aria-hidden /> {v.title.replace(" analytics", "")}
          </NavLink>
        ))}
      </nav>
      <View />
    </div>
  );
}
