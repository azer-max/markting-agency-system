import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, CircleDollarSign, Percent, TrendingUp } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { SYSTEM_CONFIG } from "@/config/system";
import { useAgencyFinancials, useProjectProfitabilityMap } from "@/hooks/useBusinessInsights";
import { useCollection, useLookups } from "@/hooks/useData";
import { usePermissions } from "@/hooks/useCurrentUser";
import { seriesColor } from "@/lib/theme";
import { isLowMargin } from "@/services/engines";
import { formatHours } from "@/utils/date";
import { formatCompactMoney } from "@/utils/format";
import { DonutChart } from "@/components/charts/DonutChart/DonutChart";
import { MetricCard, MetricGrid } from "@/components/metrics/MetricCard/MetricCard";
import { DataTable } from "@/components/tables/DataTable/DataTable";
import { Badge } from "@/components/ui/Badge/Badge";
import { Panel } from "@/components/ui/Panel/Panel";
import { AccessDenied } from "@/components/ui/States/States";

/** Revenue − employee cost − direct expenses = gross profit, per project; low margins flagged from config. */
export function ProfitabilityAnalytics() {
  const { can } = usePermissions();
  const navigate = useNavigate();
  const projects = useCollection("projects");
  const profit = useProjectProfitabilityMap();
  const fin = useAgencyFinancials();
  const { client } = useLookups();

  const rows = useMemo(() => projects.filter((p) => !p.deletedAt && profit.get(p.id)?.revenue > 0).map((p) => ({ project: p, ...profit.get(p.id) })), [projects, profit]);
  if (!can(P.FINANCE_PROFITABILITY)) return <AccessDenied />;

  const sum = (key) => rows.reduce((a, r) => a + r[key], 0);
  const revenue = sum("revenue");
  const gross = sum("grossProfit");
  const low = rows.filter(isLowMargin);

  return (
    <div className="stack">
      <div className="layout-grid">
        <div className="span-8">
          <MetricGrid columns={4}>
            <MetricCard label="Project revenue" value={formatCompactMoney(revenue)} icon={CircleDollarSign} />
            <MetricCard label="Gross profit" value={formatCompactMoney(gross)} icon={TrendingUp} tone="success" />
            <MetricCard
              label="Gross margin"
              value={`${revenue ? Math.round((gross / revenue) * 100) : 0}%`}
              icon={Percent}
              tone="violet"
              hint={`Agency net margin (90d) ${Math.round(fin.netMarginPct)}%`}
            />
            <MetricCard
              label="Low-margin projects"
              value={low.length}
              icon={AlertTriangle}
              tone={low.length ? "danger" : "success"}
              alert={low.length > 0}
              hint={`Below ${SYSTEM_CONFIG.finance.lowMarginThresholdPct}%`}
            />
          </MetricGrid>
        </div>
        <Panel className="span-4" title="Where project revenue goes">
          <DonutChart
            size={130}
            formatValue={formatCompactMoney}
            slices={[
              { label: "Employee cost", value: sum("employeeCost"), color: seriesColor(0) },
              { label: "Direct expenses", value: sum("directExpenses"), color: seriesColor(5) },
              { label: "Gross profit", value: Math.max(gross, 0), color: seriesColor(1) },
            ]}
          />
        </Panel>
      </div>
      <Panel flush title="Project profitability" subtitle="Sorted by margin, lowest first">
        <DataTable
          rows={rows}
          getRowId={(r) => r.project.id}
          onRowClick={(r) => navigate(`/projects/${r.project.id}?tab=profitability`)}
          caption="Project profitability"
          initialSort={{ key: "margin", dir: "asc" }}
          rowTone={(r) => (isLowMargin(r) ? "danger" : undefined)}
          columns={[
            {
              key: "name",
              header: "Project",
              primary: true,
              sortValue: (r) => r.project.name,
              render: (r) => (
                <span>
                  <strong>{r.project.name}</strong> <span className="subtle">· {client.get(r.project.clientId)?.companyName}</span>
                </span>
              ),
            },
            { key: "revenue", header: "Revenue", align: "right", sortValue: (r) => r.revenue, render: (r) => <span className="mono">{formatCompactMoney(r.revenue)}</span> },
            {
              key: "labour",
              header: "Employee cost",
              align: "right",
              sortValue: (r) => r.employeeCost,
              render: (r) => <span className="mono">{formatCompactMoney(r.employeeCost)}</span>,
            },
            {
              key: "direct",
              header: "Direct expenses",
              align: "right",
              hideOnMobile: true,
              sortValue: (r) => r.directExpenses,
              render: (r) => <span className="mono">{formatCompactMoney(r.directExpenses)}</span>,
            },
            {
              key: "gross",
              header: "Gross profit",
              align: "right",
              sortValue: (r) => r.grossProfit,
              render: (r) => <span className={r.grossProfit < 0 ? "mono text-danger" : "mono"}>{formatCompactMoney(r.grossProfit)}</span>,
            },
            { key: "hours", header: "Hours", align: "right", hideOnMobile: true, sortValue: (r) => r.hours, render: (r) => <span className="mono">{formatHours(r.hours)}</span> },
            {
              key: "margin",
              header: "Margin",
              align: "right",
              sortValue: (r) => r.marginPct,
              render: (r) => (isLowMargin(r) ? <Badge tone="danger">{Math.round(r.marginPct)}%</Badge> : <span className="mono">{Math.round(r.marginPct)}%</span>),
            },
          ]}
        />
      </Panel>
    </div>
  );
}
