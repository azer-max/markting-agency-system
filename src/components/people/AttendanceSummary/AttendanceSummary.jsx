import { AlarmClock, CalendarCheck, Home, Timer, UserX } from "lucide-react";
import { formatHours } from "@/utils/date";
import { formatPercent } from "@/utils/format";
import { MetricCard, MetricGrid } from "@/components/metrics/MetricCard/MetricCard";
import { summarizeAttendance } from "../AttendanceTable/AttendanceTable";

/** Headline attendance figures for a set of records (one person or the whole team). */
export function AttendanceSummary({ records, hint }) {
  const s = summarizeAttendance(records);
  return (
    <MetricGrid columns={5}>
      <MetricCard label="Days attended" value={`${s.attended} / ${s.days}`} icon={CalendarCheck} hint={hint} />
      <MetricCard label="Punctuality" value={formatPercent(s.punctuality)} icon={AlarmClock} tone={s.punctuality >= 0.9 ? "success" : s.punctuality >= 0.75 ? "warning" : "danger"} hint={`${s.late} late · ${s.lateMinutes}m total`} />
      <MetricCard label="Absences" value={s.absent} icon={UserX} tone={s.absent ? "danger" : "success"} />
      <MetricCard label="Overtime" value={formatHours(s.overtimeHours)} icon={Timer} tone="violet" />
      <MetricCard label="Remote days" value={s.remote} icon={Home} tone="neutral" />
    </MetricGrid>
  );
}
