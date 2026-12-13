import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { CalendarOff, CheckCircle2, Clock, Home, UserX } from "lucide-react";
import { ATTENDANCE_STATUSES, WORK_MODES } from "@/config/statuses";
import { useLookups } from "@/hooks/useData";
import { useTodayAttendance } from "@/hooks/usePeopleInsights";
import { formatTime } from "@/utils/date";
import { StatusBadge } from "@/components/indicators/StatusBadge/StatusBadge";
import { MetricCard, MetricGrid } from "@/components/metrics/MetricCard/MetricCard";
import { DataTable } from "@/components/tables/DataTable/DataTable";
import { PersonLabel } from "@/components/ui/Avatar/Avatar";
import { Badge } from "@/components/ui/Badge/Badge";
import { Panel } from "@/components/ui/Panel/Panel";

const EXTRA_STATUS = { DAY_OFF: "Day off", NOT_STARTED: "Not checked in" };
const ORDER = ["ABSENT", "LATE", "NOT_STARTED", "PRESENT", "ON_LEAVE", "HOLIDAY", "DAY_OFF"];

/** Live attendance for the whole team, exceptions first. */
export function TodayBoard() {
  const today = useTodayAttendance();
  const { employee } = useLookups();
  const navigate = useNavigate();
  const rows = useMemo(() => Array.from(today.values()), [today]);
  const count = (s) => rows.filter((r) => r.status === s).length;

  return (
    <div className="stack">
      <MetricGrid columns={5}>
        <MetricCard label="Present" value={count("PRESENT") + count("LATE")} icon={CheckCircle2} tone="success" hint={`of ${rows.length}`} />
        <MetricCard label="Late" value={count("LATE")} icon={Clock} tone={count("LATE") ? "warning" : "success"} />
        <MetricCard label="Absent" value={count("ABSENT")} icon={UserX} tone={count("ABSENT") ? "danger" : "success"} alert={count("ABSENT") > 0} />
        <MetricCard label="On leave" value={count("ON_LEAVE")} icon={CalendarOff} tone="neutral" />
        <MetricCard label="Remote" value={rows.filter((r) => r.mode === "REMOTE").length} icon={Home} tone="violet" />
      </MetricGrid>
      <Panel flush>
        <DataTable
          rows={rows}
          getRowId={(r) => r.employeeId}
          onRowClick={(r) => navigate(`/team/${r.employeeId}?tab=attendance`)}
          caption="Today's attendance"
          initialSort={{ key: "status", dir: "asc" }}
          rowTone={(r) => (r.status === "ABSENT" ? "danger" : undefined)}
          columns={[
            {
              key: "person",
              header: "Employee",
              primary: true,
              sortValue: (r) => employee.get(r.employeeId)?.name ?? "",
              render: (r) => <PersonLabel id={r.employeeId} name={employee.get(r.employeeId)?.name ?? "Unknown"} subtitle={employee.get(r.employeeId)?.title} />,
            },
            {
              key: "status",
              header: "Status",
              sortValue: (r) => ORDER.indexOf(r.status),
              render: (r) => (r.status in ATTENDANCE_STATUSES ? <StatusBadge map={ATTENDANCE_STATUSES} value={r.status} /> : <Badge>{EXTRA_STATUS[r.status]}</Badge>),
            },
            { key: "in", header: "Check-in", render: (r) => <span className="mono">{r.record?.checkIn ? formatTime(r.record.checkIn) : "—"}</span> },
            { key: "out", header: "Check-out", render: (r) => <span className="mono">{r.record?.checkOut ? formatTime(r.record.checkOut) : "—"}</span> },
            {
              key: "late",
              header: "Late",
              align: "right",
              render: (r) => <span className={r.record?.lateMinutes ? "mono text-warning" : "mono subtle"}>{r.record?.lateMinutes ? `${r.record.lateMinutes}m` : "—"}</span>,
            },
            { key: "mode", header: "Mode", hideOnMobile: true, render: (r) => (r.mode ? <StatusBadge map={WORK_MODES} value={r.mode} /> : "—") },
          ]}
        />
      </Panel>
    </div>
  );
}
