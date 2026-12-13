import { CAPACITY_STATUSES } from "@/config/statuses";
import { formatHours } from "@/utils/date";
import { Badge } from "@/components/ui/Badge/Badge";
import "./CapacityBar.css";

/** Stacked bar: meetings + task hours vs. daily capacity, with overload spill. */
export function CapacityBar({ load, showLabels = true }) {
  const scale = Math.max(load.capacity, load.booked, 1);
  const meetingPct = (load.meetingHours / scale) * 100;
  const taskPct = (Math.min(load.taskHours, Math.max(load.capacity - load.meetingHours, 0)) / scale) * 100;
  const overPct = (load.overloaded / scale) * 100;
  const capacityMark = (load.capacity / scale) * 100;
  const meta = CAPACITY_STATUSES[load.status];

  return (
    <div className="capacity" data-tone={meta.tone}>
      <div className="capacity__track" role="img" aria-label={`${formatHours(load.booked)} booked of ${formatHours(load.capacity)} (${meta.label})`}>
        <span className="capacity__seg capacity__seg--meeting" style={{ width: `${meetingPct}%` }} />
        <span className="capacity__seg capacity__seg--task" style={{ width: `${taskPct}%` }} />
        <span className="capacity__seg capacity__seg--over" style={{ width: `${overPct}%` }} />
        {load.capacity > 0 && capacityMark < 100 && <span className="capacity__mark" style={{ left: `${capacityMark}%` }} />}
      </div>
      {showLabels && (
        <div className="capacity__labels">
          <span>
            <strong>{formatHours(load.booked)}</strong> / {formatHours(load.capacity)}
          </span>
          {load.overloaded > 0 ? <span className="capacity__over">+{formatHours(load.overloaded)} over</span> : <span className="subtle">{formatHours(load.available)} free</span>}
        </div>
      )}
    </div>
  );
}

export function CapacityStatusBadge({ snapshot }) {
  if (!snapshot) return null;
  const meta = CAPACITY_STATUSES[snapshot.status];
  return (
    <Badge tone={meta.tone} dot>
      {meta.label}
    </Badge>
  );
}

/** One row per working day across the capacity horizon. */
export function WeekCapacity({ snapshot }) {
  return (
    <ul className="week-capacity">
      {snapshot.week.map((day) => (
        <li key={day.date}>
          <span className="week-capacity__day">{new Date(`${day.date}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric" })}</span>
          <CapacityBar load={day} />
        </li>
      ))}
    </ul>
  );
}
