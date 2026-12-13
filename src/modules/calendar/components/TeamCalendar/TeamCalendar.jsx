import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CalendarOff, CalendarPlus } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { useCollection, useLookups } from "@/hooks/useData";
import { usePermissions, useRequiredUser } from "@/hooks/useCurrentUser";
import { useCapacityMap, useTaskDrawer } from "@/hooks/useInsights";
import { globalModals } from "@/lib/ui/globalModals";
import { holidayEvent, leaveEvent, meetingEvent, taskSpanEvent } from "@/utils/calendarEvents";
import { formatHours } from "@/utils/date";
import { Calendar } from "@/components/calendar/Calendar/Calendar";
import { CapacityStatusBadge, WeekCapacity } from "@/components/indicators/CapacityBar/CapacityBar";
import { Button } from "@/components/ui/Button/Button";
import { Select } from "@/components/ui/Field/Field";
import { DefinitionList, Panel } from "@/components/ui/Panel/Panel";
import "./TeamCalendar.css";

/** One employee's calendar. Managers with capacity access can open anyone's; others see their own. */
export function TeamCalendar() {
  const user = useRequiredUser();
  const { can } = usePermissions();
  const drawer = useTaskDrawer();
  const employees = useCollection("employees");
  const tasks = useCollection("tasks");
  const meetings = useCollection("meetings");
  const leave = useCollection("leaveRequests");
  const holidays = useCollection("holidays");
  const capacity = useCapacityMap();
  const { employee } = useLookups();
  const canSeeOthers = can(P.CAPACITY_VIEW);
  const [params] = useSearchParams();
  const [employeeId, setEmployeeId] = useState(() => params.get("employee") ?? user.id);
  const [view, setView] = useState("week");
  const [date, setDate] = useState(() => new Date());
  const personId = canSeeOthers ? employeeId : user.id;
  const person = employee.get(personId);
  const snap = capacity.get(personId);

  const events = useMemo(
    () => [
      ...tasks.filter((t) => t.assigneeId === personId && t.status !== "CANCELLED").map((t) => taskSpanEvent(t, { group: "Tasks", onSelect: () => drawer.open(t.id) })),
      ...meetings.filter((m) => m.attendeeIds.includes(personId)).map((m) => meetingEvent(m, { group: "Meetings" })),
      ...leave.filter((l) => l.employeeId === personId && l.status === "APPROVED").map((l) => leaveEvent(l, { group: "Leave" })),
      ...holidays.map((h) => holidayEvent(h, { group: "Holidays" })),
    ],
    [tasks, meetings, leave, holidays, personId, drawer],
  );

  return (
    <div className="workspace-split">
      <Panel>
        <Calendar
          events={events}
          view={view}
          onViewChange={setView}
          date={date}
          onDateChange={setDate}
          toolbar={
            canSeeOthers && (
              <Select value={personId} onChange={(e) => setEmployeeId(e.target.value)} aria-label="Employee">
                {employees
                  .filter((e) => e.status !== "INACTIVE")
                  .map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.id === user.id ? `${e.name} (me)` : e.name}
                    </option>
                  ))}
              </Select>
            )
          }
        />
      </Panel>
      <aside className="stack">
        {snap && (
          <Panel title={`${person?.name ?? ""} · today`} actions={<CapacityStatusBadge snapshot={snap} />}>
            <DefinitionList
              columns={1}
              items={[
                { label: "Working hours", value: formatHours(snap.today.capacity) },
                { label: "Meetings", value: `− ${formatHours(snap.today.meetingHours)}` },
                { label: "Available for production", value: <strong>{formatHours(Math.max(snap.today.capacity - snap.today.meetingHours, 0))}</strong> },
                { label: "Task hours booked", value: formatHours(snap.today.taskHours) },
                { label: "Free after tasks", value: snap.today.overloaded > 0 ? <span className="text-danger">{formatHours(snap.today.overloaded)} over</span> : formatHours(snap.today.available) },
              ]}
            />
          </Panel>
        )}
        {snap && (
          <Panel title="Next working days">
            <WeekCapacity snapshot={snap} />
          </Panel>
        )}
        <div className="team-calendar__actions">
          {can(P.MEETINGS_SCHEDULE) && (
            <Button icon={CalendarPlus} onClick={() => globalModals.open({ kind: "scheduleMeeting", defaults: { attendeeIds: [personId] } })}>
              Schedule meeting
            </Button>
          )}
          {personId === user.id && can(P.LEAVE_REQUEST) && (
            <Button variant="ghost" icon={CalendarOff} onClick={() => globalModals.open({ kind: "requestLeave" })}>
              Request leave
            </Button>
          )}
        </div>
      </aside>
    </div>
  );
}
