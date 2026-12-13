import { SYSTEM_CONFIG } from "@/config/system";
import { formatPercent } from "@/utils/format";
import { DefinitionList, Panel } from "@/components/ui/Panel/Panel";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function SystemSettings() {
  const c = SYSTEM_CONFIG;
  return (
    <div className="layout-grid">
      <Panel className="span-6" title="Organization & locale">
        <DefinitionList
          columns={1}
          items={[
            { label: "Organization", value: c.organizationName },
            { label: "Organization ID", value: <span className="mono">{c.organizationId}</span> },
            { label: "Timezone", value: c.defaultTimezone },
            { label: "Currency", value: c.currency },
            { label: "Date / time format", value: `${c.dateFormat} · ${c.timeFormat}` },
            { label: "Billing address", value: c.organizationDetails.address },
          ]}
        />
      </Panel>
      <Panel className="span-6" title="Working time & capacity">
        <DefinitionList
          columns={1}
          items={[
            { label: "Working hours", value: `${c.workingHours.start}–${c.workingHours.end}` },
            { label: "Working days", value: c.workingDays.map((d) => WEEKDAYS[d]).join(", ") },
            { label: "Default daily capacity", value: `${c.defaultDailyCapacityHours}h` },
            {
              label: "Capacity thresholds",
              value: `Available < ${formatPercent(c.capacityThresholds.available)} · Normal ≤ ${formatPercent(c.capacityThresholds.normal)} · Busy ≤ ${formatPercent(c.capacityThresholds.busy)}`,
            },
            { label: "Late after", value: `${c.attendance.lateAfterMinutes} minutes` },
            { label: "Meeting conflict window", value: `${c.meetingConflictWindowMinutes} minutes` },
          ]}
        />
      </Panel>
      <Panel className="span-6" title="SLA warnings">
        <DefinitionList
          columns={1}
          items={[
            { label: "First warning", value: `${c.slaWarnings.firstWarningHours}h before due` },
            { label: "Second warning", value: `${c.slaWarnings.secondWarningHours}h before due` },
            { label: "Critical", value: `${c.slaWarnings.criticalWarningHours}h before due` },
            { label: "Escalate to emergency", value: `${c.slaWarnings.emergencyAfterOverdueHours}h after overdue` },
            { label: "SLA sweep interval", value: `${c.workers.slaSweepIntervalMs / 1000}s` },
          ]}
        />
      </Panel>
      <Panel className="span-6" title="Finance & payroll">
        <DefinitionList
          columns={1}
          items={[
            { label: "Default tax", value: `${c.finance.defaultTaxPct}%` },
            { label: "Low-margin threshold", value: `${c.finance.lowMarginThresholdPct}%` },
            { label: "Loaded cost multiplier", value: `× ${c.finance.loadedCostMultiplier}` },
            { label: "Overtime multiplier", value: `× ${c.payroll.overtimeMultiplier}` },
            { label: "Working days per month", value: c.payroll.workingDaysPerMonth },
          ]}
        />
      </Panel>
    </div>
  );
}
