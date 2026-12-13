import { useMemo } from "react";
import { Banknote, PiggyBank, Receipt, TrendingUp } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { seriesColor } from "@/lib/theme";
import { useClientProfitabilityMap } from "@/hooks/useBusinessInsights";
import { usePermissions } from "@/hooks/useCurrentUser";
import { useInvoiceSummaries } from "@/hooks/useInsights";
import { useNow } from "@/hooks/useNow";
import { countsTowardBalance, isLowMargin } from "@/services/engines";
import { inBucket, monthBuckets } from "@/utils/buckets";
import { formatHours } from "@/utils/date";
import { formatCompactMoney, formatMoney } from "@/utils/format";
import { BarChart } from "@/components/charts/BarChart/BarChart";
import { MetricCard, MetricGrid } from "@/components/metrics/MetricCard/MetricCard";
import { Badge } from "@/components/ui/Badge/Badge";
import { DefinitionList, Panel } from "@/components/ui/Panel/Panel";

/** Commercial report for a single client: billing history and (if permitted) profitability. */
export function ClientReports({ client, invoices, payments }) {
  const { can } = usePermissions();
  const summaries = useInvoiceSummaries();
  const profit = useClientProfitabilityMap().get(client.id);
  const now = useNow();

  const billing = useMemo(() => {
    const invoiced = invoices.filter((i) => i.status !== "CANCELLED" && i.status !== "DRAFT").reduce((acc, i) => acc + (summaries.get(i.id)?.total ?? 0), 0);
    const counted = payments.filter(countsTowardBalance);
    const collected = counted.reduce((acc, p) => acc + p.amount, 0);
    const outstanding = invoices.reduce((acc, i) => acc + (summaries.get(i.id)?.balance ?? 0), 0);
    const monthly = monthBuckets(now, 6).map((b) => ({
      label: b.label,
      values: {
        invoiced: invoices.filter((i) => i.status !== "CANCELLED" && i.status !== "DRAFT" && inBucket(i.issueDate, b)).reduce((acc, i) => acc + (summaries.get(i.id)?.total ?? 0), 0),
        collected: counted.filter((p) => inBucket(p.receivedAt, b)).reduce((acc, p) => acc + p.amount, 0),
      },
    }));
    return { invoiced, collected, outstanding, monthly };
  }, [invoices, payments, summaries, now]);

  return (
    <div className="stack">
      {can(P.INVOICES_VIEW) && (
        <>
          <MetricGrid columns={4}>
            <MetricCard label="Total invoiced" value={formatCompactMoney(billing.invoiced)} icon={Receipt} />
            <MetricCard label="Collected" value={formatCompactMoney(billing.collected)} icon={Banknote} tone="success" />
            <MetricCard label="Outstanding" value={formatCompactMoney(billing.outstanding)} icon={PiggyBank} tone={billing.outstanding ? "warning" : "success"} />
            <MetricCard label="Monthly retainer" value={client.monthlyRetainer ? formatCompactMoney(client.monthlyRetainer) : "—"} icon={TrendingUp} tone="violet" />
          </MetricGrid>
          <Panel title="Billing history" subtitle="Invoiced vs collected · last 6 months">
            <BarChart
              formatValue={formatCompactMoney}
              data={billing.monthly}
              series={[
                { key: "invoiced", label: "Invoiced", color: seriesColor(0) },
                { key: "collected", label: "Collected", color: seriesColor(1) },
              ]}
            />
          </Panel>
        </>
      )}
      {can(P.FINANCE_PROFITABILITY) && profit && (
        <Panel title="Profitability · last 90 days" actions={isLowMargin(profit) ? <Badge tone="warning">Low margin</Badge> : <Badge tone="success">Healthy margin</Badge>}>
          <DefinitionList
            columns={3}
            items={[
              { label: "Revenue", value: formatMoney(profit.revenue) },
              { label: "Employee cost", value: formatMoney(profit.employeeCost) },
              { label: "Direct expenses", value: formatMoney(profit.directExpenses) },
              { label: "Gross profit", value: formatMoney(profit.grossProfit) },
              { label: "Gross margin", value: profit.revenue ? `${profit.marginPct.toFixed(1)}%` : "—" },
              { label: "Hours logged", value: formatHours(profit.hours) },
            ]}
          />
        </Panel>
      )}
    </div>
  );
}
