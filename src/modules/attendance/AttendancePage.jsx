import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { History, Radio, UserRound } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { useCollection } from "@/hooks/useData";
import { usePermissions, useRequiredUser } from "@/hooks/useCurrentUser";
import { AttendanceSummary } from "@/components/people/AttendanceSummary/AttendanceSummary";
import { AttendanceTable } from "@/components/people/AttendanceTable/AttendanceTable";
import { CheckInCard } from "@/components/people/CheckInCard/CheckInCard";
import { Select } from "@/components/ui/Field/Field";
import { PageHeader } from "@/components/ui/PageHeader/PageHeader";
import { Panel } from "@/components/ui/Panel/Panel";
import { Tabs } from "@/components/ui/Tabs/Tabs";
import { TodayBoard } from "./components/TodayBoard/TodayBoard";

/** Self check-in for everyone; live board and history for staff with ATTENDANCE_VIEW_ALL. */
export default function AttendancePage() {
  const user = useRequiredUser();
  const { can } = usePermissions();
  const attendance = useCollection("attendance");
  const employees = useCollection("employees");
  const [params, setParams] = useSearchParams();
  const [employeeId, setEmployeeId] = useState("");
  const [period, setPeriod] = useState("");

  const canAll = can(P.ATTENDANCE_VIEW_ALL);
  const views = [
    ...(canAll
      ? [
          { key: "today", label: "Today", icon: Radio },
          { key: "history", label: "History", icon: History },
        ]
      : []),
    { key: "me", label: "My attendance", icon: UserRound },
  ];
  const view = views.some((v) => v.key === params.get("view")) ? params.get("view") : views[0].key;
  const setView = (v) => {
    const next = new URLSearchParams(params);
    next.set("view", v);
    setParams(next, { replace: true });
  };

  const mine = useMemo(() => attendance.filter((a) => a.employeeId === user.id), [attendance, user.id]);
  const periods = useMemo(() => Array.from(new Set(attendance.map((a) => a.date.slice(0, 7)))).sort().reverse(), [attendance]);
  const history = useMemo(
    () => (canAll ? attendance.filter((a) => (!employeeId || a.employeeId === employeeId) && (!period || a.date.startsWith(period))) : []),
    [attendance, canAll, employeeId, period],
  );

  return (
    <div className="page">
      <PageHeader
        title="Attendance"
        description="Check-in, lateness, early leave, overtime and work mode"
        actions={views.length > 1 && <Tabs variant="segmented" ariaLabel="Attendance view" value={view} onChange={setView} items={views} />}
      />

      {view === "today" && <TodayBoard />}

      {view === "history" && (
        <div className="stack">
          <div className="toolbar">
            <Select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} aria-label="Employee">
              <option value="">Everyone</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </Select>
            <Select value={period} onChange={(e) => setPeriod(e.target.value)} aria-label="Month">
              <option value="">All months</option>
              {periods.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </Select>
          </div>
          <AttendanceSummary records={history} />
          <Panel flush>
            <AttendanceTable records={history} showEmployee />
          </Panel>
        </div>
      )}

      {view === "me" && (
        <div className="layout-grid">
          <div className="span-4">
            <CheckInCard />
          </div>
          <div className="span-8 stack">
            <AttendanceSummary records={mine} />
            <Panel title="My history" flush>
              <AttendanceTable records={mine} emptyTitle="No attendance recorded yet" />
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}
