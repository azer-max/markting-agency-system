import { useMemo } from "react";
import { CheckCheck, Clock, RotateCcw, Target } from "lucide-react";
import { seriesColor } from "@/lib/theme";
import { useNow } from "@/hooks/useNow";
import { isTaskDone } from "@/services/engines";
import { inBucket, weekBuckets } from "@/utils/buckets";
import { formatNumber, formatPercent } from "@/utils/format";
import { BarChart } from "@/components/charts/BarChart/BarChart";
import { MetricCard, MetricGrid } from "@/components/metrics/MetricCard/MetricCard";
import { Panel } from "@/components/ui/Panel/Panel";
import { ProgressBar } from "@/components/ui/Progress/Progress";
import { EmptyState } from "@/components/ui/States/States";
import "./ClientPerformance.css";

/** Delivery quality for one client plus campaign KPI attainment. */
export function ClientPerformance({ tasks, campaigns }) {
  const now = useNow();
  const stats = useMemo(() => {
    const done = tasks.filter(isTaskDone);
    const onTime = done.filter((t) => t.completedAt && new Date(t.completedAt) <= new Date(t.dueAt));
    const reviewed = tasks.filter((t) => t.approvalStatus === "APPROVED" || t.deliverableStage === "DELIVERED");
    const firstPass = reviewed.filter((t) => t.revisionCount === 0);
    const revisions = tasks.reduce((acc, t) => acc + t.revisionCount, 0);
    const weeks = weekBuckets(now, 8).map((b) => ({
      label: b.label,
      values: {
        completed: done.filter((t) => inBucket(t.completedAt, b)).length,
        late: done.filter((t) => inBucket(t.completedAt, b) && new Date(t.completedAt) > new Date(t.dueAt)).length,
      },
    }));
    return {
      done: done.length,
      onTimeRate: done.length ? onTime.length / done.length : 0,
      firstPassRate: reviewed.length ? firstPass.length / reviewed.length : 0,
      avgRevisions: tasks.length ? revisions / tasks.length : 0,
      weeks,
    };
  }, [tasks, now]);

  return (
    <div className="stack">
      <MetricGrid columns={4}>
        <MetricCard label="Delivered" value={stats.done} icon={CheckCheck} tone="success" />
        <MetricCard label="On-time delivery" value={formatPercent(stats.onTimeRate)} icon={Clock} tone={stats.onTimeRate >= 0.85 ? "success" : "warning"} />
        <MetricCard label="First-pass approval" value={formatPercent(stats.firstPassRate)} icon={Target} tone="primary" />
        <MetricCard label="Avg revisions / task" value={stats.avgRevisions.toFixed(1)} icon={RotateCcw} tone={stats.avgRevisions > 1.5 ? "warning" : "neutral"} />
      </MetricGrid>
      <div className="layout-grid">
        <div className="span-7">
          <Panel title="Deliveries per week" subtitle="Completed vs completed late · last 8 weeks">
            <BarChart
              data={stats.weeks}
              series={[
                { key: "completed", label: "Completed", color: seriesColor(1) },
                { key: "late", label: "Late", color: seriesColor(5) },
              ]}
            />
          </Panel>
        </div>
        <div className="span-5">
          <Panel title="Campaign KPIs">
            {campaigns.length === 0 ? (
              <EmptyState compact title="No campaigns" />
            ) : (
              <ul className="client-perf__kpis">
                {campaigns.map((c) => {
                  const ratio = c.kpiTarget ? c.kpiActual / c.kpiTarget : 0;
                  return (
                    <li key={c.id}>
                      <div className="client-perf__row">
                        <strong className="truncate">{c.name}</strong>
                        <span className="mono">{formatPercent(Math.min(ratio, 9.99))}</span>
                      </div>
                      <span className="subtle">
                        {c.kpi}: {formatNumber(c.kpiActual)} of {formatNumber(c.kpiTarget)}
                      </span>
                      <ProgressBar value={ratio} tone={ratio >= 1 ? "success" : ratio >= 0.6 ? "primary" : "warning"} size="sm" />
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
