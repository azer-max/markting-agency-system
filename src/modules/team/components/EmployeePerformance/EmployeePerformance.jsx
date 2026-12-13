import { useMemo } from "react";
import { AlarmClock, Award, CheckCircle2, RotateCcw, Target, Timer } from "lucide-react";
import { usePerformanceMap } from "@/hooks/useBusinessInsights";
import { useCollection } from "@/hooks/useData";
import { useNow } from "@/hooks/useNow";
import { isTaskDone } from "@/services/engines";
import { inBucket, weekBuckets } from "@/utils/buckets";
import { formatHours, toDate } from "@/utils/date";
import { formatPercent } from "@/utils/format";
import { BarChart } from "@/components/charts/BarChart/BarChart";
import { MetricCard, MetricGrid } from "@/components/metrics/MetricCard/MetricCard";
import { Panel } from "@/components/ui/Panel/Panel";
import { EmptyState } from "@/components/ui/States/States";
import { seriesColor } from "@/lib/theme";

/** Delivery quality for one person. Aggregates only — individual task details stay permission-scoped. */
export function EmployeePerformance({ employee }) {
  const perf = usePerformanceMap().get(employee.id);
  const tasks = useCollection("tasks");
  const timeEntries = useCollection("timeEntries");
  const now = useNow();

  const weekly = useMemo(() => {
    const done = tasks.filter((t) => t.assigneeId === employee.id && isTaskDone(t) && t.completedAt);
    return weekBuckets(now, 8).map((b) => {
      const inWeek = done.filter((t) => inBucket(t.completedAt, b));
      const late = inWeek.filter((t) => toDate(t.completedAt) > toDate(t.dueAt)).length;
      const hours = timeEntries.filter((e) => e.employeeId === employee.id && inBucket(e.startedAt, b)).reduce((a, e) => a + e.hours, 0);
      return { label: b.label, values: { onTime: inWeek.length - late, late, hours } };
    });
  }, [tasks, timeEntries, employee.id, now]);

  if (!perf) return <EmptyState icon={Award} title="No performance data" description="Performance is tracked for production staff with assigned work." />;

  return (
    <div className="stack">
      <MetricGrid columns={6}>
        <MetricCard label="Score" value={perf.score} icon={Award} tone={perf.score >= 80 ? "success" : perf.score >= 60 ? "warning" : "danger"} hint="On-time, quality, accuracy, backlog" />
        <MetricCard label="On-time rate" value={formatPercent(perf.onTimeRate)} icon={AlarmClock} tone={perf.onTimeRate >= 0.85 ? "success" : "warning"} />
        <MetricCard label="Avg. revisions" value={perf.avgRevisions.toFixed(1)} icon={RotateCcw} tone={perf.avgRevisions <= 1 ? "success" : "warning"} />
        <MetricCard label="Estimate accuracy" value={formatPercent(perf.estimateAccuracy)} icon={Target} />
        <MetricCard label="Completed (30d)" value={perf.completedLast30} icon={CheckCircle2} tone="success" hint={`${perf.active} active · ${perf.overdue} overdue`} />
        <MetricCard label="Hours logged (30d)" value={formatHours(perf.hoursLast30)} icon={Timer} tone="violet" />
      </MetricGrid>
      <div className="layout-grid">
        <Panel className="span-6" title="Completed per week" subtitle="On time vs. late">
          <BarChart
            data={weekly}
            stacked
            series={[
              { key: "onTime", label: "On time", color: seriesColor(1) },
              { key: "late", label: "Late", color: seriesColor(3) },
            ]}
          />
        </Panel>
        <Panel className="span-6" title="Hours logged per week">
          <BarChart data={weekly} series={[{ key: "hours", label: "Hours", color: seriesColor(0) }]} formatValue={formatHours} />
        </Panel>
      </div>
    </div>
  );
}
