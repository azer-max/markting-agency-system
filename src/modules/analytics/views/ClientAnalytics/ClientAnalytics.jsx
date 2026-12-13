import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Building2, RotateCcw, Timer } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { CLIENT_STATUSES } from "@/config/statuses";
import { useClientProfitabilityMap } from "@/hooks/useBusinessInsights";
import { useCollection } from "@/hooks/useData";
import { usePermissions } from "@/hooks/useCurrentUser";
import { useInvoiceSummaries } from "@/hooks/useInsights";
import { seriesColor } from "@/lib/theme";
import { isTaskOpen } from "@/services/engines";
import { formatHours } from "@/utils/date";
import { formatCompactMoney } from "@/utils/format";
import { BarChart } from "@/components/charts/BarChart/BarChart";
import { StatusBadge } from "@/components/indicators/StatusBadge/StatusBadge";
import { MetricCard, MetricGrid } from "@/components/metrics/MetricCard/MetricCard";
import { DataTable } from "@/components/tables/DataTable/DataTable";
import { Panel } from "@/components/ui/Panel/Panel";

/** Workload and quality per client; revenue, balance and margin only with finance permissions. */
export function ClientAnalytics() {
  const { can } = usePermissions();
  const navigate = useNavigate();
  const clients = useCollection("clients");
  const tasks = useCollection("tasks");
  const projects = useCollection("projects");
  const timeEntries = useCollection("timeEntries");
  const invoices = useCollection("invoices");
  const summaries = useInvoiceSummaries();
  const profit = useClientProfitabilityMap();
  const showMoney = can(P.INVOICES_VIEW);
  const showMargin = can(P.FINANCE_PROFITABILITY);

  const rows = useMemo(() => {
    const taskClient = new Map(tasks.map((t) => [t.id, t.clientId]));
    const projectClient = new Map(projects.map((p) => [p.id, p.clientId]));
    const clientOf = (e) => taskClient.get(e.taskId) ?? projectClient.get(e.projectId);
    return clients
      .filter((c) => !c.deletedAt)
      .map((c) => {
        const mine = tasks.filter((t) => t.clientId === c.id && !t.deletedAt);
        return {
          client: c,
          open: mine.filter(isTaskOpen).length,
          avgRevisions: mine.length ? mine.reduce((a, t) => a + t.revisionCount, 0) / mine.length : 0,
          hours: timeEntries.filter((e) => clientOf(e) === c.id).reduce((a, e) => a + e.hours, 0),
          balance: invoices.filter((i) => i.clientId === c.id).reduce((a, i) => a + (summaries.get(i.id)?.balance ?? 0), 0),
          profit: profit.get(c.id),
        };
      });
  }, [clients, tasks, projects, timeEntries, invoices, summaries, profit]);
  const top = [...rows].sort((a, b) => (showMoney ? (b.profit?.revenue ?? 0) - (a.profit?.revenue ?? 0) : b.hours - a.hours)).slice(0, 8);
  const avg = (pick) => (rows.length ? rows.reduce((a, r) => a + pick(r), 0) / rows.length : 0);

  return (
    <div className="stack">
      <MetricGrid columns={3}>
        <MetricCard label="Active clients" value={clients.filter((c) => c.status === "ACTIVE").length} icon={Building2} />
        <MetricCard label="Hours logged (all time)" value={formatHours(rows.reduce((a, r) => a + r.hours, 0))} icon={Timer} tone="violet" />
        <MetricCard label="Avg. revisions per task" value={avg((r) => r.avgRevisions).toFixed(2)} icon={RotateCcw} tone="warning" />
      </MetricGrid>
      <Panel title={showMoney ? "Revenue by client (90 days)" : "Hours by client"} subtitle="Top 8">
        <BarChart
          data={top.map((r) => ({
            label: r.client.companyName.split(" ")[0],
            values: showMoney ? { revenue: r.profit?.revenue ?? 0, cost: r.profit?.totalCost ?? 0 } : { hours: r.hours },
          }))}
          series={
            showMoney
              ? [{ key: "revenue", label: "Revenue", color: seriesColor(0) }, ...(showMargin ? [{ key: "cost", label: "Delivery cost", color: seriesColor(5) }] : [])]
              : [{ key: "hours", label: "Hours", color: seriesColor(0) }]
          }
          formatValue={showMoney ? formatCompactMoney : formatHours}
        />
      </Panel>
      <Panel flush>
        <DataTable
          rows={rows}
          getRowId={(r) => r.client.id}
          onRowClick={(r) => navigate(`/clients/${r.client.id}`)}
          caption="Client analytics"
          initialSort={{ key: showMoney ? "revenue" : "hours", dir: "desc" }}
          columns={[
            { key: "name", header: "Client", primary: true, sortValue: (r) => r.client.companyName, render: (r) => <strong>{r.client.companyName}</strong> },
            { key: "status", header: "Status", render: (r) => <StatusBadge map={CLIENT_STATUSES} value={r.client.status} /> },
            { key: "open", header: "Open tasks", align: "right", sortValue: (r) => r.open, render: (r) => r.open },
            { key: "rev", header: "Revisions / task", align: "right", sortValue: (r) => r.avgRevisions, render: (r) => r.avgRevisions.toFixed(1) },
            { key: "hours", header: "Hours", align: "right", hideOnMobile: true, sortValue: (r) => r.hours, render: (r) => <span className="mono">{formatHours(r.hours)}</span> },
            ...(showMoney
              ? [
                  {
                    key: "revenue",
                    header: "Revenue (90d)",
                    align: "right",
                    sortValue: (r) => r.profit?.revenue ?? 0,
                    render: (r) => <span className="mono">{formatCompactMoney(r.profit?.revenue ?? 0)}</span>,
                  },
                  {
                    key: "balance",
                    header: "Balance",
                    align: "right",
                    hideOnMobile: true,
                    sortValue: (r) => r.balance,
                    render: (r) => <span className={r.balance ? "mono text-warning" : "mono subtle"}>{formatCompactMoney(r.balance)}</span>,
                  },
                ]
              : []),
            ...(showMargin
              ? [
                  {
                    key: "margin",
                    header: "Margin",
                    align: "right",
                    sortValue: (r) => r.profit?.marginPct ?? 0,
                    render: (r) => (r.profit?.revenue ? `${Math.round(r.profit.marginPct)}%` : "—"),
                  },
                ]
              : []),
          ]}
        />
      </Panel>
    </div>
  );
}
