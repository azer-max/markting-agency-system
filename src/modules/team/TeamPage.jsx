import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Gauge, Users } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { ROLES } from "@/config/roles";
import { usePerformanceMap } from "@/hooks/useBusinessInsights";
import { useCollection } from "@/hooks/useData";
import { usePermissions } from "@/hooks/useCurrentUser";
import { useCapacityMap } from "@/hooks/useInsights";
import { EmployeeCard } from "@/components/cards/EmployeeCard/EmployeeCard";
import { Select } from "@/components/ui/Field/Field";
import { PageHeader } from "@/components/ui/PageHeader/PageHeader";
import { SearchInput } from "@/components/ui/SearchInput/SearchInput";
import { EmptyState } from "@/components/ui/States/States";
import { Tabs } from "@/components/ui/Tabs/Tabs";
import { CapacityBoard } from "./components/CapacityBoard/CapacityBoard";

/** Team directory and capacity planning (?view=capacity). */
export default function TeamPage() {
  const { can } = usePermissions();
  const employees = useCollection("employees");
  const departments = useCollection("departments");
  const capacity = useCapacityMap();
  const performance = usePerformanceMap();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState("");
  const [role, setRole] = useState("");

  const canCapacity = can(P.CAPACITY_VIEW);
  const view = canCapacity && params.get("view") === "capacity" ? "capacity" : "directory";
  const setView = (v) => {
    const next = new URLSearchParams(params);
    if (v === "directory") next.delete("view");
    else next.set("view", v);
    setParams(next, { replace: true });
  };

  const depName = useMemo(() => new Map(departments.map((d) => [d.id, d.name])), [departments]);
  const active = employees.filter((e) => e.status !== "INACTIVE");
  const filtered = active.filter(
    (e) =>
      (!query || `${e.name} ${e.title} ${e.skills.join(" ")}`.toLowerCase().includes(query.toLowerCase())) &&
      (!department || e.departmentId === department) &&
      (!role || e.role === role),
  );
  const roles = Array.from(new Set(active.map((e) => e.role)));

  return (
    <div className="page">
      <PageHeader
        title="Team"
        description={`${active.length} people across ${departments.length} departments`}
        actions={
          canCapacity && (
            <Tabs
              variant="segmented"
              ariaLabel="Team view"
              value={view}
              onChange={setView}
              items={[
                { key: "directory", label: "Directory", icon: Users },
                { key: "capacity", label: "Capacity", icon: Gauge },
              ]}
            />
          )
        }
      />
      <div className="toolbar">
        <SearchInput className="toolbar__search" value={query} onChange={setQuery} placeholder="Search name, title, skill…" label="Search team" />
        <Select value={department} onChange={(e) => setDepartment(e.target.value)} aria-label="Department">
          <option value="">All departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </Select>
        <Select value={role} onChange={(e) => setRole(e.target.value)} aria-label="Role">
          <option value="">All roles</option>
          {roles.map((r) => (
            <option key={r} value={r}>
              {ROLES[r].label}
            </option>
          ))}
        </Select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={Users} title="Nobody matches" description="Try a different search or filter." />
      ) : view === "capacity" ? (
        <CapacityBoard employees={filtered} capacity={capacity} departments={depName} />
      ) : (
        <div className="card-grid">
          {filtered.map((e) => (
            <EmployeeCard
              key={e.id}
              employee={e}
              department={depName.get(e.departmentId)}
              capacity={canCapacity ? capacity.get(e.id) : undefined}
              performance={can(P.PERFORMANCE_VIEW) ? performance.get(e.id) : undefined}
            />
          ))}
        </div>
      )}
    </div>
  );
}
