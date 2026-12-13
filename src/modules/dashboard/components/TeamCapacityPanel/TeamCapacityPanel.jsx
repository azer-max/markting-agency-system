import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Gauge } from "lucide-react";
import { useCollection } from "@/hooks/useData";
import { useCapacityMap } from "@/hooks/useInsights";
import { formatHours } from "@/utils/date";
import { formatPercent } from "@/utils/format";
import { CapacityBar, CapacityStatusBadge } from "@/components/indicators/CapacityBar/CapacityBar";
import { Avatar } from "@/components/ui/Avatar/Avatar";
import { Panel } from "@/components/ui/Panel/Panel";
import "./TeamCapacityPanel.css";

export function TeamCapacityPanel({ limit = 9 }) {
  const employees = useCollection("employees");
  const capacity = useCapacityMap();

  const rows = useMemo(
    () =>
      employees
        .filter((e) => capacity.has(e.id))
        .map((e) => ({ e, s: capacity.get(e.id) }))
        .sort((a, b) => Number(a.s.onLeave) - Number(b.s.onLeave) || b.s.utilization - a.s.utilization),
    [employees, capacity],
  );
  const working = rows.filter((r) => !r.s.onLeave);
  const booked = working.reduce((acc, r) => acc + r.s.today.booked, 0);
  const total = working.reduce((acc, r) => acc + r.s.today.capacity, 0);

  return (
    <Panel
      title="Team capacity"
      subtitle={`Today: ${formatHours(booked)} booked of ${formatHours(total)} · ${formatPercent(total ? booked / total : 0)} utilised`}
      icon={Gauge}
      flush
      link={{ to: "/team?view=capacity", label: "Capacity" }}
    >
      <ul className="team-capacity">
        {rows.slice(0, limit).map(({ e, s }) => (
          <li key={e.id}>
            <Link to={`/team/${e.id}`} className="team-capacity__row">
              <Avatar id={e.id} name={e.name} size="sm" status={s.onLeave ? "leave" : null} />
              <span className="team-capacity__name">
                <span className="truncate">{e.name}</span>
                <span className="subtle truncate">{e.title}</span>
              </span>
              <span className="team-capacity__bar">
                <CapacityBar load={s.today} showLabels={false} />
              </span>
              <span className="team-capacity__hours mono">
                {formatHours(s.today.booked)}/{formatHours(s.today.capacity)}
              </span>
              <CapacityStatusBadge snapshot={s} />
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
