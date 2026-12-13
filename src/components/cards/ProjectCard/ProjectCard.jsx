import { Link } from "react-router-dom";
import { isLowMargin } from "@/services/engines";
import { formatShortDate } from "@/utils/date";
import { formatCompactMoney } from "@/utils/format";
import { HealthBadge } from "@/components/indicators/StatusBadge/StatusBadge";
import { AvatarStack } from "@/components/ui/Avatar/Avatar";
import { ProgressRing } from "@/components/ui/Progress/Progress";
import "../ClientCard/ClientCard.css";
import "./ProjectCard.css";

export function ProjectCard({ project, clientName, health, team, profit }) {
  return (
    <Link to={`/projects/${project.id}`} className="project-card" data-health={health.health}>
      <div className="project-card__head">
        <span className="project-card__title">
          <span className="mono subtle">{project.code}</span>
          <strong className="truncate">{project.name}</strong>
          <span className="subtle truncate">{clientName}</span>
        </span>
        <ProgressRing
          value={health.progress / 100}
          size={40}
          label={`${health.progress}%`}
          tone={health.health === "ON_TRACK" || health.health === "COMPLETED" ? "success" : "warning"}
        />
      </div>
      <div className="project-card__badges">
        <HealthBadge health={health.health} />
        {health.reasons.slice(0, 1).map((r) => (
          <span key={r} className="subtle project-card__reason truncate">
            {r}
          </span>
        ))}
      </div>
      <dl className="project-card__stats">
        <div>
          <dt>Revenue</dt>
          <dd className="mono">{formatCompactMoney(project.revenue)}</dd>
        </div>
        {profit && (
          <div>
            <dt>Margin</dt>
            <dd className={isLowMargin(profit) ? "text-warning" : "text-success"}>{Math.round(profit.marginPct)}%</dd>
          </div>
        )}
        <div>
          <dt>Ends</dt>
          <dd>{formatShortDate(project.endDate)}</dd>
        </div>
      </dl>
      <div className="project-card__foot">
        <AvatarStack people={team} max={5} />
        <span className="subtle">{health.overdue ? `${health.overdue} overdue` : "No overdue"}</span>
      </div>
    </Link>
  );
}
