import { useMemo } from "react";
import { Link } from "react-router-dom";
import { PieChart } from "lucide-react";
import { SYSTEM_CONFIG } from "@/config/system";
import { useClientProfitabilityMap } from "@/hooks/useBusinessInsights";
import { useCollection } from "@/hooks/useData";
import { isLowMargin } from "@/services/engines";
import { formatCompactMoney } from "@/utils/format";
import { Panel } from "@/components/ui/Panel/Panel";
import { ProgressBar } from "@/components/ui/Progress/Progress";
import "./FinancePanels.css";

export function ClientProfitabilityPanel({ limit = 6 }) {
  const clients = useCollection("clients");
  const profit = useClientProfitabilityMap();
  const rows = useMemo(
    () =>
      clients
        .map((c) => ({ c, r: profit.get(c.id) }))
        .filter((x) => x.r && x.r.revenue > 0)
        .sort((a, b) => b.r.grossProfit - a.r.grossProfit),
    [clients, profit],
  );

  return (
    <Panel
      title="Client profitability"
      subtitle="Trailing 90 days · revenue − labor − direct costs"
      icon={PieChart}
      flush
      link={{ to: "/analytics/profitability", label: "Details" }}
    >
      <table className="profit-table">
        <thead>
          <tr>
            <th>Client</th>
            <th className="num">Revenue</th>
            <th className="num">Profit</th>
            <th>Margin</th>
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, limit).map(({ c, r }) => (
            <tr key={c.id}>
              <td>
                <Link to={`/clients/${c.id}`} className="truncate">
                  {c.companyName}
                </Link>
              </td>
              <td className="num mono">{formatCompactMoney(r.revenue)}</td>
              <td className={`num mono ${r.grossProfit < 0 ? "text-danger" : ""}`}>{formatCompactMoney(r.grossProfit)}</td>
              <td>
                <span className="profit-table__margin">
                  <ProgressBar value={Math.max(r.marginPct, 0) / 100} tone={isLowMargin(r) ? "warning" : "success"} size="sm" />
                  <span className={`mono ${isLowMargin(r) ? "text-warning" : ""}`}>{Math.round(r.marginPct)}%</span>
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="profit-table__note subtle">Below {SYSTEM_CONFIG.finance.lowMarginThresholdPct}% is flagged as low margin.</p>
    </Panel>
  );
}
