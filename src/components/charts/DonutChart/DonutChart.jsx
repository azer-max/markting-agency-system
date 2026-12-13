import { seriesColor } from "@/lib/theme";
import "./DonutChart.css";

export function DonutChart({ slices, size = 132, thickness = 16, center, formatValue = (n) => String(Math.round(n)) }) {
  const total = slices.reduce((acc, s) => acc + s.value, 0) || 1;
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="donut">
      <div className="donut__figure" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={slices.map((s) => `${s.label}: ${formatValue(s.value)}`).join(", ")}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" className="donut__track" strokeWidth={thickness} />
          {slices.map((s, i) => {
            const len = (s.value / total) * c;
            const el = (
              <circle
                key={s.label}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={s.color ?? seriesColor(i)}
                strokeWidth={thickness}
                strokeDasharray={`${Math.max(len - 1.5, 0)} ${c - Math.max(len - 1.5, 0)}`}
                strokeDashoffset={-offset}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
              />
            );
            offset += len;
            return el;
          })}
        </svg>
        {center && <div className="donut__center">{center}</div>}
      </div>
      <ul className="donut__legend">
        {slices.map((s, i) => (
          <li key={s.label}>
            <i style={{ background: s.color ?? seriesColor(i) }} />
            <span className="donut__label">{s.label}</span>
            <span className="donut__value">{formatValue(s.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
