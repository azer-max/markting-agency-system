import { Palette } from "lucide-react";
import { useWorkspace } from "@/hooks/useWorkspace";
import { EmergencyRail } from "@/components/tasks/EmergencyRail/EmergencyRail";
import { TaskEmergencyBanner } from "@/components/tasks/TaskEmergencyBanner/TaskEmergencyBanner";
import { TaskFiles } from "@/components/tasks/TaskFiles/TaskFiles";
import { TaskHeader } from "@/components/tasks/TaskHeader/TaskHeader";
import { WorkQueue } from "@/components/tasks/WorkQueue/WorkQueue";
import { CommentThread } from "@/components/comments/CommentThread/CommentThread";
import { PageHeader } from "@/components/ui/PageHeader/PageHeader";
import { Panel } from "@/components/ui/Panel/Panel";
import { EmptyState } from "@/components/ui/States/States";
import { Tabs } from "@/components/ui/Tabs/Tabs";
import { CurrentTask } from "./components/CurrentTask/CurrentTask";
import { TimeTracker } from "./components/TimeTracker/TimeTracker";

/** Designer / video editor workspace: emergency rail, current task and file workspace. */
export default function CreativePage() {
  const { tasks, selected, select, scope, setScope, canSeeTeam } = useWorkspace("creative");

  return (
    <div className="page">
      <PageHeader
        title="Creative workspace"
        description="Designs, carousels, reels and video production"
        actions={
          canSeeTeam && (
            <Tabs
              variant="segmented"
              ariaLabel="Scope"
              value={scope}
              onChange={setScope}
              items={[
                { key: "mine", label: "My work" },
                { key: "team", label: "All creative" },
              ]}
            />
          )
        }
      />
      <EmergencyRail tasks={tasks} title="Emergency rail" />
      <div className="workspace-layout">
        <WorkQueue tasks={tasks} selectedId={selected?.id} onSelect={select} title={scope === "team" ? "Creative queue" : "My creative queue"} />
        {selected ? (
          <div className="workspace-layout__main" key={selected.id}>
            <Panel>
              <TaskHeader task={selected} />
            </Panel>
            <TaskEmergencyBanner task={selected} />
            <div className="workspace-split">
              <CurrentTask task={selected} />
              <aside className="stack">
                <TimeTracker task={selected} />
                <Panel title="Comments & annotations">
                  <CommentThread taskId={selected.id} />
                </Panel>
              </aside>
            </div>
            <Panel title="File workspace" subtitle="Upload, preview, version, replace, download and mark final">
              <TaskFiles task={selected} />
            </Panel>
          </div>
        ) : (
          <EmptyState icon={Palette} title="No creative work assigned" description="Design and video tasks assigned to you appear here." />
        )}
      </div>
    </div>
  );
}
