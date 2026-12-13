import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Wallet } from "lucide-react";
import { useCollection, useLookups } from "@/hooks/useData";
import { useInvoiceSummaries } from "@/hooks/useInsights";
import { useNow } from "@/hooks/useNow";
import { daysOverdue } from "@/services/engines";
import { formatCompactMoney, formatMoney } from "@/utils/format";
import { DonutChart } from "@/components/charts/DonutChart/DonutChart";
import { Panel } from "@/components/ui/Panel/Panel";
import "./FinancePanels.css";

export function ReceivablesPanel({ aging }) {
  const invoices = useCollection("invoices");
  const summaries = useInvoiceSummaries();
  const { client } = useLookups();
  const now = useNow();
  const outstanding = useMemo(
    () =>
      invoices
        .filter((i) => (summaries.get(i.id)?.balance ?? 0) > 0 && !["DRAFT", "CANCELLED"].includes(i.status))
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
        .slice(0, 5),
    [invoices, summaries],
  );

  return (
    <Panel title="Outstanding payments" subtitle={`${formatMoney(aging.total)} receivable`} icon={Wallet} link={{ to: "/invoices", label: "Invoices" }}>
      <div className="receivables">
        <DonutChart
          size={120}
          formatValue={formatCompactMoney}
          center={<span className="mono">{formatCompactMoney(aging.total)}</span>}
          slices={[
            { label: "Current", value: aging.current, color: "var(--color-info)" },
            { label: "1–30 days", value: aging.d1_30, color: "var(--color-warning)" },
            { label: "31–60 days", value: aging.d31_60, color: "var(--color-orange)" },
            { label: "60+ days", value: aging.d60plus, color: "var(--color-danger)" },
          ]}
        />
        <ul className="receivables__list">
          {outstanding.map((i) => {
            const late = daysOverdue(i, now);
            return (
              <li key={i.id}>
                <Link to={`/invoices/${i.id}`} className="receivables__row">
                  <span className="truncate">{client.get(i.clientId)?.companyName}</span>
                  <span className={late ? "text-danger" : "subtle"}>{late ? `${late}d late` : "Current"}</span>
                  <span className="mono">{formatMoney(summaries.get(i.id)?.balance ?? 0)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </Panel>
  );
}
