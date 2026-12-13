import { Paperclip } from "lucide-react";
import { PAYMENT_STATUSES } from "@/config/statuses";
import { useCollection, useLookups } from "@/hooks/useData";
import { PAYMENT_METHOD_LABELS } from "@/types";
import { formatShortDate } from "@/utils/date";
import { formatMoney } from "@/utils/format";
import { StatusBadge } from "@/components/indicators/StatusBadge/StatusBadge";
import { DataTable } from "@/components/tables/DataTable/DataTable";

export function PaymentTable({ payments, actions, emptyTitle = "No payments recorded" }) {
  const invoices = useCollection("invoices");
  const { client } = useLookups();
  const invoiceById = new Map(invoices.map((i) => [i.id, i]));

  return (
    <DataTable
      rows={payments}
      getRowId={(p) => p.id}
      caption="Payments"
      emptyTitle={emptyTitle}
      initialSort={{ key: "received", dir: "desc" }}
      columns={[
        { key: "reference", header: "Reference", primary: true, sortValue: (p) => p.reference, render: (p) => <span className="mono">{p.reference || "—"}</span> },
        {
          key: "invoice",
          header: "Invoice",
          render: (p) => {
            const inv = invoiceById.get(p.invoiceId);
            return inv ? (
              <span>
                <span className="mono">{inv.number}</span> <span className="subtle">· {client.get(inv.clientId)?.companyName}</span>
              </span>
            ) : (
              "—"
            );
          },
        },
        { key: "method", header: "Method", hideOnMobile: true, render: (p) => PAYMENT_METHOD_LABELS[p.method] },
        { key: "received", header: "Received", sortValue: (p) => p.receivedAt, render: (p) => formatShortDate(p.receivedAt) },
        {
          key: "receipt",
          header: "Receipt",
          hideOnMobile: true,
          render: (p) =>
            p.receiptName ? (
              <span className="muted" style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
                <Paperclip size={12} /> {p.receiptName}
              </span>
            ) : (
              <span className="text-warning">Missing</span>
            ),
        },
        { key: "amount", header: "Amount", align: "right", sortValue: (p) => p.amount, render: (p) => <span className="mono">{formatMoney(p.amount)}</span> },
        { key: "status", header: "Status", sortValue: (p) => p.status, render: (p) => <StatusBadge map={PAYMENT_STATUSES} value={p.status} /> },
        ...(actions ? [{ key: "actions", header: "", align: "right", render: actions }] : []),
      ]}
    />
  );
}
