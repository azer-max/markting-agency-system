import { useMemo } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { Activity, CalendarRange, FolderOpen, LayoutDashboard, ListChecks, PieChart, Users } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { useActivityLogs, useCollection, useEntity } from "@/hooks/useData";
import { usePermissions } from "@/hooks/useCurrentUser";
import { useProjectHealthMap, useVisibleTasks } from "@/hooks/useInsights";
import { useIsClientVisible, useVisibleFiles } from "@/hooks/useScopedData";
import { ActivityTimeline } from "@/components/activity/ActivityTimeline/ActivityTimeline";
import { FileBrowser } from "@/components/files/FileBrowser/FileBrowser";
import { Panel } from "@/components/ui/Panel/Panel";
import { AccessDenied, EmptyState } from "@/components/ui/States/States";
import { Tabs } from "@/components/ui/Tabs/Tabs";
import { ProjectHeader } from "./components/ProjectHeader/ProjectHeader";
import { ProjectOverview } from "./components/ProjectOverview/ProjectOverview";
import { ProjectProfitability } from "./components/ProjectProfitability/ProjectProfitability";
import { ProjectTasks } from "./components/ProjectTasks/ProjectTasks";
import { ProjectTeam } from "./components/ProjectTeam/ProjectTeam";
import { ProjectTimeline } from "./components/ProjectTimeline/ProjectTimeline";

const TAB_DEFS = [
  { key: "overview", label: "Overview", icon: LayoutDashboard },
  { key: "tasks", label: "Tasks", icon: ListChecks },
  { key: "timeline", label: "Timeline", icon: CalendarRange },
  { key: "team", label: "Team", icon: Users },
  { key: "files", label: "Files", icon: FolderOpen, anyOf: [P.FILES_VIEW] },
  { key: "profitability", label: "Profitability", icon: PieChart, anyOf: [P.FINANCE_PROFITABILITY] },
  { key: "activity", label: "Activity", icon: Activity, anyOf: [P.ACTIVITY_VIEW] },
];

export default function ProjectDetailPage() {
  const { projectId } = useParams();
  const [params, setParams] = useSearchParams();
  const project = useEntity("projects", projectId);
  const visible = useIsClientVisible(project?.clientId);
  const { can, canAny } = usePermissions();
  const health = useProjectHealthMap().get(projectId);
  const allTasks = useCollection("tasks");
  const visibleTasks = useVisibleTasks();
  const files = useVisibleFiles();
  const logs = useActivityLogs();

  const data = useMemo(() => {
    const projectTasks = allTasks.filter((t) => t.projectId === projectId && !t.deletedAt);
    const visibleIds = new Set(visibleTasks.map((t) => t.id));
    const taskIds = new Set(projectTasks.map((t) => t.id));
    return {
      projectTasks,
      tasks: projectTasks.filter((t) => visibleIds.has(t.id)),
      files: files.filter((f) => f.projectId === projectId || (f.taskId && taskIds.has(f.taskId))),
      logs: logs.filter((l) => l.entityId === projectId || taskIds.has(l.entityId)),
    };
  }, [allTasks, visibleTasks, files, logs, projectId]);

  if (!project) return <EmptyState title="Project not found" description="It may have been archived or the link is incorrect." />;
  if (!visible || !health) return <AccessDenied description="This project isn't part of your assigned work." />;

  const tabs = TAB_DEFS.filter((t) => !t.anyOf || canAny(t.anyOf));
  const tab = tabs.some((t) => t.key === params.get("tab")) ? params.get("tab") : "overview";
  const setTab = (key) => {
    const next = new URLSearchParams(params);
    next.set("tab", key);
    setParams(next, { replace: true });
  };

  return (
    <div className="page">
      <ProjectHeader project={project} health={health} />
      <Tabs ariaLabel="Project sections" value={tab} onChange={setTab} items={tabs.map((t) => ({ ...t, count: t.key === "tasks" ? data.tasks.length : t.key === "files" ? data.files.length : undefined }))} />
      {tab === "overview" && <ProjectOverview project={project} health={health} tasks={data.tasks} />}
      {tab === "tasks" && <ProjectTasks project={project} tasks={data.tasks} />}
      {tab === "timeline" && <ProjectTimeline tasks={data.tasks} />}
      {tab === "team" && <ProjectTeam project={project} tasks={data.projectTasks} />}
      {tab === "files" && (
        <Panel>
          <FileBrowser
            files={data.files}
            uploadContext={can(P.FILES_UPLOAD) && can(P.TASKS_MANAGE) ? { clientId: project.clientId, projectId: project.id, taskId: null, category: "DOCUMENT" } : undefined}
            canMarkFinal={() => can(P.TASKS_MANAGE)}
            emptyTitle="No project files yet"
          />
        </Panel>
      )}
      {tab === "profitability" && <ProjectProfitability project={project} />}
      {tab === "activity" && (
        <Panel>
          <ActivityTimeline logs={data.logs} emptyTitle="No activity recorded for this project" />
        </Panel>
      )}
    </div>
  );
}
