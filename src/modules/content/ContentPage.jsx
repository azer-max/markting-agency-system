import { PenLine } from "lucide-react";
import { useWorkspace } from "@/hooks/useWorkspace";
import { TaskBrief } from "@/components/tasks/TaskBrief/TaskBrief";
import { TaskEmergencyBanner } from "@/components/tasks/TaskEmergencyBanner/TaskEmergencyBanner";
import { TaskHeader } from "@/components/tasks/TaskHeader/TaskHeader";
import { WorkQueue } from "@/components/tasks/WorkQueue/WorkQueue";
import { PageHeader } from "@/components/ui/PageHeader/PageHeader";
import { Panel } from "@/components/ui/Panel/Panel";
import { EmptyState } from "@/components/ui/States/States";
import { Tabs } from "@/components/ui/Tabs/Tabs";
import { ContentContext } from "./components/ContentContext/ContentContext";
import { WritingBlocks } from "./components/WritingBlocks/WritingBlocks";

/** Creator workspace: queue on the left, brief + writing blocks for the selected task. */
export default function ContentPage() {
  const { tasks, selected, select, scope, setScope, canSeeTeam } = useWorkspace("content");

  return (
    <div className="page">
      <PageHeader
        title="Content workspace"
        description="Hooks, scripts, captions, posts, ads, calendars, concepts and angles"
        actions={
          canSeeTeam && (
            <Tabs
              variant="segmented"
              ariaLabel="Scope"
              value={scope}
              onChange={setScope}
              items={[
                { key: "mine", label: "My work" },
                { key: "team", label: "All content" },
              ]}
            />
          )
        }
      />
      <div className="workspace-layout">
        <WorkQueue tasks={tasks} selectedId={selected?.id} onSelect={select} title={scope === "team" ? "Team queue" : "My queue"} />
        {selected ? (
          <div className="workspace-layout__main" key={selected.id}>
            <Panel>
              <TaskHeader task={selected} />
            </Panel>
            <TaskEmergencyBanner task={selected} />
            <div className="workspace-split">
              <WritingBlocks task={selected} />
              <aside className="stack">
                <Panel title="Brief & brand">
                  <TaskBrief task={selected} />
                </Panel>
                <ContentContext task={selected} />
              </aside>
            </div>
          </div>
        ) : (
          <EmptyState icon={PenLine} title="No content work assigned" description="When a copy, script, post or calendar task is assigned to you it appears here." />
        )}
      </div>
    </div>
  );
}
