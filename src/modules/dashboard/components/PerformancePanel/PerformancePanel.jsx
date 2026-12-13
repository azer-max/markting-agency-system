import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Award } from "lucide-react";
import { usePerformanceMap } from "@/hooks/useBusinessInsights";
import { useCollection } from "@/hooks/useData";
import { formatPercent } from "@/utils/format";
import { Avatar } from "@/components/ui/Avatar/Avatar";
import { Panel } from "@/components/ui/Panel/Panel";
import { ProgressRing } from "@/components/ui/Progress/Progress";
import "./PerformancePanel.css";

export function PerformancePanel({ limit = 6 }) {
  const employees = useCollection("employees");
  const perf = usePerformanceMap();
  const rows = useMemo(
    () =>
      employees
        .filter((e) => perf.has(e.id) && perf.get(e.id).completed > 0)
        .map((e) => ({ e, p: perf.get(e.id) }))
        .sort((a, b) => b.p.score - a.p.score),
    [employees, perf],
  );

  return (
    <Panel title="Employee performance" subtitle="On-time delivery, revisions, estimate accuracy" icon={Award} flush link={{ to: "/performance", label: "All" }}>
      <ul className="perf-panel">
        {rows.slice(0, limit).map(({ e, p }) => (
          <li key={e.id}>
            <Link to={`/team/${e.id}`} className="perf-panel__row">
              <Avatar id={e.id} name={e.name} size="sm" />
              <span className="perf-panel__name">
                <span className="truncate">{e.name}</span>
                <span className="subtle truncate">
                  {p.completedLast30} done (30d) · {formatPercent(p.onTimeRate)} on time · {p.avgRevisions.toFixed(1)} rev
                </span>
              </span>
              <ProgressRing value={p.score / 100} size={34} stroke={3} tone={p.score >= 80 ? "success" : p.score >= 60 ? "warning" : "danger"} label={String(p.score)} />
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
