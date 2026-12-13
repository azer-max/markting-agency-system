import { Link } from "react-router-dom";
import { CalendarPlus, Plus } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { PROJECT_HEALTH, PROJECT_STATUSES } from "@/config/statuses";
import { useAction } from "@/hooks/useAction";
import { useLookups } from "@/hooks/useData";
import { usePermissions, useRequiredUser } from "@/hooks/useCurrentUser";
import { globalModals } from "@/lib/ui/globalModals";
import { setProjectHealthOverride } from "@/services/client.service";
import { HealthBadge, PriorityBadge, StatusBadge } from "@/components/indicators/StatusBadge/StatusBadge";
import { Button } from "@/components/ui/Button/Button";
import { Select } from "@/components/ui/Field/Field";
import { PageHeader } from "@/components/ui/PageHeader/PageHeader";
import "./ProjectHeader.css";

export function ProjectHeader({ project, health }) {
  const user = useRequiredUser();
  const { can } = usePermissions();
  const run = useAction();
  const { client } = useLookups();
  const clientName = client.get(project.clientId)?.companyName ?? "";

  return (
    <PageHeader
      title={project.name}
      breadcrumbs={[{ label: "Projects", to: "/projects" }, { label: project.code }]}
      description={
        <span className="project-header__meta">
          <span className="mono">{project.code}</span>
          <span>·</span>
          <Link to={`/clients/${project.clientId}`}>{clientName}</Link>
          <HealthBadge health={health.health} />
          <StatusBadge map={PROJECT_STATUSES} value={project.status} />
          <PriorityBadge priority={project.priority} compact />
        </span>
      }
      actions={
        <>
          {can(P.PROJECTS_MANAGE) && (
            <Select
              aria-label="Health override"
              value={project.healthOverride ?? ""}
              onChange={(e) => run(() => setProjectHealthOverride(user.id, project.id, e.target.value || null), "Project health updated")}
            >
              <option value="">Health: automatic</option>
              {Object.entries(PROJECT_HEALTH).map(([k, m]) => (
                <option key={k} value={k}>
                  Health: {m.label} (manual)
                </option>
              ))}
            </Select>
          )}
          {can(P.MEETINGS_SCHEDULE) && (
            <Button icon={CalendarPlus} onClick={() => globalModals.open({ kind: "scheduleMeeting", defaults: { clientId: project.clientId, attendeeIds: project.teamIds } })}>
              Meeting
            </Button>
          )}
          {can(P.TASKS_CREATE) && (
            <Button variant="primary" icon={Plus} onClick={() => globalModals.open({ kind: "createTask", defaults: { clientId: project.clientId, projectId: project.id } })}>
              New task
            </Button>
          )}
        </>
      }
    />
  );
}
