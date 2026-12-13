import { Link } from "react-router-dom";
import { ROLES } from "@/config/roles";
import { formatHours } from "@/utils/date";
import { CapacityBar, CapacityStatusBadge } from "@/components/indicators/CapacityBar/CapacityBar";
import { Avatar } from "@/components/ui/Avatar/Avatar";
import "../ClientCard/ClientCard.css";
import "./EmployeeCard.css";

export function EmployeeCard({ employee, department, capacity, performance }) {
  return (
    <Link to={`/team/${employee.id}`} className="employee-card">
      <div className="employee-card__head">
        <Avatar id={employee.id} name={employee.name} size="lg" status={capacity?.onLeave || employee.status === "ON_LEAVE" ? "leave" : null} />
        <span className="employee-card__name">
          <strong className="truncate">{employee.name}</strong>
          <span className="subtle truncate">{employee.title}</span>
          <span className="employee-card__role truncate">
            {ROLES[employee.role].label}
            {department ? ` · ${department}` : ""}
          </span>
        </span>
      </div>
      {capacity && (
        <div className="employee-card__capacity">
          <div className="employee-card__row">
            <CapacityStatusBadge snapshot={capacity} />
            <span className="subtle mono">
              {formatHours(capacity.today.booked)} / {formatHours(capacity.today.capacity)} today
            </span>
          </div>
          <CapacityBar load={capacity.today} showLabels={false} />
        </div>
      )}
      {performance && (
        <dl className="employee-card__stats">
          <div>
            <dt>Active</dt>
            <dd>{performance.active}</dd>
          </div>
          <div>
            <dt>Done (30d)</dt>
            <dd>{performance.completedLast30}</dd>
          </div>
          <div>
            <dt>Overdue</dt>
            <dd className={performance.overdue ? "text-danger" : undefined}>{performance.overdue}</dd>
          </div>
          <div>
            <dt>Score</dt>
            <dd>{performance.score}</dd>
          </div>
        </dl>
      )}
      {employee.skills.length > 0 && (
        <div className="chips">
          {employee.skills.slice(0, 4).map((s) => (
            <span key={s}>{s}</span>
          ))}
        </div>
      )}
    </Link>
  );
}
