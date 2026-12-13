import { useMemo, useState } from "react";
import { Building, Check, Hourglass, Plus, Wallet, X } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { EXPENSE_STATUSES } from "@/config/statuses";
import { useAction } from "@/hooks/useAction";
import { useCollection, useLookups } from "@/hooks/useData";
import { usePermissions, useRequiredUser } from "@/hooks/useCurrentUser";
import { useNow } from "@/hooks/useNow";
import { seriesColor } from "@/lib/theme";
import { reviewExpense } from "@/services/finance.service";
import { EXPENSE_CATEGORY_LABELS } from "@/types";
import { formatShortDate, toDate } from "@/utils/date";
import { formatCompactMoney, formatMoney } from "@/utils/format";
import { DonutChart } from "@/components/charts/DonutChart/DonutChart";
import { StatusBadge } from "@/components/indicators/StatusBadge/StatusBadge";
import { MetricCard, MetricGrid } from "@/components/metrics/MetricCard/MetricCard";
import { DataTable } from "@/components/tables/DataTable/DataTable";
import { Button, IconButton } from "@/components/ui/Button/Button";
import { Select } from "@/components/ui/Field/Field";
import { PageHeader } from "@/components/ui/PageHeader/PageHeader";
import { Panel } from "@/components/ui/Panel/Panel";
import { ExpenseModal } from "./components/ExpenseModal/ExpenseModal";

export default function ExpensesPage() {
  const user = useRequiredUser();
  const { can } = usePermissions();
  const run = useAction();
  const expenses = useCollection("expenses");
  const { client, project, employee } = useLookups();
  const now = useNow();
  const [adding, setAdding] = useState(false);
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const manage = can(P.EXPENSES_MANAGE);

  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const approved = expenses.filter((e) => e.status === "APPROVED");
  const thisMonth = approved.filter((e) => toDate(e.date) >= monthStart);
  const pending = expenses.filter((e) => e.status === "PENDING");
  const sum = (list) => list.reduce((acc, e) => acc + e.amount, 0);

  const byCategory = useMemo(
    () =>
      Object.entries(EXPENSE_CATEGORY_LABELS)
        .map(([key, label], i) => ({ label, value: sum(thisMonth.filter((e) => e.category === key)), color: seriesColor(i) }))
        .filter((s) => s.value > 0),
    [thisMonth],
  );
  const rows = expenses.filter((e) => (!status || e.status === status) && (!category || e.category === category));

  return (
    <div className="page">
      <PageHeader
        title="Expenses"
        description="Direct project costs feed profitability; unlinked expenses count as overhead"
        actions={
          manage && (
            <Button variant="primary" icon={Plus} onClick={() => setAdding(true)}>
              Submit expense
            </Button>
          )
        }
      />
      <div className="layout-grid">
        <div className="span-8 stack">
          <MetricGrid columns={3}>
            <MetricCard label="Approved this month" value={formatCompactMoney(sum(thisMonth))} icon={Wallet} />
            <MetricCard label="Direct (client) costs" value={formatCompactMoney(sum(thisMonth.filter((e) => e.clientId)))} icon={Building} tone="violet" hint="Included in project margin" />
            <MetricCard label="Pending approval" value={formatCompactMoney(sum(pending))} icon={Hourglass} tone={pending.length ? "warning" : "success"} hint={`${pending.length} expenses`} alert={pending.length > 0} />
          </MetricGrid>
          <div className="toolbar">
            <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
              <option value="">All statuses</option>
              {Object.entries(EXPENSE_STATUSES).map(([k, s]) => (
                <option key={k} value={k}>
                  {s.label}
                </option>
              ))}
            </Select>
            <Select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
              <option value="">All categories</option>
              {Object.entries(EXPENSE_CATEGORY_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <Panel className="span-4" title="This month by category">
          <DonutChart slices={byCategory} size={140} formatValue={formatCompactMoney} center={<span className="mono">{formatCompactMoney(sum(thisMonth))}</span>} />
        </Panel>
      </div>
      <Panel flush>
        <DataTable
          rows={rows}
          getRowId={(e) => e.id}
          caption="Expenses"
          emptyTitle="No expenses match"
          initialSort={{ key: "date", dir: "desc" }}
          rowTone={(e) => (e.status === "PENDING" ? "warning" : undefined)}
          columns={[
            { key: "desc", header: "Expense", primary: true, sortValue: (e) => e.description, render: (e) => <strong>{e.description}</strong> },
            { key: "vendor", header: "Vendor", hideOnMobile: true, render: (e) => <span className="muted">{e.vendor || "—"}</span> },
            { key: "category", header: "Category", sortValue: (e) => e.category, render: (e) => EXPENSE_CATEGORY_LABELS[e.category] },
            {
              key: "linked",
              header: "Client / project",
              hideOnMobile: true,
              render: (e) => (e.clientId ? `${client.get(e.clientId)?.companyName ?? ""}${e.projectId ? ` · ${project.get(e.projectId)?.name ?? ""}` : ""}` : <span className="subtle">Overhead</span>),
            },
            { key: "date", header: "Date", sortValue: (e) => e.date, render: (e) => formatShortDate(e.date) },
            { key: "by", header: "Submitted by", hideOnMobile: true, render: (e) => <span className="muted">{employee.get(e.submittedById)?.name}</span> },
            { key: "amount", header: "Amount", align: "right", sortValue: (e) => e.amount, render: (e) => <span className="mono">{formatMoney(e.amount)}</span> },
            { key: "status", header: "Status", sortValue: (e) => e.status, render: (e) => <StatusBadge map={EXPENSE_STATUSES} value={e.status} /> },
            ...(manage
              ? [
                  {
                    key: "actions",
                    header: "",
                    align: "right",
                    render: (e) =>
                      e.status === "PENDING" &&
                      e.submittedById !== user.id && (
                        <span className="toolbar">
                          <IconButton size="sm" icon={X} label="Reject expense" onClick={() => run(() => reviewExpense(user.id, e.id, "REJECTED"), "Expense rejected")} />
                          <Button size="sm" icon={Check} onClick={() => run(() => reviewExpense(user.id, e.id, "APPROVED"), "Expense approved")}>
                            Approve
                          </Button>
                        </span>
                      ),
                  },
                ]
              : []),
          ]}
        />
      </Panel>
      <ExpenseModal open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}
