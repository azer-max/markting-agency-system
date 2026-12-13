import { useMemo } from "react";
import { AlarmClock, CircleDollarSign, Gauge, ListChecks, Percent, Repeat, TrendingUp } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { TASK_STATUSES } from "@/config/statuses";
import { useAgencyFinancials } from "@/hooks/useBusinessInsights";
import { useCollection } from "@/hooks/useData";
import { usePermissions } from "@/hooks/useCurrentUser";
import { useCapacityMap } from "@/hooks/useInsights";
import { useNow } from "@/hooks/useNow";
import { seriesColor, toneColor } from "@/lib/theme";
import { isTaskDone } from "@/services/engines";
import { inBucket, weekBuckets } from "@/utils/buckets";
import { toDate } from "@/utils/date";
import { formatCompactMoney, formatPercent } from "@/utils/format";
import { BarChart } from "@/components/charts/BarChart/BarChart";
import { DonutChart } from "@/components/charts/DonutChart/DonutChart";
import { RevenuePanel } from "@/components/finance/RevenuePanel/RevenuePanel";
import { MetricCard, MetricGrid } from "@/components/metrics/MetricCard/MetricCard";
import { Panel } from "@/components/ui/Panel/Panel";

/** Delivery throughput for everyone with analytics access; financial panels only with finance permissions. */
export function AgencyAnalytics() {
  const { can } = usePermissions();
  const tasks = useCollection("tasks");
  const capacity = useCapacityMap();
  const fin = useAgencyFinancials();
  const now = useNow();
  const showMoney = can(P.INVOICES_VIEW);

  const live = tasks.filter((t) => !t.deletedAt);
  const done = live.filter((t) => isTaskDone(t) && t.completedAt);
  const onTime = done.filter((t) => toDate(t.completedAt) <= toDate(t.dueAt));
  const snaps = Array.from(capacity.values());
  const utilization =
    snaps.reduce((a, s) => a + s.weeklyBooked, 0) /
    Math.max(
      snaps.reduce((a, s) => a + s.weeklyCapacity, 0),
      1,
    );

  const throughput = useMemo(
    () =>
      weekBuckets(now, 8).map((b) => ({
        label: b.label,
        values: { created: live.filter((t) => inBucket(t.createdAt, b)).length, completed: done.filter((t) => inBucket(t.completedAt, b)).length },
      })),
    [live, done, now],
  );
  const byStatus = Object.entries(TASK_STATUSES)
    .map(([key, s]) => ({ label: s.label, value: live.filter((t) => t.status === key).length, color: toneColor(s.tone) }))
    .filter((s) => s.value > 0);

  return (
    <div className="stack">
      <MetricGrid columns={showMoney ? 6 : 3}>
        {showMoney && <MetricCard label="MRR" value={formatCompactMoney(fin.mrr)} icon={Repeat} />}
        {showMoney && <MetricCard label="Revenue (90d)" value={formatCompactMoney(fin.revenue90)} icon={CircleDollarSign} tone="success" />}
        {showMoney && can(P.FINANCE_PROFITABILITY) && (
          <MetricCard label="Net margin (90d)" value={`${Math.round(fin.netMarginPct)}%`} icon={Percent} tone={fin.netMarginPct >= 15 ? "success" : "warning"} />
        )}
        <MetricCard
          label="On-time delivery"
          value={formatPercent(done.length ? onTime.length / done.length : 1)}
          icon={AlarmClock}
          tone="success"
          hint={`${done.length} completed tasks`}
        />
        <MetricCard label="Open tasks" value={live.filter((t) => !isTaskDone(t) && t.status !== "CANCELLED").length} icon={ListChecks} tone="primary" />
        <MetricCard label="Utilisation (week)" value={formatPercent(utilization)} icon={Gauge} tone={utilization > 1 ? "danger" : utilization > 0.85 ? "warning" : "success"} />
      </MetricGrid>
      {showMoney && <RevenuePanel monthly={fin.monthly} />}
      <div className="layout-grid">
        <Panel className="span-8" title="Throughput" subtitle="Tasks created vs completed per week" icon={TrendingUp}>
          <BarChart
            data={throughput}
            series={[
              { key: "created", label: "Created", color: seriesColor(2) },
              { key: "completed", label: "Completed", color: seriesColor(1) },
            ]}
          />
        </Panel>
        <Panel className="span-4" title="Work by status">
          <DonutChart slices={byStatus} size={150} center={<span className="mono">{live.length}</span>} />
        </Panel>
      </div>
    </div>
  );
}
