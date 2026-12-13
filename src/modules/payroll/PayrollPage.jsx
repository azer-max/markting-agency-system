import { useMemo, useState } from "react";
import { BadgeCheck, Check, Clock, Lock, Plus, ScrollText, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { PAYROLL_RUN_STATUSES } from "@/config/statuses";
import { useAction } from "@/hooks/useAction";
import { useCollection } from "@/hooks/useData";
import { usePermissions, useRequiredUser } from "@/hooks/useCurrentUser";
import { calculatePayroll } from "@/services/engines";
import { approvePayrollAdjustment, approvePayrollRun } from "@/services/people.service";
import { formatCompactMoney, formatMoney } from "@/utils/format";
import { StatusBadge } from "@/components/indicators/StatusBadge/StatusBadge";
import { MetricCard, MetricGrid } from "@/components/metrics/MetricCard/MetricCard";
import { AdjustmentTable } from "@/components/people/AdjustmentTable/AdjustmentTable";
import { PayrollBreakdown } from "@/components/people/PayrollBreakdown/PayrollBreakdown";
import { DataTable } from "@/components/tables/DataTable/DataTable";
import { PersonLabel } from "@/components/ui/Avatar/Avatar";
import { Button } from "@/components/ui/Button/Button";
import { Drawer, DrawerPanel } from "@/components/ui/Drawer/Drawer";
import { Select } from "@/components/ui/Field/Field";
import { PageHeader } from "@/components/ui/PageHeader/PageHeader";
import { Panel } from "@/components/ui/Panel/Panel";
import { AccessDenied, EmptyState } from "@/components/ui/States/States";
import { AdjustmentModal } from "./components/AdjustmentModal/AdjustmentModal";

/** Monthly payroll. Requires PAYROLL_VIEW (route) and SALARY_VIEW (figures); changes need PAYROLL_MANAGE. */
export default function PayrollPage() {
  const user = useRequiredUser();
  const { can } = usePermissions();
  const run = useAction();
  const employees = useCollection("employees");
  const adjustments = useCollection("payrollAdjustments");
  const runs = useCollection("payrollRuns");
  const sortedRuns = useMemo(() => [...runs].sort((a, b) => b.period.localeCompare(a.period)), [runs]);
  const [period, setPeriod] = useState(() => sortedRuns[0]?.period ?? "");
  const [selectedId, setSelectedId] = useState(null);
  const [adding, setAdding] = useState(false);

  const payrollRun = runs.find((r) => r.period === period);
  const canManage = can(P.PAYROLL_MANAGE);
  const editable = canManage && payrollRun?.status === "DRAFT";

  const rows = useMemo(
    () =>
      employees
        .filter((e) => e.salary > 0 && e.status !== "INACTIVE")
        .map((e) => ({ employee: e, calc: calculatePayroll(e, adjustments, period) })),
    [employees, adjustments, period],
  );
  const periodAdjustments = adjustments.filter((a) => a.period === period);
  const pending = periodAdjustments.filter((a) => !a.approved);
  const total = (key) => rows.reduce((acc, r) => acc + r.calc[key], 0);
  const selected = rows.find((r) => r.employee.id === selectedId);

  if (!can(P.SALARY_VIEW)) return <AccessDenied description="Payroll figures require salary access." />;
  if (!payrollRun) return <EmptyState icon={ScrollText} title="No payroll runs yet" />;

  return (
    <div className="page">
      <PageHeader
        title="Payroll"
        description={
          <>
            Net = base + overtime + bonuses − unpaid leave − deductions − penalties · <StatusBadge map={PAYROLL_RUN_STATUSES} value={payrollRun.status} />
          </>
        }
        actions={
          <>
            <Select value={period} onChange={(e) => setPeriod(e.target.value)} aria-label="Payroll period">
              {sortedRuns.map((r) => (
                <option key={r.id} value={r.period}>
                  {r.period} · {PAYROLL_RUN_STATUSES[r.status].label}
                </option>
              ))}
            </Select>
            {editable && (
              <Button icon={Plus} onClick={() => setAdding(true)}>
                Adjustment
              </Button>
            )}
            {editable && (
              <Button
                variant="primary"
                icon={BadgeCheck}
                disabled={pending.length > 0}
                title={pending.length ? "Approve or remove pending adjustments first" : undefined}
                onClick={() => run(() => approvePayrollRun(user.id, period), `Payroll for ${period} approved`)}
              >
                Approve payroll
              </Button>
            )}
          </>
        }
      />
      {!editable && canManage && (
        <p className="subtle">
          <Lock size={12} aria-hidden /> This period is locked. Adjustments can no longer be added or approved.
        </p>
      )}
      <MetricGrid columns={5}>
        <MetricCard label="Net payroll" value={formatCompactMoney(total("net"))} icon={Wallet} hint={`${rows.length} employees`} />
        <MetricCard label="Gross" value={formatCompactMoney(total("gross"))} icon={ScrollText} tone="neutral" />
        <MetricCard label="Overtime & bonuses" value={formatCompactMoney(total("overtimePay") + total("bonuses"))} icon={TrendingUp} tone="success" />
        <MetricCard label="Deductions" value={formatCompactMoney(total("unpaidLeaveDeduction") + total("deductions") + total("penalties"))} icon={TrendingDown} tone="danger" />
        <MetricCard label="Pending adjustments" value={pending.length} icon={Clock} tone={pending.length ? "warning" : "success"} alert={pending.length > 0} />
      </MetricGrid>

      <Panel title="Employees" flush>
        <DataTable
          rows={rows}
          getRowId={(r) => r.employee.id}
          onRowClick={(r) => setSelectedId(r.employee.id)}
          caption={`Payroll ${period}`}
          initialSort={{ key: "net", dir: "desc" }}
          columns={[
            { key: "person", header: "Employee", primary: true, sortValue: (r) => r.employee.name, render: (r) => <PersonLabel id={r.employee.id} name={r.employee.name} subtitle={r.employee.title} /> },
            { key: "base", header: "Base", align: "right", sortValue: (r) => r.calc.baseSalary, render: (r) => <span className="mono">{formatMoney(r.calc.baseSalary)}</span> },
            {
              key: "plus",
              header: "Overtime + bonus",
              align: "right",
              hideOnMobile: true,
              render: (r) => <span className="mono text-success">{r.calc.overtimePay + r.calc.bonuses ? `+ ${formatMoney(r.calc.overtimePay + r.calc.bonuses)}` : "—"}</span>,
            },
            {
              key: "minus",
              header: "Deductions",
              align: "right",
              hideOnMobile: true,
              render: (r) => {
                const v = r.calc.unpaidLeaveDeduction + r.calc.deductions + r.calc.penalties;
                return <span className="mono text-danger">{v ? `− ${formatMoney(v)}` : "—"}</span>;
              },
            },
            { key: "net", header: "Net", align: "right", sortValue: (r) => r.calc.net, render: (r) => <strong className="mono">{formatMoney(r.calc.net)}</strong> },
            {
              key: "pending",
              header: "",
              align: "right",
              render: (r) => (r.calc.pendingAdjustments ? <span className="text-warning">{r.calc.pendingAdjustments} pending</span> : null),
            },
          ]}
        />
      </Panel>

      <Panel title="Adjustments" subtitle={`${periodAdjustments.length} this period · only approved ones are paid`} flush>
        <AdjustmentTable
          adjustments={periodAdjustments}
          emptyTitle="No adjustments this period"
          actions={
            editable
              ? (a) =>
                  !a.approved && (
                    <Button size="sm" icon={Check} onClick={() => run(() => approvePayrollAdjustment(user.id, a.id), "Adjustment approved")}>
                      Approve
                    </Button>
                  )
              : undefined
          }
        />
      </Panel>

      <Drawer open={!!selected} onClose={() => setSelectedId(null)} label={selected ? `${selected.employee.name} payroll` : "Payroll"}>
        {selected && (
          <DrawerPanel onClose={() => setSelectedId(null)} eyebrow={`${selected.employee.title} · ${period}`} title={selected.employee.name}>
            <PayrollBreakdown calc={selected.calc} />
            <AdjustmentTable adjustments={periodAdjustments.filter((a) => a.employeeId === selected.employee.id)} showEmployee={false} emptyTitle="No adjustments" />
          </DrawerPanel>
        )}
      </Drawer>
      {editable && <AdjustmentModal open={adding} period={period} onClose={() => setAdding(false)} />}
    </div>
  );
}
