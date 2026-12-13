import { SLA_STATES } from "@/config/statuses";
import { useNow } from "@/hooks/useNow";
import { evaluateSla } from "@/services/engines";
import { formatDuration } from "@/utils/date";
import { clamp } from "@/utils/format";
import "./SLAIndicator.css";

/** SLA window consumption bar with state label (e.g. "Warning · 2h 10m left"). */
export function SLAIndicator({ task, compact }) {
  const now = useNow();
  const sla = evaluateSla(task, now);
  const meta = SLA_STATES[sla.state];
  const pct = sla.state === "MET" ? 100 : clamp(sla.consumed * 100, 0, 100);
  const detail =
    sla.state === "MET" || sla.state === "MISSED" ? meta.label : sla.remainingMs >= 0 ? `${formatDuration(sla.remainingMs)} left` : `${formatDuration(sla.remainingMs)} over`;

  return (
    <div className="sla" data-tone={meta.tone} title={`${task.slaHours}h SLA · ${meta.label}`}>
      {!compact && (
        <div className="sla__labels">
          <span className="sla__state">{meta.label}</span>
          <span className="sla__detail">{detail}</span>
        </div>
      )}
      <div className="sla__track" role="meter" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={`SLA ${meta.label}, ${detail}`}>
        <span className="sla__fill" style={{ transform: `scaleX(${pct / 100})` }} />
      </div>
    </div>
  );
}
