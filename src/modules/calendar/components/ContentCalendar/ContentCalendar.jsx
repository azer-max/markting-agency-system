import { useMemo, useState } from "react";
import { APPROVAL_STATUSES, TASK_STATUSES } from "@/config/statuses";
import { PLATFORMS, TASK_TYPES } from "@/config/taskTypes";
import { useLookups } from "@/hooks/useData";
import { useTaskDrawer, useVisibleTasks } from "@/hooks/useInsights";
import { taskPointEvent } from "@/utils/calendarEvents";
import { Calendar } from "@/components/calendar/Calendar/Calendar";
import { Select } from "@/components/ui/Field/Field";
import { Panel } from "@/components/ui/Panel/Panel";
import "./ContentCalendar.css";

const PUBLISHABLE = new Set(["content", "creative"]);

/** Month / Week / Day / Timeline view of deliverables by publish date. */
export function ContentCalendar() {
  const tasks = useVisibleTasks();
  const drawer = useTaskDrawer();
  const { client, employee } = useLookups();
  const [view, setView] = useState("month");
  const [date, setDate] = useState(() => new Date());
  const [filters, setFilters] = useState({ clientId: "", platform: "", assigneeId: "", status: "", approval: "" });
  const setFilter = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }));

  const content = useMemo(() => tasks.filter((t) => t.status !== "CANCELLED" && (t.publishAt || PUBLISHABLE.has(TASK_TYPES[t.type].workspace))), [tasks]);
  const events = useMemo(
    () =>
      content
        .filter(
          (t) =>
            (!filters.clientId || t.clientId === filters.clientId) &&
            (!filters.platform || t.platform === filters.platform) &&
            (!filters.assigneeId || t.assigneeId === filters.assigneeId) &&
            (!filters.status || t.status === filters.status) &&
            (!filters.approval || t.approvalStatus === filters.approval),
        )
        .map((t) =>
          taskPointEvent(t, {
            clientName: client.get(t.clientId)?.companyName,
            group: client.get(t.clientId)?.companyName,
            onSelect: () => drawer.open(t.id),
          }),
        ),
    [content, filters, client, drawer],
  );

  const clientIds = Array.from(new Set(content.map((t) => t.clientId)));
  const assigneeIds = Array.from(new Set(content.map((t) => t.assigneeId).filter(Boolean)));

  return (
    <Panel>
      <div className="toolbar content-calendar__filters">
        <Select value={filters.clientId} onChange={setFilter("clientId")} aria-label="Client">
          <option value="">All clients</option>
          {clientIds.map((id) => (
            <option key={id} value={id}>
              {client.get(id)?.companyName}
            </option>
          ))}
        </Select>
        <Select value={filters.platform} onChange={setFilter("platform")} aria-label="Platform">
          <option value="">All platforms</option>
          {Object.entries(PLATFORMS).map(([k, p]) => (
            <option key={k} value={k}>
              {p.label}
            </option>
          ))}
        </Select>
        <Select value={filters.assigneeId} onChange={setFilter("assigneeId")} aria-label="Assignee">
          <option value="">All assignees</option>
          {assigneeIds.map((id) => (
            <option key={id} value={id}>
              {employee.get(id)?.name}
            </option>
          ))}
        </Select>
        <Select value={filters.status} onChange={setFilter("status")} aria-label="Status">
          <option value="">Any status</option>
          {Object.entries(TASK_STATUSES).map(([k, s]) => (
            <option key={k} value={k}>
              {s.label}
            </option>
          ))}
        </Select>
        <Select value={filters.approval} onChange={setFilter("approval")} aria-label="Approval status">
          <option value="">Any approval</option>
          {Object.entries(APPROVAL_STATUSES).map(([k, s]) => (
            <option key={k} value={k}>
              {s.label}
            </option>
          ))}
        </Select>
      </div>
      <Calendar events={events} view={view} onViewChange={setView} date={date} onDateChange={setDate} />
    </Panel>
  );
}
