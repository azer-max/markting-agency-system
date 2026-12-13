import { useMemo } from "react";
import { CAPACITY_STATUSES } from "@/config/statuses";
import { ROLES } from "@/config/roles";
import { useCollection } from "@/hooks/useData";
import { useCapacityMap } from "@/hooks/useInsights";
import { formatHours } from "@/utils/date";
import { Select } from "@/components/ui/Field/Field";

/** Assignment picker with live capacity; employees on leave are disabled. */
export function AssigneePicker({ id, value, onChange, disabled, allowEmpty = true }) {
  const employees = useCollection("employees");
  const capacity = useCapacityMap();

  const grouped = useMemo(() => {
    const groups = new Map();
    employees.filter((e) => e.status !== "INACTIVE" && e.role !== "OWNER").forEach((e) => groups.set(ROLES[e.role].label, [...(groups.get(ROLES[e.role].label) ?? []), e]));
    return Array.from(groups.entries());
  }, [employees]);

  return (
    <Select id={id} value={value ?? ""} disabled={disabled} onChange={(e) => onChange(e.target.value || null)}>
      {allowEmpty && <option value="">Unassigned</option>}
      {grouped.map(([group, people]) => (
        <optgroup key={group} label={group}>
          {people.map((e) => {
            const snap = capacity.get(e.id);
            const onLeave = snap?.status === "ON_LEAVE" || e.status === "ON_LEAVE";
            const status = snap ? CAPACITY_STATUSES[snap.status].label : "";
            return (
              <option key={e.id} value={e.id} disabled={onLeave && e.id !== value}>
                {e.name} — {onLeave ? "On leave" : `${status}, ${formatHours(snap?.today.available ?? 0)} free`}
              </option>
            );
          })}
        </optgroup>
      ))}
    </Select>
  );
}
