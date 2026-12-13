import { useMemo, useState } from "react";
import { useLookups } from "@/hooks/useData";
import { useTaskDrawer } from "@/hooks/useInsights";
import { taskSpanEvent } from "@/utils/calendarEvents";
import { addDays } from "@/utils/date";
import { Calendar } from "@/components/calendar/Calendar/Calendar";
import { Panel } from "@/components/ui/Panel/Panel";

/** Gantt of project tasks, one row per assignee. */
export function ProjectTimeline({ tasks }) {
  const drawer = useTaskDrawer();
  const { employee } = useLookups();
  const [view, setView] = useState("timeline");
  const [date, setDate] = useState(() => addDays(new Date(), -3));

  const events = useMemo(
    () =>
      tasks
        .filter((t) => t.status !== "CANCELLED")
        .map((t) => taskSpanEvent(t, { group: t.assigneeId ? employee.get(t.assigneeId)?.name : "Unassigned", onSelect: () => drawer.open(t.id) })),
    [tasks, employee, drawer],
  );

  return (
    <Panel>
      <Calendar events={events} view={view} onViewChange={setView} date={date} onDateChange={setDate} views={["timeline", "week", "month"]} />
    </Panel>
  );
}
