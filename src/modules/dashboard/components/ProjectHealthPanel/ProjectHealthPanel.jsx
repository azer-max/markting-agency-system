import { useMemo } from "react";
import { Link } from "react-router-dom";
import { HeartPulse } from "lucide-react";
import { PROJECT_HEALTH } from "@/config/statuses";
import { useCollection, useLookups } from "@/hooks/useData";
import { useProjectHealthMap } from "@/hooks/useInsights";
import { HealthBadge } from "@/components/indicators/StatusBadge/StatusBadge";
import { Avatar } from "@/components/ui/Avatar/Avatar";
import { Panel } from "@/components/ui/Panel/Panel";
import { ProgressBar } from "@/components/ui/Progress/Progress";
import { EmptyState } from "@/components/ui/States/States";
import "./ProjectHealthPanel.css";

const SEVERITY = { EMERGENCY: 0, BLOCKED: 1, AT_RISK: 2, ON_TRACK: 3, COMPLETED: 4, CANCELLED: 5 };

export function ProjectHealthPanel({ projectIds, title = "Project health", limit = 8 }) {
  const projects = useCollection("projects");
  const health = useProjectHealthMap();
  const { client, employee } = useLookups();

  const rows = useMemo(
    () =>
      projects
        .filter((p) => (projectIds ? projectIds.includes(p.id) : true) && (p.status === "ACTIVE" || p.status === "ON_HOLD"))
        .map((p) => ({ p, h: health.get(p.id) }))
        .sort((a, b) => SEVERITY[a.h.health] - SEVERITY[b.h.health]),
    [projects, health, projectIds],
  );

  const counts = rows.reduce((acc, r) => ({ ...acc, [r.h.health]: (acc[r.h.health] ?? 0) + 1 }), {});

  return (
    <Panel
      title={title}
      icon={HeartPulse}
      flush
      link={{ to: "/projects", label: "All projects" }}
      subtitle={Object.keys(counts)
        .map((k) => `${counts[k]} ${PROJECT_HEALTH[k].label.toLowerCase()}`)
        .join(" · ")}
    >
      {rows.length === 0 ? (
        <EmptyState compact title="No active projects" />
      ) : (
        <ul className="project-health">
          {rows.slice(0, limit).map(({ p, h }) => (
            <li key={p.id}>
              <Link to={`/projects/${p.id}`} className="project-health__row">
                <span className="project-health__main">
                  <span className="project-health__name truncate">{p.name}</span>
                  <span className="project-health__meta truncate">
                    {client.get(p.clientId)?.companyName}
                    {h.reasons.length > 0 && <> · {h.reasons.join(" · ")}</>}
                  </span>
                </span>
                <span className="project-health__progress">
                  <ProgressBar value={h.progress / 100} tone={h.progress + 10 < h.expectedProgress ? "warning" : "primary"} size="sm" />
                  <span className="subtle mono">
                    {h.progress}% <span title="Expected by schedule">/ {h.expectedProgress}%</span>
                  </span>
                </span>
                <HealthBadge health={h.health} />
                <Avatar id={p.projectManagerId} name={employee.get(p.projectManagerId)?.name ?? "?"} size="xs" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
