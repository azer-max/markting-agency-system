import { useMemo } from "react";
import { ShieldCheck, Wallet } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { useCollection } from "@/hooks/useData";
import { usePermissions } from "@/hooks/useCurrentUser";
import { useNow } from "@/hooks/useNow";
import { calculatePayroll } from "@/services/engines";
import { formatMonth, toPeriodKey } from "@/utils/date";
import { AdjustmentTable } from "@/components/people/AdjustmentTable/AdjustmentTable";
import { PayrollBreakdown } from "@/components/people/PayrollBreakdown/PayrollBreakdown";
import { Panel } from "@/components/ui/Panel/Panel";
import { AccessDenied } from "@/components/ui/States/States";

/** Salary and current-period payroll. Guarded here as well as at the tab level. */
export function EmployeeCompensation({ employee }) {
  const { can } = usePermissions();
  const adjustments = useCollection("payrollAdjustments");
  const now = useNow();
  const period = toPeriodKey(now);
  const mine = useMemo(() => adjustments.filter((a) => a.employeeId === employee.id), [adjustments, employee.id]);
  const calc = useMemo(() => calculatePayroll(employee, adjustments, period), [employee, adjustments, period]);

  if (!can(P.SALARY_VIEW)) return <AccessDenied description="Compensation is restricted to authorised HR and finance staff." />;

  return (
    <div className="layout-grid">
      <Panel
        className="span-5"
        title={`Payroll · ${formatMonth(now)}`}
        subtitle={calc.pendingAdjustments ? `${calc.pendingAdjustments} adjustment(s) pending approval — not included` : "All adjustments approved"}
        icon={Wallet}
        link={can(P.PAYROLL_VIEW) ? { to: "/payroll", label: "Payroll" } : undefined}
      >
        <PayrollBreakdown calc={calc} />
      </Panel>
      <Panel className="span-7" title="Adjustments" subtitle="Overtime, bonuses, unpaid leave, deductions and penalties" icon={ShieldCheck} flush>
        <AdjustmentTable adjustments={mine} showEmployee={false} emptyTitle="No adjustments recorded" />
      </Panel>
    </div>
  );
}
