import { Briefcase } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { useProjectProfitabilityMap } from "@/hooks/useBusinessInsights";
import { useLookups } from "@/hooks/useData";
import { usePermissions } from "@/hooks/useCurrentUser";
import { useProjectHealthMap } from "@/hooks/useInsights";
import { useVisibleProjects } from "@/hooks/useScopedData";
import { ProjectCard } from "@/components/cards/ProjectCard/ProjectCard";
import { EmptyState } from "@/components/ui/States/States";

export function ClientProjects({ clientId }) {
  const { can } = usePermissions();
  const projects = useVisibleProjects().filter((p) => p.clientId === clientId);
  const health = useProjectHealthMap();
  const profit = useProjectProfitabilityMap();
  const { employee, client } = useLookups();

  if (!projects.length) return <EmptyState icon={Briefcase} title="No projects yet" description="Projects created for this client appear here." />;
  return (
    <div className="card-grid">
      {projects.map((p) => (
        <ProjectCard
          key={p.id}
          project={p}
          clientName={client.get(p.clientId)?.companyName ?? ""}
          health={health.get(p.id)}
          team={p.teamIds.map((id) => employee.get(id)).filter(Boolean)}
          profit={can(P.FINANCE_PROFITABILITY) ? profit.get(p.id) : undefined}
        />
      ))}
    </div>
  );
}
