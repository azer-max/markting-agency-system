import { CalendarDays, CalendarPlus, Mail, Phone } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { ROLES } from "@/config/roles";
import { EMPLOYEE_STATUSES, WORK_MODES } from "@/config/statuses";
import { useEntity } from "@/hooks/useData";
import { usePermissions } from "@/hooks/useCurrentUser";
import { useCapacityMap } from "@/hooks/useInsights";
import { globalModals } from "@/lib/ui/globalModals";
import { CapacityStatusBadge } from "@/components/indicators/CapacityBar/CapacityBar";
import { StatusBadge } from "@/components/indicators/StatusBadge/StatusBadge";
import { Button, ButtonLink } from "@/components/ui/Button/Button";
import { PageHeader } from "@/components/ui/PageHeader/PageHeader";
import "./EmployeeHeader.css";

export function EmployeeHeader({ employee, isSelf }) {
  const { can } = usePermissions();
  const department = useEntity("departments", employee.departmentId);
  const capacity = useCapacityMap().get(employee.id);

  return (
    <PageHeader
      title={employee.name}
      breadcrumbs={can(P.TEAM_VIEW) ? [{ label: "Team", to: "/team" }, { label: employee.name }] : undefined}
      description={
        <span className="employee-header__meta">
          <span>{employee.title}</span>
          <span>·</span>
          <span>{ROLES[employee.role].label}</span>
          {department && (
            <>
              <span>·</span>
              <span>{department.name}</span>
            </>
          )}
          <StatusBadge map={EMPLOYEE_STATUSES} value={employee.status} />
          <StatusBadge map={WORK_MODES} value={employee.workMode} />
          {can(P.CAPACITY_VIEW) && <CapacityStatusBadge snapshot={capacity} />}
        </span>
      }
      meta={
        <span className="employee-header__contact">
          <a href={`mailto:${employee.email}`}>
            <Mail size={13} aria-hidden /> {employee.email}
          </a>
          <a href={`tel:${employee.phone.replace(/\s/g, "")}`}>
            <Phone size={13} aria-hidden /> {employee.phone}
          </a>
        </span>
      }
      actions={
        <>
          {(isSelf || can(P.CAPACITY_VIEW)) && (
            <ButtonLink variant="ghost" icon={CalendarDays} to={`/calendar?mode=team&employee=${employee.id}`}>
              Calendar
            </ButtonLink>
          )}
          {!isSelf && can(P.MEETINGS_SCHEDULE) && (
            <Button icon={CalendarPlus} onClick={() => globalModals.open({ kind: "scheduleMeeting", defaults: { attendeeIds: [employee.id] } })}>
              Meeting
            </Button>
          )}
        </>
      }
    />
  );
}
