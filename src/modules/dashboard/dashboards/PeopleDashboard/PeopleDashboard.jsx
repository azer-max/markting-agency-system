import { useMemo } from "react";
import { Link } from "react-router-dom";
import { CalendarOff, CheckCircle2, CircleDollarSign, Clock, CreditCard, Home, ScrollText, UserX, Users, Wallet } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { ATTENDANCE_STATUSES, LEAVE_TYPES, PAYMENT_STATUSES } from "@/config/statuses";
import { useAgencyFinancials } from "@/hooks/useBusinessInsights";
import { useCollection, useLookups } from "@/hooks/useData";
import { usePermissions } from "@/hooks/useCurrentUser";
import { useTodayAttendance } from "@/hooks/usePeopleInsights";
import { useNow } from "@/hooks/useNow";
import { hasLeaveConflicts } from "@/services/engines";
import { formatShortDate, formatTime, toDayKey } from "@/utils/date";
import { formatCompactMoney, formatMoney } from "@/utils/format";
import { StatusBadge } from "@/components/indicators/StatusBadge/StatusBadge";
import { MetricCard, MetricGrid } from "@/components/metrics/MetricCard/MetricCard";
import { Avatar } from "@/components/ui/Avatar/Avatar";
import { Badge } from "@/components/ui/Badge/Badge";
import { Panel } from "@/components/ui/Panel/Panel";
import { EmptyState } from "@/components/ui/States/States";
import { ReceivablesPanel } from "../../components/FinancePanels/ReceivablesPanel";
import { TeamCapacityPanel } from "../../components/TeamCapacityPanel/TeamCapacityPanel";
import "./PeopleDashboard.css";

/** HR & Finance view: people operations, payroll and cash. */
export function PeopleDashboard() {
  const { can } = usePermissions();
  const employees = useCollection("employees");
  const leave = useCollection("leaveRequests");
  const holidays = useCollection("holidays");
  const payments = useCollection("payments");
  const expenses = useCollection("expenses");
  const attendance = useTodayAttendance();
  const fin = useAgencyFinancials();
  const { employee } = useLookups();
  const now = useNow();

  const today = useMemo(() => {
    const list = Array.from(attendance.values());
    const count = (s) => list.filter((a) => a.status === s).length;
    return {
      list,
      present: count("PRESENT") + count("LATE"),
      late: count("LATE"),
      absent: count("ABSENT"),
      onLeave: count("ON_LEAVE"),
      remote: list.filter((a) => a.mode === "REMOTE").length,
    };
  }, [attendance]);

  const pending = leave.filter((l) => l.status === "PENDING");
  const todayKey = toDayKey(now);
  const upcomingLeave = leave.filter((l) => l.status === "APPROVED" && l.endDate >= todayKey).sort((a, b) => a.startDate.localeCompare(b.startDate));
  const upcomingHolidays = holidays
    .filter((h) => h.date >= todayKey)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 3);
  const pendingPayments = payments.filter((p) => p.status === "PENDING" || p.status === "VERIFIED");
  const pendingExpenses = expenses.filter((e) => e.status === "PENDING");
  const canFinance = can(P.INVOICES_VIEW);
  const canSalary = can(P.SALARY_VIEW);

  const attendanceRows = today.list.filter((a) => a.status !== "PRESENT").sort((a, b) => a.status.localeCompare(b.status));

  return (
    <div className="page">
      <MetricGrid columns={6}>
        <MetricCard label="Headcount" value={employees.filter((e) => e.status !== "INACTIVE").length} icon={Users} to="/team" />
        <MetricCard label="Present today" value={today.present} icon={CheckCircle2} tone="success" to="/attendance" />
        <MetricCard label="Late" value={today.late} icon={Clock} tone={today.late ? "warning" : "success"} to="/attendance" />
        <MetricCard label="Absent" value={today.absent} icon={UserX} tone={today.absent ? "danger" : "success"} to="/attendance" alert={today.absent > 0} />
        <MetricCard label="On leave" value={today.onLeave} icon={CalendarOff} tone="neutral" to="/leave" />
        <MetricCard label="Remote" value={today.remote} icon={Home} tone="violet" to="/attendance" />
        {canSalary && <MetricCard label="Monthly payroll" value={formatCompactMoney(fin.monthlyPayroll)} icon={ScrollText} to="/payroll" />}
        <MetricCard
          label="Pending leave"
          value={pending.length}
          icon={CalendarOff}
          tone={pending.length ? "warning" : "success"}
          to="/leave"
          alert={pending.some((l) => hasLeaveConflicts(l.conflicts))}
        />
        {canFinance && (
          <MetricCard label="Receivables" value={formatCompactMoney(fin.receivables.total)} icon={Wallet} tone={fin.receivables.d60plus ? "danger" : "primary"} to="/invoices" />
        )}
        {canFinance && (
          <MetricCard label="Payments to reconcile" value={pendingPayments.length} icon={CreditCard} tone={pendingPayments.length ? "warning" : "success"} to="/payments" />
        )}
        {canFinance && (
          <MetricCard label="Expenses to approve" value={pendingExpenses.length} icon={CircleDollarSign} tone={pendingExpenses.length ? "warning" : "success"} to="/expenses" />
        )}
        {canFinance && <MetricCard label="Collected (month)" value={formatCompactMoney(fin.collectedThisMonth)} icon={CircleDollarSign} tone="success" to="/payments" />}
      </MetricGrid>

      <div className="layout-grid">
        <div className="span-8 stack">
          <Panel title="Leave requests" subtitle="Pending decisions with delivery conflict check" icon={CalendarOff} flush link={{ to: "/leave", label: "Review" }}>
            {pending.length === 0 ? (
              <EmptyState compact title="No pending requests" />
            ) : (
              <ul className="people-list">
                {pending.map((l) => (
                  <li key={l.id}>
                    <Link to="/leave" className="people-list__row">
                      <Avatar id={l.employeeId} name={employee.get(l.employeeId)?.name ?? "?"} size="sm" />
                      <span className="people-list__main">
                        <span className="truncate">
                          {employee.get(l.employeeId)?.name} · {LEAVE_TYPES[l.type].label}
                        </span>
                        <span className="subtle">
                          {formatShortDate(l.startDate)} → {formatShortDate(l.endDate)}
                        </span>
                      </span>
                      {hasLeaveConflicts(l.conflicts) ? (
                        <Badge tone="warning">
                          {l.conflicts.activeTasks} tasks · {l.conflicts.deadlines} deadlines · {l.conflicts.emergencyTasks} emergency
                        </Badge>
                      ) : (
                        <Badge tone="success">No conflicts</Badge>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Attendance exceptions today" icon={Clock} flush link={{ to: "/attendance", label: "Attendance" }}>
            {attendanceRows.length === 0 ? (
              <EmptyState compact title="Everyone is in" />
            ) : (
              <ul className="people-list">
                {attendanceRows.map((a) => (
                  <li key={a.employeeId} className="people-list__row">
                    <Avatar id={a.employeeId} name={employee.get(a.employeeId)?.name ?? "?"} size="sm" />
                    <span className="people-list__main">
                      <span className="truncate">{employee.get(a.employeeId)?.name}</span>
                      <span className="subtle">
                        {a.record?.checkIn ? `Checked in ${formatTime(a.record.checkIn)}${a.record.lateMinutes ? ` · ${a.record.lateMinutes}m late` : ""}` : "No check-in"}
                      </span>
                    </span>
                    {a.status in ATTENDANCE_STATUSES ? (
                      <StatusBadge map={ATTENDANCE_STATUSES} value={a.status} />
                    ) : (
                      <Badge>{a.status === "DAY_OFF" ? "Day off" : "Not started"}</Badge>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          {canFinance && (
            <Panel title="Payments awaiting reconciliation" icon={CreditCard} flush link={{ to: "/payments", label: "Reconcile" }}>
              {pendingPayments.length === 0 ? (
                <EmptyState compact title="Nothing to reconcile" />
              ) : (
                <ul className="people-list">
                  {pendingPayments.map((p) => (
                    <li key={p.id}>
                      <Link to="/payments" className="people-list__row">
                        <span className="people-list__main">
                          <span className="truncate mono">{p.reference || "No reference"}</span>
                          <span className="subtle">{p.receiptName || "No receipt"}</span>
                        </span>
                        <span className="mono">{formatMoney(p.amount)}</span>
                        <StatusBadge map={PAYMENT_STATUSES} value={p.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          )}
        </div>
        <div className="span-4 stack">
          <Panel title="Upcoming time off" icon={CalendarOff}>
            <ul className="people-timeoff">
              {upcomingLeave.slice(0, 5).map((l) => (
                <li key={l.id}>
                  <Avatar id={l.employeeId} name={employee.get(l.employeeId)?.name ?? "?"} size="xs" />
                  <span className="truncate">{employee.get(l.employeeId)?.name}</span>
                  <span className="subtle mono">
                    {formatShortDate(l.startDate)}–{formatShortDate(l.endDate)}
                  </span>
                </li>
              ))}
              {upcomingHolidays.map((h) => (
                <li key={h.id}>
                  <Badge tone="info">Holiday</Badge>
                  <span className="truncate">{h.name}</span>
                  <span className="subtle mono">{formatShortDate(h.date)}</span>
                </li>
              ))}
              {!upcomingLeave.length && !upcomingHolidays.length && <li className="subtle">Nothing scheduled.</li>}
            </ul>
          </Panel>
          <TeamCapacityPanel limit={6} />
          {canFinance && <ReceivablesPanel aging={fin.receivables} />}
        </div>
      </div>
    </div>
  );
}
