import { useNavigate } from "react-router-dom";
import { INVOICE_STATUSES } from "@/config/statuses";
import { useLookups } from "@/hooks/useData";
import { useInvoiceSummaries } from "@/hooks/useInsights";
import { useNow } from "@/hooks/useNow";
import { daysOverdue } from "@/services/engines";
import { formatShortDate } from "@/utils/date";
import { formatMoney } from "@/utils/format";
import { StatusBadge } from "@/components/indicators/StatusBadge/StatusBadge";
import { DataTable } from "@/components/tables/DataTable/DataTable";

export function InvoiceTable({ invoices, hideClient, emptyTitle = "No invoices" }) {
  const navigate = useNavigate();
  const summaries = useInvoiceSummaries();
  const { client, project } = useLookups();
  const now = useNow();

  return (
    <DataTable
      rows={invoices}
      getRowId={(i) => i.id}
      onRowClick={(i) => navigate(`/invoices/${i.id}`)}
      emptyTitle={emptyTitle}
      caption="Invoices"
      initialSort={{ key: "issued", dir: "desc" }}
      rowTone={(i) => (summaries.get(i.id)?.status === "OVERDUE" ? "danger" : null)}
      columns={[
        { key: "number", header: "Invoice", primary: true, sortValue: (i) => i.number, render: (i) => <span className="mono">{i.number}</span> },
        ...(hideClient
          ? []
          : [{ key: "client", header: "Client", sortValue: (i) => client.get(i.clientId)?.companyName ?? "", render: (i) => client.get(i.clientId)?.companyName }]),
        { key: "project", header: "Project", hideOnMobile: true, render: (i) => <span className="muted">{i.projectId ? project.get(i.projectId)?.name : "Retainer"}</span> },
        { key: "issued", header: "Issued", sortValue: (i) => i.issueDate, render: (i) => formatShortDate(i.issueDate) },
        {
          key: "due",
          header: "Due",
          sortValue: (i) => i.dueDate,
          render: (i) => {
            const late = summaries.get(i.id)?.status === "OVERDUE" ? daysOverdue(i, now) : 0;
            return (
              <span>
                {formatShortDate(i.dueDate)}
                {late > 0 && <span className="text-danger"> · {late}d late</span>}
              </span>
            );
          },
        },
        {
          key: "total",
          header: "Total",
          align: "right",
          sortValue: (i) => summaries.get(i.id)?.total ?? 0,
          render: (i) => <span className="mono">{formatMoney(summaries.get(i.id)?.total ?? 0)}</span>,
        },
        {
          key: "balance",
          header: "Balance",
          align: "right",
          sortValue: (i) => summaries.get(i.id)?.balance ?? 0,
          render: (i) => <span className="mono">{formatMoney(summaries.get(i.id)?.balance ?? 0)}</span>,
        },
        {
          key: "status",
          header: "Status",
          sortValue: (i) => summaries.get(i.id)?.status ?? i.status,
          render: (i) => <StatusBadge map={INVOICE_STATUSES} value={summaries.get(i.id)?.status ?? i.status} />,
        },
      ]}
    />
  );
}
