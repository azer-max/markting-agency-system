import { useNavigate } from "react-router-dom";
import { AlertTriangle, CalendarOff, Clock, Gauge } from "lucide-react";
import { CAPACITY_STATUSES } from "@/config/statuses";
import { formatHours } from "@/utils/date";
import { CapacityBar, CapacityStatusBadge } from "@/components/indicators/CapacityBar/CapacityBar";
import { MetricCard, MetricGrid } from "@/components/metrics/MetricCard/MetricCard";
import { DataTable } from "@/components/tables/DataTable/DataTable";
import { PersonLabel } from "@/components/ui/Avatar/Avatar";
import "./CapacityBoard.css";

const STATUS_ORDER = Object.keys(CAPACITY_STATUSES);

/** Workload table: today's load, the next working days and free hours, most loaded first. */
export function CapacityBoard({ employees, capacity, departments }) {
  const navigate = useNavigate();
  const rows = employees.filter((e) => capacity.has(e.id));
  const snaps = rows.map((e) => capacity.get(e.id));
  const count = (status) => snaps.filter((s) => s.status === status).length;

  return (
    <div className="stack">
      <MetricGrid columns={4}>
        <MetricCard label="Overloaded" value={count("OVERLOADED")} icon={AlertTriangle} tone={count("OVERLOADED") ? "danger" : "success"} alert={count("OVERLOADED") > 0} />
        <MetricCard label="Busy" value={count("BUSY")} icon={Gauge} tone="warning" />
        <MetricCard label="Free hours this week" value={formatHours(snaps.reduce((a, s) => a + s.weeklyAvailable, 0))} icon={Clock} tone="success" />
        <MetricCard label="On leave" value={count("ON_LEAVE")} icon={CalendarOff} tone="neutral" />
      </MetricGrid>
      <DataTable
        rows={rows}
        getRowId={(e) => e.id}
        onRowClick={(e) => navigate(`/team/${e.id}`)}
        caption="Team capacity"
        initialSort={{ key: "load", dir: "desc" }}
        rowTone={(e) => (capacity.get(e.id).status === "OVERLOADED" ? "danger" : undefined)}
        columns={[
          {
            key: "person",
            header: "Person",
            primary: true,
            sortValue: (e) => e.name,
            render: (e) => <PersonLabel id={e.id} name={e.name} subtitle={`${e.title} · ${departments.get(e.departmentId) ?? ""}`} />,
          },
          {
            key: "status",
            header: "Status",
            sortValue: (e) => STATUS_ORDER.indexOf(capacity.get(e.id).status),
            render: (e) => <CapacityStatusBadge snapshot={capacity.get(e.id)} />,
          },
          {
            key: "load",
            header: "Today",
            width: "220px",
            sortValue: (e) => capacity.get(e.id).utilization,
            render: (e) => <CapacityBar load={capacity.get(e.id).today} />,
          },
          {
            key: "week",
            header: "Next days",
            hideOnMobile: true,
            render: (e) => (
              <span className="capacity-board__days" aria-label="Load per working day">
                {capacity.get(e.id).week.map((d) => (
                  <span key={d.date} data-tone={CAPACITY_STATUSES[d.status].tone} title={`${d.date}: ${formatHours(d.booked)} / ${formatHours(d.capacity)}`} />
                ))}
              </span>
            ),
          },
          {
            key: "free",
            header: "Free (week)",
            align: "right",
            sortValue: (e) => capacity.get(e.id).weeklyAvailable,
            render: (e) => <span className="mono">{formatHours(capacity.get(e.id).weeklyAvailable)}</span>,
          },
          {
            key: "over",
            header: "Over (week)",
            align: "right",
            hideOnMobile: true,
            sortValue: (e) => capacity.get(e.id).weeklyOverloaded,
            render: (e) => {
              const over = capacity.get(e.id).weeklyOverloaded;
              return <span className={over ? "mono text-danger" : "mono subtle"}>{over ? formatHours(over) : "—"}</span>;
            },
          },
          { key: "tasks", header: "Active tasks", align: "right", sortValue: (e) => capacity.get(e.id).activeTasks, render: (e) => capacity.get(e.id).activeTasks },
        ]}
      />
    </div>
  );
}
