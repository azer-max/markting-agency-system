import { AlertOctagon, ArrowDown, ArrowUp, ChevronsUp, Minus, Siren } from "lucide-react";
import { PRIORITIES, PROJECT_HEALTH } from "@/config/statuses";
import { Badge } from "@/components/ui/Badge/Badge";

/** Renders any centrally-configured status map entry (task, invoice, leave, …). */
export function StatusBadge({ map, value, dot = true }) {
  const meta = map[value];
  if (!meta) return null;
  return (
    <Badge tone={meta.tone} dot={dot}>
      {meta.label}
    </Badge>
  );
}

const PRIORITY_ICONS = { LOW: ArrowDown, NORMAL: Minus, HIGH: ArrowUp, URGENT: ChevronsUp, EMERGENCY: Siren };

export function PriorityBadge({ priority, compact }) {
  const meta = PRIORITIES[priority];
  return (
    <Badge
      tone={meta.tone}
      icon={PRIORITY_ICONS[priority]}
      variant={priority === "EMERGENCY" ? "solid" : "soft"}
      pulse={priority === "EMERGENCY"}
      title={`Priority: ${meta.label}`}
    >
      {compact ? null : meta.label}
    </Badge>
  );
}

export function HealthBadge({ health }) {
  const meta = PROJECT_HEALTH[health];
  return (
    <Badge
      tone={meta.tone}
      dot={health !== "EMERGENCY"}
      icon={health === "EMERGENCY" ? AlertOctagon : undefined}
      variant={health === "EMERGENCY" ? "solid" : "soft"}
      pulse={health === "EMERGENCY"}
    >
      {meta.label}
    </Badge>
  );
}
