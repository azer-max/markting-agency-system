import { useState } from "react";
import { Columns3, List } from "lucide-react";
import { useTaskDrawer } from "@/hooks/useInsights";
import { TaskBoard } from "@/components/tasks/TaskBoard/TaskBoard";
import { TaskTable } from "@/components/tasks/TaskTable/TaskTable";
import { Panel } from "@/components/ui/Panel/Panel";
import { Tabs } from "@/components/ui/Tabs/Tabs";

export function ProjectTasks({ tasks }) {
  const drawer = useTaskDrawer();
  const [view, setView] = useState("board");
  const open = (t) => drawer.open(t.id);
  const toggle = (
    <Tabs
      variant="segmented"
      ariaLabel="Task view"
      value={view}
      onChange={setView}
      items={[
        { key: "board", label: "Board", icon: Columns3 },
        { key: "table", label: "Table", icon: List },
      ]}
    />
  );
  return view === "board" ? (
    <div className="stack">
      <div className="toolbar">
        <span className="toolbar__spacer" />
        {toggle}
      </div>
      <TaskBoard tasks={tasks} onOpen={open} />
    </div>
  ) : (
    <Panel flush title={`${tasks.length} tasks`} actions={toggle}>
      <TaskTable tasks={tasks} onOpen={open} hide={["client"]} emptyTitle="No tasks in this project" />
    </Panel>
  );
}
