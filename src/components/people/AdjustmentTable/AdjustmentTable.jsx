import { useLookups } from "@/hooks/useData";
import { PAYROLL_ADJUSTMENT_TYPES } from "@/types";
import { formatMoney } from "@/utils/format";
import { DataTable } from "@/components/tables/DataTable/DataTable";
import { PersonLabel } from "@/components/ui/Avatar/Avatar";
import { Badge } from "@/components/ui/Badge/Badge";

export const formatAdjustment = (a) => {
  const meta = PAYROLL_ADJUSTMENT_TYPES[a.type];
  const value = meta.unit === "money" ? formatMoney(a.quantity) : `${a.quantity} ${meta.unit}`;
  return `${meta.sign > 0 ? "+" : "−"} ${value}`;
};

/** Payroll adjustments; only approved ones affect net pay. `actions(adjustment)` renders row actions. */
export function AdjustmentTable({ adjustments, showEmployee = true, actions, emptyTitle = "No adjustments" }) {
  const { employee } = useLookups();
  return (
    <DataTable
      rows={adjustments}
      getRowId={(a) => a.id}
      emptyTitle={emptyTitle}
      caption="Payroll adjustments"
      columns={[
        ...(showEmployee
          ? [
              {
                key: "employee",
                header: "Employee",
                primary: true,
                sortValue: (a) => employee.get(a.employeeId)?.name ?? "",
                render: (a) => <PersonLabel id={a.employeeId} name={employee.get(a.employeeId)?.name ?? "Unknown"} />,
              },
            ]
          : []),
        { key: "period", header: "Period", sortValue: (a) => a.period, render: (a) => <span className="mono">{a.period}</span> },
        { key: "type", header: "Type", primary: !showEmployee, sortValue: (a) => a.type, render: (a) => PAYROLL_ADJUSTMENT_TYPES[a.type].label },
        {
          key: "amount",
          header: "Amount",
          align: "right",
          render: (a) => <span className={PAYROLL_ADJUSTMENT_TYPES[a.type].sign > 0 ? "mono text-success" : "mono text-danger"}>{formatAdjustment(a)}</span>,
        },
        { key: "note", header: "Note", hideOnMobile: true, render: (a) => <span className="muted">{a.note || "—"}</span> },
        { key: "status", header: "Status", render: (a) => (a.approved ? <Badge tone="success">Approved</Badge> : <Badge tone="warning">Pending</Badge>) },
        ...(actions ? [{ key: "actions", header: "", align: "right", render: actions }] : []),
      ]}
    />
  );
}
