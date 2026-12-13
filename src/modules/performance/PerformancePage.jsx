import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlarmClock, Award, RotateCcw, Target } from "lucide-react";
import { usePerformanceMap } from "@/hooks/useBusinessInsights";
import { useCollection } from "@/hooks/useData";
import { formatHours } from "@/utils/date";
import { formatPercent } from "@/utils/format";
import { seriesColor } from "@/lib/theme";
import { BarChart } from "@/components/charts/BarChart/BarChart";
import { MetricCard, MetricGrid } from "@/components/metrics/MetricCard/MetricCard";
import { DataTable } from "@/components/tables/DataTable/DataTable";
import { PersonLabel } from "@/components/ui/Avatar/Avatar";
import { Select } from "@/components/ui/Field/Field";
import { PageHeader } from "@/components/ui/PageHeader/PageHeader";
import { Panel } from "@/components/ui/Panel/Panel";
import { ProgressRing } from "@/components/ui/Progress/Progress";

const scoreTone = (score) => (score >= 80 ? "success" : score >= 60 ? "warning" : "danger");
const average = (rows, pick) => (rows.length ? rows.reduce((acc, r) => acc + pick(r), 0) / rows.length : 0);

/** Delivery performance across the team: on-time rate, revisions, estimate accuracy, throughput. */
export default function PerformancePage() {
  const navigate = useNavigate();
  const employees = useCollection("employees");
  const departments = useCollection("departments");
  const perf = usePerformanceMap();
  const [department, setDepartment] = useState("");

  const rows = useMemo(
    () => employees.filter((e) => perf.has(e.id) && e.status !== "INACTIVE" && (!department || e.departmentId === department)).map((e) => ({ ...perf.get(e.id), employee: e })),
    [employees, perf, department],
  );
  const depName = new Map(departments.map((d) => [d.id, d.name]));
  const chart = [...rows].sort((a, b) => b.score - a.score).map((r) => ({ label: r.employee.name.split(" ")[0], values: { score: r.score } }));

  return (
    <div className="page">
      <PageHeader
        title="Performance"
        description="Scores weight on-time delivery (40%), revision quality (25%), backlog (20%) and estimate accuracy (15%)"
        actions={
          <Select value={department} onChange={(e) => setDepartment(e.target.value)} aria-label="Department">
            <option value="">All departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>
        }
      />
      <MetricGrid columns={4}>
        <MetricCard label="Average score" value={Math.round(average(rows, (r) => r.score))} icon={Award} tone={scoreTone(average(rows, (r) => r.score))} />
        <MetricCard label="On-time rate" value={formatPercent(average(rows, (r) => r.onTimeRate))} icon={AlarmClock} />
        <MetricCard label="Avg. revisions per task" value={average(rows, (r) => r.avgRevisions).toFixed(1)} icon={RotateCcw} tone="warning" />
        <MetricCard label="Estimate accuracy" value={formatPercent(average(rows, (r) => r.estimateAccuracy))} icon={Target} tone="violet" />
      </MetricGrid>
      <Panel title="Scores" subtitle="Highest first">
        <BarChart data={chart} series={[{ key: "score", label: "Score", color: seriesColor(0) }]} height={200} />
      </Panel>
      <Panel flush>
        <DataTable
          rows={rows}
          getRowId={(r) => r.employeeId}
          onRowClick={(r) => navigate(`/team/${r.employeeId}?tab=performance`)}
          caption="Employee performance"
          initialSort={{ key: "score", dir: "desc" }}
          columns={[
            {
              key: "person",
              header: "Employee",
              primary: true,
              sortValue: (r) => r.employee.name,
              render: (r) => <PersonLabel id={r.employeeId} name={r.employee.name} subtitle={`${r.employee.title} · ${depName.get(r.employee.departmentId) ?? ""}`} />,
            },
            {
              key: "score",
              header: "Score",
              align: "right",
              sortValue: (r) => r.score,
              render: (r) => <ProgressRing value={r.score / 100} size={32} stroke={3} tone={scoreTone(r.score)} label={String(r.score)} />,
            },
            { key: "ontime", header: "On time", align: "right", sortValue: (r) => r.onTimeRate, render: (r) => formatPercent(r.onTimeRate) },
            { key: "rev", header: "Revisions", align: "right", sortValue: (r) => r.avgRevisions, render: (r) => r.avgRevisions.toFixed(1) },
            { key: "acc", header: "Accuracy", align: "right", hideOnMobile: true, sortValue: (r) => r.estimateAccuracy, render: (r) => formatPercent(r.estimateAccuracy) },
            { key: "done", header: "Done (30d)", align: "right", sortValue: (r) => r.completedLast30, render: (r) => r.completedLast30 },
            { key: "active", header: "Active", align: "right", hideOnMobile: true, sortValue: (r) => r.active, render: (r) => r.active },
            {
              key: "overdue",
              header: "Overdue",
              align: "right",
              sortValue: (r) => r.overdue,
              render: (r) => <span className={r.overdue ? "text-danger" : "subtle"}>{r.overdue}</span>,
            },
            { key: "hours", header: "Hours (30d)", align: "right", hideOnMobile: true, sortValue: (r) => r.hoursLast30, render: (r) => <span className="mono">{formatHours(r.hoursLast30)}</span> },
          ]}
        />
      </Panel>
    </div>
  );
}
