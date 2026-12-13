import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { AlertTriangle, CircleDollarSign, FileText, Plus, Receipt, Wallet } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { INVOICE_STATUSES } from "@/config/statuses";
import { useAgencyFinancials } from "@/hooks/useBusinessInsights";
import { useCollection } from "@/hooks/useData";
import { usePermissions } from "@/hooks/useCurrentUser";
import { useInvoiceSummaries } from "@/hooks/useInsights";
import { useVisibleClientIds } from "@/hooks/useScopedData";
import { globalModals } from "@/lib/ui/globalModals";
import { formatCompactMoney } from "@/utils/format";
import { InvoiceTable } from "@/components/finance/InvoiceTable/InvoiceTable";
import { MetricCard, MetricGrid } from "@/components/metrics/MetricCard/MetricCard";
import { Button } from "@/components/ui/Button/Button";
import { PageHeader } from "@/components/ui/PageHeader/PageHeader";
import { Panel } from "@/components/ui/Panel/Panel";
import { Tabs } from "@/components/ui/Tabs/Tabs";

export default function InvoicesPage() {
  const { can } = usePermissions();
  const allInvoices = useCollection("invoices");
  const visibleClients = useVisibleClientIds();
  const summaries = useInvoiceSummaries();
  const fin = useAgencyFinancials();
  const [params, setParams] = useSearchParams();

  const invoices = useMemo(() => allInvoices.filter((i) => visibleClients === "all" || visibleClients.has(i.clientId)), [allInvoices, visibleClients]);
  const statusOf = (i) => summaries.get(i.id)?.status ?? i.status;
  const status = params.get("status") ?? "all";
  const filtered = status === "all" ? invoices : invoices.filter((i) => statusOf(i) === status);
  const aging = fin.receivables;
  const overdue = aging.d1_30 + aging.d31_60 + aging.d60plus;

  const setStatus = (s) => {
    const next = new URLSearchParams(params);
    if (s === "all") next.delete("status");
    else next.set("status", s);
    setParams(next, { replace: true });
  };

  return (
    <div className="page">
      <PageHeader
        title="Invoices"
        description="Billing, due dates and accounts receivable"
        actions={
          can(P.INVOICES_MANAGE) && (
            <Button variant="primary" icon={Plus} onClick={() => globalModals.open({ kind: "createInvoice" })}>
              New invoice
            </Button>
          )
        }
      />
      <MetricGrid columns={5}>
        <MetricCard label="Outstanding" value={formatCompactMoney(aging.total)} icon={Wallet} hint={`${formatCompactMoney(aging.current)} not yet due`} />
        <MetricCard
          label="Overdue"
          value={formatCompactMoney(overdue)}
          icon={AlertTriangle}
          tone={overdue ? "danger" : "success"}
          alert={aging.d60plus > 0}
          hint={`1–30d ${formatCompactMoney(aging.d1_30)} · 31–60d ${formatCompactMoney(aging.d31_60)} · 60d+ ${formatCompactMoney(aging.d60plus)}`}
        />
        <MetricCard label="Invoiced this month" value={formatCompactMoney(fin.revenueThisMonth)} icon={Receipt} tone="primary" />
        <MetricCard label="Collected this month" value={formatCompactMoney(fin.collectedThisMonth)} icon={CircleDollarSign} tone="success" />
        <MetricCard label="Drafts" value={invoices.filter((i) => i.status === "DRAFT").length} icon={FileText} tone="neutral" />
      </MetricGrid>
      <Tabs
        ariaLabel="Invoice status"
        value={status}
        onChange={setStatus}
        items={[
          { key: "all", label: "All", count: invoices.length },
          ...Object.entries(INVOICE_STATUSES).map(([key, s]) => ({ key, label: s.label, count: invoices.filter((i) => statusOf(i) === key).length || undefined })),
        ]}
      />
      <Panel flush>
        <InvoiceTable invoices={filtered} emptyTitle="No invoices with this status" />
      </Panel>
    </div>
  );
}
