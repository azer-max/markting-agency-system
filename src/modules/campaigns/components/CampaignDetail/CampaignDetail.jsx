import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { CAMPAIGN_STATUSES } from "@/config/statuses";
import { CAMPAIGN_DELIVERABLE_GROUPS, PLATFORMS } from "@/config/taskTypes";
import { useLookups } from "@/hooks/useData";
import { usePermissions } from "@/hooks/useCurrentUser";
import { useVisibleTasks } from "@/hooks/useInsights";
import { globalModals } from "@/lib/ui/globalModals";
import { isTaskDone } from "@/services/engines";
import { formatDate } from "@/utils/date";
import { formatMoney, formatNumber } from "@/utils/format";
import { StatusBadge } from "@/components/indicators/StatusBadge/StatusBadge";
import { TaskList } from "@/components/tasks/TaskList/TaskList";
import { AvatarStack } from "@/components/ui/Avatar/Avatar";
import { Button } from "@/components/ui/Button/Button";
import { Drawer, DrawerPanel } from "@/components/ui/Drawer/Drawer";
import { DefinitionList } from "@/components/ui/Panel/Panel";
import { ProgressBar } from "@/components/ui/Progress/Progress";
import { EmptyState } from "@/components/ui/States/States";
import "./CampaignDetail.css";

/** Campaign drawer: brief, KPI and deliverables grouped by discipline. */
export function CampaignDetail({ campaign, onClose }) {
  const { can } = usePermissions();
  const tasks = useVisibleTasks();
  const { client, employee, project } = useLookups();

  const groups = useMemo(() => {
    if (!campaign) return [];
    const mine = tasks.filter((t) => t.campaignId === campaign.id);
    return CAMPAIGN_DELIVERABLE_GROUPS.map((g) => ({ ...g, tasks: mine.filter((t) => g.types.includes(t.type)) })).filter((g) => g.tasks.length);
  }, [tasks, campaign]);

  if (!campaign) return null;
  const ratio = campaign.kpiTarget ? campaign.kpiActual / campaign.kpiTarget : 0;
  const total = groups.reduce((acc, g) => acc + g.tasks.length, 0);
  const done = groups.reduce((acc, g) => acc + g.tasks.filter(isTaskDone).length, 0);

  return (
    <Drawer open onClose={onClose} label={campaign.name} width="lg">
      <DrawerPanel
        onClose={onClose}
        title={campaign.name}
        eyebrow={
          <>
            <Link to={`/clients/${campaign.clientId}`}>{client.get(campaign.clientId)?.companyName}</Link>
            {campaign.projectId && ` · ${project.get(campaign.projectId)?.name}`}
          </>
        }
        badges={
          <>
            <StatusBadge map={CAMPAIGN_STATUSES} value={campaign.status} />
            {campaign.platforms.map((p) => (
              <span key={p} className="campaign-detail__platform">
                {PLATFORMS[p].label}
              </span>
            ))}
          </>
        }
      >
        <section className="campaign-detail__kpi">
          <div className="campaign-detail__row">
            <span>
              <strong>{campaign.kpi}</strong> · {formatNumber(campaign.kpiActual)} of {formatNumber(campaign.kpiTarget)}
            </span>
            <span className="mono">{Math.round(ratio * 100)}%</span>
          </div>
          <ProgressBar value={ratio} tone={ratio >= 1 ? "success" : ratio >= 0.6 ? "primary" : "warning"} />
        </section>

        <DefinitionList
          columns={2}
          items={[
            { label: "Objective", value: campaign.objective },
            { label: "Target audience", value: campaign.targetAudience },
            { label: "Budget", value: formatMoney(campaign.budget) },
            { label: "Dates", value: `${formatDate(campaign.startDate)} → ${formatDate(campaign.endDate)}` },
            { label: "Owner", value: employee.get(campaign.ownerId)?.name },
            { label: "Team", value: <AvatarStack people={campaign.teamIds.map((id) => employee.get(id)).filter(Boolean)} max={6} /> },
          ]}
        />

        <section className="campaign-detail__deliverables">
          <div className="campaign-detail__row">
            <h3>
              Deliverables <span className="subtle">· {done}/{total} done</span>
            </h3>
            {can(P.TASKS_CREATE) && (
              <Button size="sm" icon={Plus} onClick={() => globalModals.open({ kind: "createTask", defaults: { clientId: campaign.clientId, projectId: campaign.projectId ?? undefined, campaignId: campaign.id } })}>
                Add deliverable
              </Button>
            )}
          </div>
          {groups.length === 0 ? (
            <EmptyState compact title="No deliverables yet" />
          ) : (
            groups.map((g) => (
              <div key={g.key} className="campaign-detail__group">
                <h4>
                  {g.label} <span className="subtle">{g.tasks.length}</span>
                </h4>
                <TaskList tasks={g.tasks} showAssignee />
              </div>
            ))
          )}
        </section>
      </DrawerPanel>
    </Drawer>
  );
}
