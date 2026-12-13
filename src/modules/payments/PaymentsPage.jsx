import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { BadgeCheck, CheckCheck, CreditCard, Hourglass, Plus } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { PAYMENT_STATUSES } from "@/config/statuses";
import { useCollection } from "@/hooks/useData";
import { usePermissions } from "@/hooks/useCurrentUser";
import { useNow } from "@/hooks/useNow";
import { toDate } from "@/utils/date";
import { formatCompactMoney } from "@/utils/format";
import { PaymentActions } from "@/components/finance/PaymentActions/PaymentActions";
import { PaymentTable } from "@/components/finance/PaymentTable/PaymentTable";
import { RecordPaymentModal } from "@/components/finance/RecordPaymentModal/RecordPaymentModal";
import { MetricCard, MetricGrid } from "@/components/metrics/MetricCard/MetricCard";
import { Button } from "@/components/ui/Button/Button";
import { PageHeader } from "@/components/ui/PageHeader/PageHeader";
import { Panel } from "@/components/ui/Panel/Panel";
import { Tabs } from "@/components/ui/Tabs/Tabs";

/** Reconciliation queue: record → verify → reconcile (or reject). */
export default function PaymentsPage() {
  const { can } = usePermissions();
  const payments = useCollection("payments");
  const now = useNow();
  const [params, setParams] = useSearchParams();
  const [recording, setRecording] = useState(false);

  const status = params.get("status") ?? "queue";
  const sum = (list) => list.reduce((acc, p) => acc + p.amount, 0);
  const byStatus = (s) => payments.filter((p) => p.status === s);
  const queue = payments.filter((p) => p.status === "PENDING" || p.status === "VERIFIED");
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const reconciledThisMonth = byStatus("RECONCILED").filter((p) => toDate(p.receivedAt) >= monthStart);
  const rows = useMemo(() => (status === "queue" ? queue : status === "all" ? payments : payments.filter((p) => p.status === status)), [status, payments, queue]);

  const setStatus = (s) => {
    const next = new URLSearchParams(params);
    next.set("status", s);
    setParams(next, { replace: true });
  };

  return (
    <div className="page">
      <PageHeader
        title="Payments"
        description="Receipts, transaction references and reconciliation"
        actions={
          can(P.PAYMENTS_RECONCILE) && (
            <Button variant="primary" icon={Plus} onClick={() => setRecording(true)}>
              Record payment
            </Button>
          )
        }
      />
      <MetricGrid columns={4}>
        <MetricCard label="Awaiting verification" value={formatCompactMoney(sum(byStatus("PENDING")))} icon={Hourglass} tone={byStatus("PENDING").length ? "warning" : "success"} hint={`${byStatus("PENDING").length} payments`} />
        <MetricCard label="Verified, not reconciled" value={formatCompactMoney(sum(byStatus("VERIFIED")))} icon={BadgeCheck} tone="info" hint={`${byStatus("VERIFIED").length} payments`} />
        <MetricCard label="Reconciled this month" value={formatCompactMoney(sum(reconciledThisMonth))} icon={CheckCheck} tone="success" />
        <MetricCard label="Missing receipts" value={queue.filter((p) => !p.receiptName).length} icon={CreditCard} tone={queue.some((p) => !p.receiptName) ? "danger" : "success"} />
      </MetricGrid>
      <Tabs
        ariaLabel="Payment status"
        value={status}
        onChange={setStatus}
        items={[
          { key: "queue", label: "To reconcile", count: queue.length },
          ...Object.entries(PAYMENT_STATUSES).map(([key, s]) => ({ key, label: s.label, count: byStatus(key).length || undefined })),
          { key: "all", label: "All" },
        ]}
      />
      <Panel flush>
        <PaymentTable payments={rows} actions={(p) => <PaymentActions payment={p} />} emptyTitle={status === "queue" ? "Nothing to reconcile" : "No payments"} />
      </Panel>
      {recording && <RecordPaymentModal open onClose={() => setRecording(false)} />}
    </div>
  );
}
