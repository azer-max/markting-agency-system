import { useMemo } from "react";
import { Banknote, PiggyBank, TrendingDown, TrendingUp } from "lucide-react";
import { useProjectProfitabilityMap } from "@/hooks/useBusinessInsights";
import { useCollection, useLookups } from "@/hooks/useData";
import { employeeHourlyCost, isLowMargin } from "@/services/engines";
import { EXPENSE_CATEGORY_LABELS } from "@/types";
import { formatHours, formatShortDate } from "@/utils/date";
import { formatMoney } from "@/utils/format";
import { MetricCard, MetricGrid } from "@/components/metrics/MetricCard/MetricCard";
import { DataTable } from "@/components/tables/DataTable/DataTable";
import { Badge } from "@/components/ui/Badge/Badge";
import { Panel } from "@/components/ui/Panel/Panel";
import { ProgressBar } from "@/components/ui/Progress/Progress";

/** Revenue − employee cost − direct expenses = gross profit, with cost breakdowns. */
export function ProjectProfitability({ project }) {
  const profit = useProjectProfitabilityMap().get(project.id);
  const timeEntries = useCollection("timeEntries");
  const expenses = useCollection("expenses");
  const { employee } = useLookups();

  const breakdown = useMemo(() => {
    const byEmployee = new Map();
    timeEntries
      .filter((te) => te.projectId === project.id)
      .forEach((te) => {
        const e = employee.get(te.employeeId);
        if (!e) return;
        const row = byEmployee.get(e.id) ?? { employee: e, hours: 0, cost: 0 };
        row.hours += te.hours;
        row.cost += te.hours * employeeHourlyCost(e);
        byEmployee.set(e.id, row);
      });
    return {
      people: Array.from(byEmployee.values()),
      expenses: expenses.filter((x) => x.projectId === project.id),
    };
  }, [timeEntries, expenses, employee, project.id]);

  if (!profit) return null;
  const actualCost = profit.totalCost;
  const budgetUse = project.budget ? actualCost / project.budget : 0;

  return (
    <div className="stack">
      <MetricGrid columns={4}>
        <MetricCard label="Revenue" value={formatMoney(profit.revenue)} icon={Banknote} />
        <MetricCard label="Actual cost" value={formatMoney(actualCost)} icon={TrendingDown} tone="orange" hint={`Estimated ${formatMoney(project.estimatedCost)}`} />
        <MetricCard label="Gross profit" value={formatMoney(profit.grossProfit)} icon={PiggyBank} tone={profit.grossProfit >= 0 ? "success" : "danger"} />
        <MetricCard label="Gross margin" value={`${profit.marginPct.toFixed(1)}%`} icon={TrendingUp} tone={isLowMargin(profit) ? "warning" : "success"} alert={isLowMargin(profit)} hint={isLowMargin(profit) ? "Below target margin" : "Within target"} />
      </MetricGrid>
      <Panel title="Budget consumption" actions={budgetUse > 0.9 ? <Badge tone="danger">Over 90% used</Badge> : null}>
        <ProgressBar value={budgetUse} label={`${formatMoney(actualCost)} of ${formatMoney(project.budget)}`} tone={budgetUse > 0.9 ? "danger" : budgetUse > 0.7 ? "warning" : "success"} />
      </Panel>
      <div className="layout-grid">
        <div className="span-7">
          <Panel flush title="Employee cost" subtitle={`${formatHours(profit.hours)} logged · loaded hourly cost`}>
            <DataTable
              rows={breakdown.people}
              getRowId={(r) => r.employee.id}
              caption="Employee cost"
              emptyTitle="No time logged yet"
              initialSort={{ key: "cost", dir: "desc" }}
              columns={[
                { key: "name", header: "Employee", primary: true, sortValue: (r) => r.employee.name, render: (r) => r.employee.name },
                { key: "hours", header: "Hours", align: "right", sortValue: (r) => r.hours, render: (r) => <span className="mono">{formatHours(r.hours)}</span> },
                { key: "cost", header: "Cost", align: "right", sortValue: (r) => r.cost, render: (r) => <span className="mono">{formatMoney(r.cost)}</span> },
              ]}
            />
          </Panel>
        </div>
        <div className="span-5">
          <Panel flush title="Direct expenses" subtitle={formatMoney(profit.directExpenses)}>
            <DataTable
              rows={breakdown.expenses}
              getRowId={(x) => x.id}
              caption="Direct expenses"
              emptyTitle="No direct expenses"
              columns={[
                { key: "desc", header: "Expense", primary: true, render: (x) => x.description },
                { key: "cat", header: "Category", render: (x) => <span className="muted">{EXPENSE_CATEGORY_LABELS[x.category]}</span> },
                { key: "date", header: "Date", render: (x) => formatShortDate(x.date) },
                { key: "amount", header: "Amount", align: "right", render: (x) => <span className="mono">{formatMoney(x.amount)}</span> },
              ]}
            />
          </Panel>
        </div>
      </div>
    </div>
  );
}
