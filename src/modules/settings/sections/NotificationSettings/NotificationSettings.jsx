import { NOTIFICATION_CHANNELS, NOTIFICATION_TYPES } from "@/config/notifications";
import { Badge } from "@/components/ui/Badge/Badge";
import { DefinitionList, Panel } from "@/components/ui/Panel/Panel";

export function NotificationSettings() {
  return (
    <div className="layout-grid">
      <Panel className="span-4" title="Channels">
        <DefinitionList
          columns={1}
          items={Object.entries(NOTIFICATION_CHANNELS).map(([key, ch]) => ({
            key,
            label: ch.label,
            value: ch.enabledByDefault ? <Badge tone="success">On by default</Badge> : <Badge>Off</Badge>,
          }))}
        />
      </Panel>
      <Panel className="span-8" title="Event types">
        <ul className="chips">
          {Object.entries(NOTIFICATION_TYPES).map(([key, t]) => (
            <li key={key} data-tone={t.tone}>
              {t.label}
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
