import { usePermissions, useRequiredUser } from "@/hooks/useCurrentUser";
import { useNow } from "@/hooks/useNow";
import { formatDate } from "@/utils/date";
import { PageHeader } from "@/components/ui/PageHeader/PageHeader";
import { AccountDesk } from "./dashboards/AccountDesk/AccountDesk";
import { ExecutiveDashboard } from "./dashboards/ExecutiveDashboard/ExecutiveDashboard";
import { OperationsDashboard } from "./dashboards/OperationsDashboard/OperationsDashboard";
import { PeopleDashboard } from "./dashboards/PeopleDashboard/PeopleDashboard";
import { ProducerDashboard } from "./dashboards/ProducerDashboard/ProducerDashboard";

const SUBTITLE = {
  executive: "Business, financial and delivery health of the agency",
  operations: "Delivery, blockers, workload and schedule risk",
  account: "Account Manager desk — client deliverables, approvals and follow-ups",
  content: "Your content work, briefs and deadlines",
  creative: "Your production queue, assets and deadlines",
  people: "People operations, payroll and cash",
  personal: "Your work and deadlines",
};

const greeting = (h) => (h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening");

/** Role-specific dashboard. The experience comes from the role config, never a hardcoded role check. */
export default function DashboardPage() {
  const user = useRequiredUser();
  const { role } = usePermissions();
  const now = useNow();
  const kind = role?.dashboard ?? "personal";

  return (
    <>
      <PageHeader title={`${greeting(now.getHours())}, ${user.name.split(" ")[0]}`} description={`${SUBTITLE[kind]} · ${formatDate(now)}`} />
      {kind === "executive" && <ExecutiveDashboard />}
      {kind === "operations" && <OperationsDashboard />}
      {kind === "account" && <AccountDesk />}
      {kind === "people" && <PeopleDashboard />}
      {(kind === "content" || kind === "creative" || kind === "personal") && <ProducerDashboard kind={kind} />}
    </>
  );
}
