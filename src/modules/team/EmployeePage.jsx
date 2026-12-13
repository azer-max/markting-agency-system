import { useMemo } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { Award, CalendarOff, Clock, LayoutDashboard, ListChecks, Wallet } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { useCollection, useEntity } from "@/hooks/useData";
import { usePermissions, useRequiredUser } from "@/hooks/useCurrentUser";
import { useTaskDrawer, useVisibleTasks } from "@/hooks/useInsights";
import { AttendanceSummary } from "@/components/people/AttendanceSummary/AttendanceSummary";
import { AttendanceTable } from "@/components/people/AttendanceTable/AttendanceTable";
import { LeaveTable } from "@/components/people/LeaveTable/LeaveTable";
import { TaskTable } from "@/components/tasks/TaskTable/TaskTable";
import { Panel } from "@/components/ui/Panel/Panel";
import { AccessDenied, EmptyState } from "@/components/ui/States/States";
import { Tabs } from "@/components/ui/Tabs/Tabs";
import { EmployeeCompensation } from "./components/EmployeeCompensation/EmployeeCompensation";
import { EmployeeHeader } from "./components/EmployeeHeader/EmployeeHeader";
import { EmployeeOverview } from "./components/EmployeeOverview/EmployeeOverview";
import { EmployeePerformance } from "./components/EmployeePerformance/EmployeePerformance";

/**
 * Tabs are visible to the employee themselves, or to staff holding the listed permission.
 * Compensation is never shown without SALARY_VIEW, including on one's own profile.
 */
const TAB_DEFS = [
  { key: "overview", label: "Overview", icon: LayoutDashboard, self: true },
  { key: "tasks", label: "Tasks", icon: ListChecks, self: true, anyOf: [P.TASKS_VIEW_ALL] },
  { key: "attendance", label: "Attendance", icon: Clock, self: true, anyOf: [P.ATTENDANCE_VIEW_ALL] },
  { key: "leave", label: "Leave", icon: CalendarOff, self: true, anyOf: [P.LEAVE_VIEW_ALL] },
  { key: "performance", label: "Performance", icon: Award, self: true, anyOf: [P.PERFORMANCE_VIEW] },
  { key: "compensation", label: "Compensation", icon: Wallet, self: false, anyOf: [P.SALARY_VIEW] },
];

export default function EmployeePage() {
  const { employeeId } = useParams();
  const user = useRequiredUser();
  const { can, canAny } = usePermissions();
  const [params, setParams] = useSearchParams();
  const drawer = useTaskDrawer();
  const person = useEntity("employees", employeeId);
  const visibleTasks = useVisibleTasks();
  const attendance = useCollection("attendance");
  const leave = useCollection("leaveRequests");
  const isSelf = user.id === employeeId;

  const data = useMemo(
    () => ({
      tasks: visibleTasks.filter((t) => t.assigneeId === employeeId),
      attendance: attendance.filter((a) => a.employeeId === employeeId),
      leave: leave.filter((l) => l.employeeId === employeeId),
    }),
    [visibleTasks, attendance, leave, employeeId],
  );

  if (!person) return <EmptyState title="Employee not found" description="They may have been removed or the link is incorrect." />;
  if (!isSelf && !can(P.TEAM_VIEW)) return <AccessDenied description="You can only view your own profile." />;

  const tabs = TAB_DEFS.filter((t) => (isSelf && t.self) || (t.anyOf ? canAny(t.anyOf) : true));
  const tab = tabs.some((t) => t.key === params.get("tab")) ? params.get("tab") : "overview";
  const setTab = (key) => {
    const next = new URLSearchParams(params);
    next.set("tab", key);
    setParams(next, { replace: true });
  };

  return (
    <div className="page">
      <EmployeeHeader employee={person} isSelf={isSelf} />
      <Tabs ariaLabel="Employee sections" value={tab} onChange={setTab} items={tabs.map((t) => ({ ...t, count: t.key === "tasks" ? data.tasks.length : undefined }))} />
      {tab === "overview" && <EmployeeOverview employee={person} tasks={data.tasks} />}
      {tab === "tasks" && (
        <Panel flush>
          <TaskTable tasks={data.tasks} onOpen={(t) => drawer.open(t.id)} hide={["assignee"]} emptyTitle="No tasks assigned" />
        </Panel>
      )}
      {tab === "attendance" && (
        <div className="stack">
          <AttendanceSummary records={data.attendance} hint="All recorded days" />
          <Panel title="History" flush>
            <AttendanceTable records={data.attendance} />
          </Panel>
        </div>
      )}
      {tab === "leave" && (
        <Panel title="Leave history" flush>
          <LeaveTable requests={data.leave} showEmployee={false} />
        </Panel>
      )}
      {tab === "performance" && <EmployeePerformance employee={person} />}
      {tab === "compensation" && <EmployeeCompensation employee={person} />}
    </div>
  );
}
