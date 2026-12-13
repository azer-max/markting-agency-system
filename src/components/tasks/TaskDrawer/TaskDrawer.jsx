import { useMemo, useState } from "react";
import { Activity, FileStack, ListChecks, MessageSquare, ShieldCheck } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { useActivityLogs, useCollection, useEntity } from "@/hooks/useData";
import { usePermissions } from "@/hooks/useCurrentUser";
import { useTaskDrawer } from "@/hooks/useInsights";
import { ActivityTimeline } from "@/components/activity/ActivityTimeline/ActivityTimeline";
import { ApprovalPanel } from "@/components/approvals/ApprovalPanel/ApprovalPanel";
import { CommentThread } from "@/components/comments/CommentThread/CommentThread";
import { Drawer } from "@/components/ui/Drawer/Drawer";
import { AccessDenied, EmptyState } from "@/components/ui/States/States";
import { Tabs } from "@/components/ui/Tabs/Tabs";
import { TaskEmergencyBanner } from "../TaskEmergencyBanner/TaskEmergencyBanner";
import { TaskFiles } from "../TaskFiles/TaskFiles";
import { TaskHeader } from "../TaskHeader/TaskHeader";
import { TaskOverview } from "./sections/TaskOverview/TaskOverview";
import "./TaskDrawer.css";

/** Global task detail drawer, opened anywhere via the ?task= query parameter. */
export function TaskDrawer() {
  const { taskId, close } = useTaskDrawer();
  const task = useEntity("tasks", taskId);
  const { user, can } = usePermissions();
  const files = useCollection("files");
  const comments = useCollection("taskComments");
  const logs = useActivityLogs();
  const [tab, setTab] = useState("overview");

  const taskLogs = useMemo(() => (task ? logs.filter((l) => l.entityType === "task" && l.entityId === task.id) : []), [logs, task]);
  const fileCount = task ? files.filter((f) => f.taskId === task.id).length : 0;
  const commentCount = task ? comments.filter((c) => c.taskId === task.id).length : 0;

  const allowed = task && user && (can(P.TASKS_VIEW_ALL) || [task.assigneeId, task.reviewerId, task.createdById].includes(user.id));

  return (
    <Drawer open={Boolean(taskId)} onClose={close} label={task ? `Task ${task.code}` : "Task"}>
      {!task ? (
        <EmptyState title="Task not found" description="It may have been deleted or you followed an outdated link." />
      ) : !allowed ? (
        <AccessDenied description="This task belongs to work you're not assigned to." />
      ) : (
        <div className="task-drawer" key={task.id}>
          <TaskHeader task={task} onClose={close} />
          <TaskEmergencyBanner task={task} />
          <div className="task-drawer__tabs">
            <Tabs
              value={tab}
              onChange={setTab}
              ariaLabel="Task sections"
              items={[
                { key: "overview", label: "Overview", icon: ListChecks },
                { key: "files", label: "Files", icon: FileStack, count: fileCount },
                { key: "review", label: "Review", icon: ShieldCheck, count: task.revisionCount || undefined },
                { key: "comments", label: "Comments", icon: MessageSquare, count: commentCount },
                { key: "activity", label: "Activity", icon: Activity },
              ]}
            />
          </div>
          <div className="task-drawer__body">
            {tab === "overview" && <TaskOverview task={task} />}
            {tab === "files" && <TaskFiles task={task} />}
            {tab === "review" && <ApprovalPanel task={task} />}
            {tab === "comments" && <CommentThread taskId={task.id} />}
            {tab === "activity" && <ActivityTimeline logs={taskLogs} emptyTitle="No activity recorded for this task" />}
          </div>
        </div>
      )}
    </Drawer>
  );
}
