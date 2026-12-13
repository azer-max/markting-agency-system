import { useMemo } from "react";
import { Gauge, Timer, Users } from "lucide-react";
import { usePerformanceMap } from "@/hooks/useBusinessInsights";
import { useCollection } from "@/hooks/useData";
import { useCapacityMap } from "@/hooks/useInsights";
import { seriesColor } from "@/lib/theme";
import { formatHours } from "@/utils/date";
import { formatPercent } from "@/utils/format";
import { BarChart } from "@/components/charts/BarChart/BarChart";
import { MetricCard, MetricGrid } from "@/components/metrics/MetricCard/MetricCard";
import { DataTable } from "@/components/tables/DataTable/DataTable";
import { Panel } from "@/components/ui/Panel/Panel";

/** Capacity and delivery by department. Aggregated — no salary data. */
export function TeamAnalytics() {
  const employees = useCollection("employees");
  const departments = useCollection("departments");
  const capacity = useCapacityMap();
  const perf = usePerformanceMap();

  const rows = useMemo(
    () =>
      departments
        .map((d) => {
          const people = employees.filter((e) => e.departmentId === d.id && e.status !== "INACTIVE");
          const snaps = people.map((e) => capacity.get(e.id)).filter(Boolean);
          const scores = people.map((e) => perf.get(e.id)).filter(Boolean);
          const weeklyCapacity = snaps.reduce((a, s) => a + s.weeklyCapacity, 0);
          const weeklyBooked = snaps.reduce((a, s) => a + s.weeklyBooked, 0);
          return {
            department: d,
            headcount: people.length,
            weeklyCapacity,
            weeklyBooked,
            utilization: weeklyCapacity ? weeklyBooked / weeklyCapacity : 0,
            overloaded: snaps.filter((s) => s.status === "OVERLOADED").length,
            completed30: scores.reduce((a, p) => a + p.completedLast30, 0),
            hours30: scores.reduce((a, p) => a + p.hoursLast30, 0),
            onTime: scores.length ? scores.reduce((a, p) => a + p.onTimeRate, 0) / scores.length : null,
          };
        })
        .filter((r) => r.headcount > 0),
    [departments, employees, capacity, perf],
  );
  const total = (key) => rows.reduce((a, r) => a + r[key], 0);
  const utilization = total("weeklyBooked") / Math.max(total("weeklyCapacity"), 1);

  return (
    <div className="stack">
      <MetricGrid columns={4}>
        <MetricCard label="Headcount" value={total("headcount")} icon={Users} />
        <MetricCard
          label="Utilisation (next 5 days)"
          value={formatPercent(utilization)}
          icon={Gauge}
          tone={utilization > 1 ? "danger" : utilization > 0.85 ? "warning" : "success"}
        />
        <MetricCard label="Overloaded people" value={total("overloaded")} icon={Gauge} tone={total("overloaded") ? "danger" : "success"} />
        <MetricCard label="Hours logged (30d)" value={formatHours(total("hours30"))} icon={Timer} tone="violet" />
      </MetricGrid>
      <Panel title="Capacity by department" subtitle="Booked vs available hours over the next working days">
        <BarChart
          data={rows.map((r) => ({ label: r.department.name, values: { booked: r.weeklyBooked, free: Math.max(r.weeklyCapacity - r.weeklyBooked, 0) } }))}
          stacked
          series={[
            { key: "booked", label: "Booked", color: seriesColor(0) },
            { key: "free", label: "Available", color: seriesColor(1) },
          ]}
          formatValue={formatHours}
        />
      </Panel>
      <Panel flush>
        <DataTable
          rows={rows}
          getRowId={(r) => r.department.id}
          caption="Team analytics by department"
          initialSort={{ key: "util", dir: "desc" }}
          columns={[
            { key: "dept", header: "Department", primary: true, sortValue: (r) => r.department.name, render: (r) => <strong>{r.department.name}</strong> },
            { key: "people", header: "People", align: "right", sortValue: (r) => r.headcount, render: (r) => r.headcount },
            {
              key: "util",
              header: "Utilisation",
              align: "right",
              sortValue: (r) => r.utilization,
              render: (r) => <span className={r.utilization > 1 ? "mono text-danger" : r.utilization > 0.85 ? "mono text-warning" : "mono"}>{formatPercent(r.utilization)}</span>,
            },
            {
              key: "over",
              header: "Overloaded",
              align: "right",
              sortValue: (r) => r.overloaded,
              render: (r) => <span className={r.overloaded ? "text-danger" : "subtle"}>{r.overloaded}</span>,
            },
            { key: "done", header: "Done (30d)", align: "right", sortValue: (r) => r.completed30, render: (r) => r.completed30 },
            { key: "ontime", header: "On time", align: "right", sortValue: (r) => r.onTime ?? 0, render: (r) => (r.onTime === null ? "—" : formatPercent(r.onTime)) },
            {
              key: "hours",
              header: "Hours (30d)",
              align: "right",
              hideOnMobile: true,
              sortValue: (r) => r.hours30,
              render: (r) => <span className="mono">{formatHours(r.hours30)}</span>,
            },
          ]}
        />
      </Panel>
    </div>
  );
}
