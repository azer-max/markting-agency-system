import { useMemo } from "react";
import { AlertTriangle, Briefcase, Building2, Clock, Flame, Gauge, Percent, Receipt, Repeat, TrendingUp } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { useAgencyFinancials } from "@/hooks/useBusinessInsights";
import { useCollection } from "@/hooks/useData";
import { usePermissions } from "@/hooks/useCurrentUser";
import { useCapacityMap } from "@/hooks/useInsights";
import { useNow } from "@/hooks/useNow";
import { evaluateSla, isTaskOpen } from "@/services/engines";
import { formatCompactMoney, formatPercent } from "@/utils/format";
import { MetricCard, MetricGrid } from "@/components/metrics/MetricCard/MetricCard";
import { TaskList } from "@/components/tasks/TaskList/TaskList";
import { Panel } from "@/components/ui/Panel/Panel";
import { AgencyAlerts } from "../../components/AgencyAlerts/AgencyAlerts";
import { EmergencyRail } from "@/components/tasks/EmergencyRail/EmergencyRail";
import { ClientProfitabilityPanel } from "../../components/FinancePanels/ClientProfitabilityPanel";
import { ReceivablesPanel } from "../../components/FinancePanels/ReceivablesPanel";
import { RevenuePanel } from "@/components/finance/RevenuePanel/RevenuePanel";
import { PerformancePanel } from "../../components/PerformancePanel/PerformancePanel";
import { ProjectHealthPanel } from "../../components/ProjectHealthPanel/ProjectHealthPanel";
import { TeamCapacityPanel } from "../../components/TeamCapacityPanel/TeamCapacityPanel";

/** Owner view: business + financial health of the whole agency. */
export function ExecutiveDashboard() {
  const { can } = usePermissions();
  const fin = useAgencyFinancials();
  const clients = useCollection("clients");
  const projects = useCollection("projects");
  const tasks = useCollection("tasks");
  const capacity = useCapacityMap();
  const now = useNow();

  const ops = useMemo(() => {
    const open = tasks.filter(isTaskOpen);
    const states = open.map((t) => ({ t, s: evaluateSla(t, now).state }));
    const snaps = Array.from(capacity.values()).filter((s) => !s.onLeave);
    const booked = snaps.reduce((a, s) => a + s.today.booked, 0);
    const cap = snaps.reduce((a, s) => a + s.today.capacity, 0);
    return {
      overdue: states.filter((x) => x.s === "OVERDUE").map((x) => x.t),
      emergencies: states.filter((x) => x.s === "EMERGENCY" || x.t.isEmergency).map((x) => x.t),
      utilization: cap ? booked / cap : 0,
    };
  }, [tasks, capacity, now]);

  const showFinance = can(P.FINANCE_PROFITABILITY);
  const mrrTrend = fin.monthly.map((m) => m.invoiced);

  return (
    <div className="page">
      <MetricGrid columns={5}>
        {showFinance && <MetricCard label="MRR" value={formatCompactMoney(fin.mrr)} icon={Repeat} hint="Active retainers" to="/clients" />}
        {showFinance && (
          <MetricCard
            label="Revenue (month)"
            value={formatCompactMoney(fin.revenueThisMonth)}
            icon={TrendingUp}
            trend={mrrTrend}
            hint={`${formatCompactMoney(fin.collectedThisMonth)} collected`}
            to="/analytics/agency"
          />
        )}
        {showFinance && (
          <MetricCard
            label="Unpaid invoices"
            value={formatCompactMoney(fin.receivables.total)}
            icon={Receipt}
            tone={fin.receivables.d1_30 + fin.receivables.d31_60 + fin.receivables.d60plus > 0 ? "danger" : "primary"}
            hint={`${formatCompactMoney(fin.receivables.total - fin.receivables.current)} overdue`}
            to="/invoices"
            alert={fin.receivables.d60plus > 0}
          />
        )}
        {showFinance && (
          <MetricCard
            label="Gross profit (90d)"
            value={formatCompactMoney(fin.grossProfit90)}
            icon={TrendingUp}
            tone="success"
            hint={`${Math.round(fin.grossMarginPct)}% gross margin`}
            to="/analytics/profitability"
          />
        )}
        {showFinance && (
          <MetricCard
            label="Net margin (90d)"
            value={`${Math.round(fin.netMarginPct)}%`}
            icon={Percent}
            tone={fin.netMarginPct < 10 ? "warning" : "success"}
            hint="After payroll & overhead"
            to="/analytics/profitability"
          />
        )}
        <MetricCard
          label="Active clients"
          value={clients.filter((c) => c.status === "ACTIVE").length}
          icon={Building2}
          hint={`${clients.filter((c) => c.status === "ONBOARDING").length} onboarding`}
          to="/clients"
        />
        <MetricCard
          label="Active projects"
          value={projects.filter((p) => p.status === "ACTIVE").length}
          icon={Briefcase}
          hint={`${projects.filter((p) => p.status === "PLANNING").length} in planning`}
          to="/projects"
        />
        <MetricCard
          label="Agency capacity"
          value={formatPercent(ops.utilization)}
          icon={Gauge}
          tone={ops.utilization > 1 ? "danger" : ops.utilization > 0.85 ? "warning" : "success"}
          hint="Booked today"
          to="/team?view=capacity"
        />
        <MetricCard
          label="Overdue tasks"
          value={ops.overdue.length}
          icon={Clock}
          tone={ops.overdue.length ? "danger" : "success"}
          to="/tasks?view=overdue"
          alert={ops.overdue.length > 0}
        />
        <MetricCard
          label="Emergency tasks"
          value={ops.emergencies.length}
          icon={Flame}
          tone={ops.emergencies.length ? "emergency" : "success"}
          to="/tasks?view=emergency"
          alert={ops.emergencies.length > 0}
        />
      </MetricGrid>

      <EmergencyRail tasks={tasks} title="Requires immediate attention" />

      <div className="layout-grid">
        <div className="span-8 stack">
          <ProjectHealthPanel />
          {showFinance && <RevenuePanel monthly={fin.monthly} />}
          <Panel title="Overdue work" icon={AlertTriangle} flush link={{ to: "/tasks?view=overdue", label: "All overdue" }}>
            <TaskList tasks={ops.overdue} limit={6} emptyTitle="Nothing overdue" />
          </Panel>
          {showFinance && <ClientProfitabilityPanel />}
        </div>
        <div className="span-4 stack">
          <AgencyAlerts />
          <TeamCapacityPanel limit={8} />
          {showFinance && <ReceivablesPanel aging={fin.receivables} />}
          <PerformancePanel />
        </div>
      </div>
    </div>
  );
}
