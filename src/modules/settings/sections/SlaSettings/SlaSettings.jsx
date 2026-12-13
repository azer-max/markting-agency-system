import { TASK_TYPES } from "@/config/taskTypes";
import { DataTable } from "@/components/tables/DataTable/DataTable";
import { Panel } from "@/components/ui/Panel/Panel";

const WORKSPACE_LABEL = { account: "Account", content: "Content", creative: "Creative" };
const rows = Object.entries(TASK_TYPES).map(([key, t]) => ({ key, ...t }));

export function SlaSettings() {
  return (
    <Panel flush title="Task types" subtitle="SLA hours drive dynamic deadlines: a dependent task is due its SLA after the actual handoff">
      <DataTable
        rows={rows}
        getRowId={(r) => r.key}
        caption="Task types and SLAs"
        initialSort={{ key: "sla", dir: "asc" }}
        columns={[
          { key: "label", header: "Task type", primary: true, sortValue: (r) => r.label, render: (r) => <strong>{r.label}</strong> },
          { key: "code", header: "Key", hideOnMobile: true, render: (r) => <span className="mono subtle">{r.key}</span> },
          { key: "workspace", header: "Workspace", render: (r) => WORKSPACE_LABEL[r.workspace] ?? <span className="subtle">—</span> },
          { key: "sla", header: "SLA", align: "right", sortValue: (r) => r.slaHours, render: (r) => <span className="mono">{r.slaHours}h</span> },
          {
            key: "estimate",
            header: "Default estimate",
            align: "right",
            sortValue: (r) => r.defaultEstimateHours,
            render: (r) => <span className="mono">{r.defaultEstimateHours}h</span>,
          },
        ]}
      />
    </Panel>
  );
}
