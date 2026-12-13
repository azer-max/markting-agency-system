import { clamp } from "@/utils/format";
import "./Progress.css";

export function ProgressBar({ value, tone = "primary", label, size = "md" }) {
  const pct = clamp(value, 0, 100);
  return (
    <div className={`progress progress--${size}`} data-tone={tone} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <span className="progress__fill" style={{ transform: `scaleX(${pct / 100})` }} />
    </div>
  );
}

export function ProgressRing({ value, size = 40, stroke = 4, tone = "primary", label }) {
  const pct = clamp(value, 0, 100);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <span className="progress-ring" data-tone={tone} style={{ width: size, height: size }} role="img" aria-label={label ?? `${Math.round(pct)}%`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle className="progress-ring__track" cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} fill="none" />
        <circle
          className="progress-ring__value"
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct / 100)}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span className="progress-ring__label" style={{ fontSize: Math.max(9, size * 0.26) }}>
        {Math.round(pct)}
      </span>
    </span>
  );
}
