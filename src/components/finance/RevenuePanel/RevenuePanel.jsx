import { TrendingUp } from "lucide-react";
import { seriesColor } from "@/lib/theme";
import { formatCompactMoney } from "@/utils/format";
import { BarChart } from "@/components/charts/BarChart/BarChart";
import { Panel } from "@/components/ui/Panel/Panel";

export function RevenuePanel({ monthly }) {
  return (
    <Panel title="Revenue" subtitle="Invoiced vs collected vs expenses · last 6 months" icon={TrendingUp} link={{ to: "/analytics/agency", label: "Analytics" }}>
      <BarChart
        height={200}
        formatValue={formatCompactMoney}
        series={[
          { key: "invoiced", label: "Invoiced", color: seriesColor(0) },
          { key: "collected", label: "Collected", color: seriesColor(1) },
          { key: "expenses", label: "Expenses", color: seriesColor(5) },
        ]}
        data={monthly.map((m) => ({ label: m.label, values: { invoiced: m.invoiced, collected: m.collected, expenses: m.expenses } }))}
      />
    </Panel>
  );
}
