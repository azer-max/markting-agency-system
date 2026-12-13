import { ATTENDANCE_STATUSES, WORK_MODES } from "@/config/statuses";
import { useLookups } from "@/hooks/useData";
import { formatDate, formatHours, formatTime, hoursBetween } from "@/utils/date";
import { StatusBadge } from "@/components/indicators/StatusBadge/StatusBadge";
import { DataTable } from "@/components/tables/DataTable/DataTable";
import { PersonLabel } from "@/components/ui/Avatar/Avatar";

export function summarizeAttendance(records) {
  const attended = records.filter((a) => a.checkIn);
  return {
    days: records.length,
    attended: attended.length,
    late: records.filter((a) => a.status === "LATE").length,
    absent: records.filter((a) => a.status === "ABSENT").length,
    remote: attended.filter((a) => a.mode === "REMOTE").length,
    lateMinutes: records.reduce((acc, a) => acc + a.lateMinutes, 0),
    overtimeHours: records.reduce((acc, a) => acc + a.overtimeMinutes, 0) / 60,
    punctuality: attended.length ? attended.filter((a) => a.status !== "LATE").length / attended.length : 1,
  };
}

/** Attendance records: check-in/out, work mode, lateness, early leave and overtime. */
export function AttendanceTable({ records, showEmployee = false, emptyTitle = "No attendance records" }) {
  const { employee } = useLookups();
  return (
    <DataTable
      rows={records}
      getRowId={(a) => a.id}
      emptyTitle={emptyTitle}
      caption="Attendance"
      initialSort={{ key: "date", dir: "desc" }}
      rowTone={(a) => (a.status === "ABSENT" ? "danger" : undefined)}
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
        { key: "date", header: "Date", primary: !showEmployee, sortValue: (a) => a.date, render: (a) => formatDate(a.date) },
        { key: "in", header: "Check-in", render: (a) => <span className="mono">{a.checkIn ? formatTime(a.checkIn) : "—"}</span> },
        { key: "out", header: "Check-out", render: (a) => <span className="mono">{a.checkOut ? formatTime(a.checkOut) : "—"}</span> },
        {
          key: "hours",
          header: "Hours",
          align: "right",
          hideOnMobile: true,
          render: (a) => <span className="mono">{a.checkIn && a.checkOut ? formatHours(hoursBetween(a.checkIn, a.checkOut)) : "—"}</span>,
        },
        { key: "mode", header: "Mode", hideOnMobile: true, render: (a) => (a.mode ? <StatusBadge map={WORK_MODES} value={a.mode} /> : "—") },
        {
          key: "late",
          header: "Late",
          align: "right",
          sortValue: (a) => a.lateMinutes,
          render: (a) => <span className={a.lateMinutes ? "mono text-warning" : "mono subtle"}>{a.lateMinutes ? `${a.lateMinutes}m` : "—"}</span>,
        },
        {
          key: "early",
          header: "Early leave",
          align: "right",
          hideOnMobile: true,
          render: (a) => <span className={a.earlyLeaveMinutes ? "mono text-warning" : "mono subtle"}>{a.earlyLeaveMinutes ? `${a.earlyLeaveMinutes}m` : "—"}</span>,
        },
        {
          key: "ot",
          header: "Overtime",
          align: "right",
          sortValue: (a) => a.overtimeMinutes,
          render: (a) => <span className="mono">{a.overtimeMinutes ? formatHours(a.overtimeMinutes / 60) : "—"}</span>,
        },
        { key: "status", header: "Status", sortValue: (a) => a.status, render: (a) => <StatusBadge map={ATTENDANCE_STATUSES} value={a.status} /> },
      ]}
    />
  );
}
