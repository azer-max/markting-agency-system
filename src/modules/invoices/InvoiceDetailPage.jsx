import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Activity, Ban, BellRing, CreditCard, FileText, Send, Wallet } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { INVOICE_STATUSES } from "@/config/statuses";
import { useAction } from "@/hooks/useAction";
import { useActivityLogs, useCollection, useEntity, useLookups } from "@/hooks/useData";
import { usePermissions, useRequiredUser } from "@/hooks/useCurrentUser";
import { useInvoiceSummaries } from "@/hooks/useInsights";
import { useNow } from "@/hooks/useNow";
import { useIsClientVisible } from "@/hooks/useScopedData";
import { daysOverdue } from "@/services/engines";
import { cancelInvoice, sendInvoice, sendInvoiceReminder } from "@/services/finance.service";
import { formatDate } from "@/utils/date";
import { formatMoney } from "@/utils/format";
import { ActivityTimeline } from "@/components/activity/ActivityTimeline/ActivityTimeline";
import { NoteModal } from "@/components/approvals/NoteModal/NoteModal";
import { FinanceDocument } from "@/components/finance/FinanceDocument/FinanceDocument";
import { PaymentActions } from "@/components/finance/PaymentActions/PaymentActions";
import { PaymentTable } from "@/components/finance/PaymentTable/PaymentTable";
import { RecordPaymentModal } from "@/components/finance/RecordPaymentModal/RecordPaymentModal";
import { StatusBadge } from "@/components/indicators/StatusBadge/StatusBadge";
import { Button, ButtonLink } from "@/components/ui/Button/Button";
import { PageHeader } from "@/components/ui/PageHeader/PageHeader";
import { DefinitionList, Panel } from "@/components/ui/Panel/Panel";
import { ProgressBar } from "@/components/ui/Progress/Progress";
import { AccessDenied, EmptyState } from "@/components/ui/States/States";
import "./InvoiceDetailPage.css";

export default function InvoiceDetailPage() {
  const { invoiceId } = useParams();
  const user = useRequiredUser();
  const { can } = usePermissions();
  const run = useAction();
  const now = useNow();
  const invoice = useEntity("invoices", invoiceId);
  const visible = useIsClientVisible(invoice?.clientId);
  const summary = useInvoiceSummaries().get(invoiceId);
  const payments = useCollection("payments");
  const logs = useActivityLogs();
  const { client, project } = useLookups();
  const [recording, setRecording] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const invoicePayments = useMemo(() => payments.filter((p) => p.invoiceId === invoiceId), [payments, invoiceId]);
  const paymentIds = useMemo(() => new Set(invoicePayments.map((p) => p.id)), [invoicePayments]);
  const history = useMemo(() => logs.filter((l) => l.entityId === invoiceId || paymentIds.has(l.entityId)), [logs, invoiceId, paymentIds]);

  if (!invoice) return <EmptyState title="Invoice not found" description="It may have been deleted or the link is incorrect." />;
  if (!visible || !summary) return <AccessDenied description="This invoice belongs to a client outside your accounts." />;

  const status = summary.status;
  const manage = can(P.INVOICES_MANAGE);
  const open = !["DRAFT", "CANCELLED", "PAID"].includes(status);
  const late = status === "OVERDUE" ? daysOverdue(invoice, now) : 0;
  const pendingAmount = invoicePayments.filter((p) => p.status === "PENDING").reduce((acc, p) => acc + p.amount, 0);

  return (
    <div className="page">
      <PageHeader
        title={invoice.number}
        breadcrumbs={[{ label: "Invoices", to: "/invoices" }, { label: invoice.number }]}
        description={
          <span className="invoice-detail__meta">
            <Link to={`/clients/${invoice.clientId}`}>{client.get(invoice.clientId)?.companyName}</Link>
            <span>·</span>
            <span>{invoice.projectId ? project.get(invoice.projectId)?.name : "Retainer"}</span>
            <StatusBadge map={INVOICE_STATUSES} value={status} />
            {late > 0 && <span className="text-danger">{late} days overdue</span>}
          </span>
        }
        actions={
          <>
            {invoice.quoteId && (
              <ButtonLink variant="ghost" icon={FileText} to={`/quotes/${invoice.quoteId}`}>
                Quote
              </ButtonLink>
            )}
            {manage && status === "DRAFT" && (
              <Button variant="primary" icon={Send} onClick={() => run(() => sendInvoice(user.id, invoice.id), "Invoice sent")}>
                Send invoice
              </Button>
            )}
            {manage && open && (
              <Button icon={BellRing} onClick={() => run(() => sendInvoiceReminder(user.id, invoice.id), "Reminder sent")}>
                Remind
              </Button>
            )}
            {can(P.PAYMENTS_RECONCILE) && open && (
              <Button variant="primary" icon={CreditCard} onClick={() => setRecording(true)}>
                Record payment
              </Button>
            )}
            {manage && !["CANCELLED", "PAID"].includes(status) && (
              <Button variant="ghost" icon={Ban} onClick={() => setCancelling(true)}>
                Cancel
              </Button>
            )}
          </>
        }
      />
      <div className="layout-grid">
        <div className="span-8">
          <FinanceDocument
            kind="Invoice"
            number={invoice.number}
            client={client.get(invoice.clientId)}
            title={invoice.projectId ? project.get(invoice.projectId)?.name : undefined}
            items={invoice.items}
            notes={invoice.notes}
            meta={[
              { label: "Issued", value: formatDate(invoice.issueDate) },
              { label: "Due", value: formatDate(invoice.dueDate) },
            ]}
            footer={
              <>
                <div>
                  <dt>Paid</dt>
                  <dd>− {formatMoney(summary.paid)}</dd>
                </div>
                <div className="invoice-detail__balance">
                  <dt>Balance due</dt>
                  <dd>{formatMoney(summary.balance)}</dd>
                </div>
              </>
            }
          />
        </div>
        <div className="span-4 stack">
          <Panel title="Payment status" icon={Wallet}>
            <ProgressBar value={summary.total ? summary.paid / summary.total : 0} tone={status === "PAID" ? "success" : status === "OVERDUE" ? "danger" : "primary"} label="Collected" />
            <DefinitionList
              columns={1}
              items={[
                { label: "Total", value: formatMoney(summary.total) },
                { label: "Paid (verified)", value: formatMoney(summary.paid) },
                { label: "Awaiting verification", value: pendingAmount ? <span className="text-warning">{formatMoney(pendingAmount)}</span> : "—" },
                { label: "Balance", value: <strong>{formatMoney(summary.balance)}</strong> },
                { label: "Reminders sent", value: invoice.remindersSent },
              ]}
            />
          </Panel>
          {can(P.ACTIVITY_VIEW) && (
            <Panel title="History" icon={Activity}>
              <ActivityTimeline logs={history} emptyTitle="No activity yet" />
            </Panel>
          )}
        </div>
      </div>
      {can(P.PAYMENTS_VIEW) && (
        <Panel title="Payments" subtitle="Verified and reconciled payments reduce the balance" icon={CreditCard} flush>
          <PaymentTable payments={invoicePayments} actions={(p) => <PaymentActions payment={p} />} emptyTitle="No payments recorded" />
        </Panel>
      )}
      {recording && <RecordPaymentModal open invoiceId={invoice.id} onClose={() => setRecording(false)} />}
      <NoteModal
        open={cancelling}
        title={`Cancel ${invoice.number}`}
        description="Cancelled invoices are excluded from revenue and receivables. This is logged."
        label="Reason (optional)"
        confirmLabel="Cancel invoice"
        tone="danger"
        onClose={() => setCancelling(false)}
        onConfirm={() => run(() => cancelInvoice(user.id, invoice.id), "Invoice cancelled").ok}
      />
    </div>
  );
}
