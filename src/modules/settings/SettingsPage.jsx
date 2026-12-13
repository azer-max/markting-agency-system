import { useSearchParams } from "react-router-dom";
import { Bell, Gauge, Palette, Settings2, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader/PageHeader";
import { Tabs } from "@/components/ui/Tabs/Tabs";
import { BrandSettings } from "./sections/BrandSettings/BrandSettings";
import { NotificationSettings } from "./sections/NotificationSettings/NotificationSettings";
import { RolesMatrix } from "./sections/RolesMatrix/RolesMatrix";
import { SlaSettings } from "./sections/SlaSettings/SlaSettings";
import { SystemSettings } from "./sections/SystemSettings/SystemSettings";

const SECTIONS = [
  { key: "brand", label: "Brand", icon: Palette, Component: BrandSettings },
  { key: "system", label: "System", icon: Settings2, Component: SystemSettings },
  { key: "roles", label: "Roles & permissions", icon: ShieldCheck, Component: RolesMatrix },
  { key: "sla", label: "Task types & SLA", icon: Gauge, Component: SlaSettings },
  { key: "notifications", label: "Notifications", icon: Bell, Component: NotificationSettings },
];

/** Read-only view of the central configuration (src/config). Changes ship through version control. */
export default function SettingsPage() {
  const [params, setParams] = useSearchParams();
  const active = SECTIONS.find((s) => s.key === params.get("section")) ?? SECTIONS[0];
  const setSection = (key) => {
    const next = new URLSearchParams(params);
    next.set("section", key);
    setParams(next, { replace: true });
  };

  return (
    <div className="page">
      <PageHeader title="Settings" description="Central brand, system, role and SLA configuration. Values are defined once in src/config and used everywhere." />
      <Tabs ariaLabel="Settings sections" value={active.key} onChange={setSection} items={SECTIONS} />
      <active.Component />
    </div>
  );
}
