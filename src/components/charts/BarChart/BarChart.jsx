import { seriesColor } from "@/lib/theme";
import "./BarChart.css";

/** Grouped or stacked vertical bar chart (pure SVG/CSS, no chart library). */
export function BarChart({ data, series, height = 180, formatValue = (n) => String(Math.round(n)), stacked }) {
  const totals = data.map((d) => (stacked ? series.reduce((acc, s) => acc + (d.values[s.key] ?? 0), 0) : Math.max(...series.map((s) => d.values[s.key] ?? 0))));
  const max = Math.max(...totals, 1);
  const ticks = [1, 0.5, 0];

  return (
    <div className="bar-chart">
      <div className="bar-chart__plot" style={{ height }}>
        <div className="bar-chart__grid" aria-hidden>
          {ticks.map((t) => (
            <div key={t} className="bar-chart__gridline" style={{ bottom: `${t * 100}%` }}>
              <span>{formatValue(max * t)}</span>
            </div>
          ))}
        </div>
        <div className="bar-chart__groups">
          {data.map((d) => (
            <div key={d.label} className={`bar-chart__group ${stacked ? "bar-chart__group--stacked" : ""}`}>
              {series.map((s, i) => {
                const v = d.values[s.key] ?? 0;
                return (
                  <span
                    key={s.key}
                    className="bar-chart__bar"
                    style={{ height: `${(v / max) * 100}%`, background: s.color ?? seriesColor(i) }}
                    title={`${d.label} · ${s.label}: ${formatValue(v)}`}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="bar-chart__labels">
        {data.map((d) => (
          <span key={d.label}>{d.label}</span>
        ))}
      </div>
      {series.length > 1 && (
        <div className="bar-chart__legend">
          {series.map((s, i) => (
            <span key={s.key}>
              <i style={{ background: s.color ?? seriesColor(i) }} />
              {s.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
