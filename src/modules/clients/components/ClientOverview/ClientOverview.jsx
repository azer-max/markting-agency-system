import { AlertTriangle, CheckCheck, Globe, ListChecks, Mail, Phone, Receipt } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { PLATFORMS } from "@/config/taskTypes";
import { useLookups } from "@/hooks/useData";
import { usePermissions } from "@/hooks/useCurrentUser";
import { useInvoiceSummaries } from "@/hooks/useInsights";
import { useNow } from "@/hooks/useNow";
import { isTaskOpen } from "@/services/engines";
import { formatDate } from "@/utils/date";
import { formatMoney } from "@/utils/format";
import { MetricCard, MetricGrid } from "@/components/metrics/MetricCard/MetricCard";
import { TaskList } from "@/components/tasks/TaskList/TaskList";
import { Avatar } from "@/components/ui/Avatar/Avatar";
import { DefinitionList, Panel } from "@/components/ui/Panel/Panel";
import "./ClientOverview.css";

const CONTRACT = { RETAINER: "Monthly retainer", PROJECT: "Project based", HYBRID: "Hybrid" };
const BILLING = { MONTHLY: "Monthly", QUARTERLY: "Quarterly", MILESTONE: "Milestone" };

export function ClientOverview({ client, tasks, invoices }) {
  const { can } = usePermissions();
  const { employee } = useLookups();
  const summaries = useInvoiceSummaries();
  const now = useNow();
  const open = tasks.filter(isTaskOpen);
  const overdue = open.filter((t) => new Date(t.dueAt) < now);
  const approvals = open.filter((t) => t.approvalStatus === "PENDING_INTERNAL" || t.approvalStatus === "PENDING_CLIENT");
  const balance = invoices.reduce((acc, i) => acc + (summaries.get(i.id)?.balance ?? 0), 0);
  const showCommercial = can(P.INVOICES_VIEW) || can(P.CLIENTS_MANAGE);
  const am = employee.get(client.accountManagerId);

  return (
    <div className="stack">
      <MetricGrid columns={4}>
        <MetricCard label="Open tasks" value={open.length} icon={ListChecks} />
        <MetricCard label="Overdue" value={overdue.length} icon={AlertTriangle} tone={overdue.length ? "danger" : "success"} alert={overdue.length > 0} />
        <MetricCard label="Awaiting approval" value={approvals.length} icon={CheckCheck} tone="violet" />
        {showCommercial ? (
          <MetricCard label="Outstanding" value={formatMoney(balance)} icon={Receipt} tone={balance ? "warning" : "success"} />
        ) : (
          <MetricCard label="Delivered" value={tasks.filter((t) => t.deliverableStage === "DELIVERED").length} icon={CheckCheck} tone="success" />
        )}
      </MetricGrid>

      <div className="layout-grid">
        <div className="span-8 stack">
          <Panel title="Company profile">
            <DefinitionList
              columns={3}
              items={[
                { label: "Company type", value: client.companyType },
                { label: "Industry", value: client.industry },
                { label: "Location", value: `${client.address ? `${client.address}, ` : ""}${client.city}, ${client.country}` },
                {
                  label: "Website",
                  value: client.website ? (
                    <a href={client.website} target="_blank" rel="noreferrer" className="client-overview__link">
                      <Globe size={12} /> {client.website.replace(/^https?:\/\//, "")}
                    </a>
                  ) : null,
                },
                {
                  label: "Email",
                  value: (
                    <a href={`mailto:${client.email}`} className="client-overview__link">
                      <Mail size={12} /> {client.email}
                    </a>
                  ),
                },
                {
                  label: "Phone",
                  value: (
                    <a href={`tel:${client.phone}`} className="client-overview__link">
                      <Phone size={12} /> {client.phone}
                    </a>
                  ),
                },
              ]}
            />
          </Panel>
          {showCommercial && (
            <Panel title="Contract & billing">
              <DefinitionList
                columns={3}
                items={[
                  { label: "Contract type", value: CONTRACT[client.contractType] },
                  { label: "Monthly retainer", value: client.monthlyRetainer ? formatMoney(client.monthlyRetainer) : "—" },
                  { label: "Billing cycle", value: BILLING[client.billingCycle] },
                  { label: "Contract start", value: formatDate(client.contractStart) },
                  { label: "Contract end", value: formatDate(client.contractEnd) },
                  { label: "Payment terms", value: `Net ${client.paymentTermsDays} days` },
                ]}
              />
            </Panel>
          )}
          <Panel title="Open work" subtitle="Most urgent first" flush>
            <TaskList tasks={open} limit={8} emptyTitle="No open work for this client" />
          </Panel>
        </div>

        <div className="span-4 stack">
          <Panel title="People">
            <div className="client-overview__people">
              <div className="client-overview__person">
                <Avatar name={client.primaryContact.name} size="md" />
                <span>
                  <strong>{client.primaryContact.name}</strong>
                  <span className="subtle">{client.primaryContact.title} · Client contact</span>
                  <span className="subtle">{client.primaryContact.email}</span>
                </span>
              </div>
              {am && (
                <div className="client-overview__person">
                  <Avatar id={am.id} name={am.name} size="md" />
                  <span>
                    <strong>{am.name}</strong>
                    <span className="subtle">Account manager</span>
                    <span className="subtle">{am.email}</span>
                  </span>
                </div>
              )}
            </div>
          </Panel>
          <Panel title="Brand identity">
            <div className="client-overview__brand">
              <div>
                <span className="client-overview__label">Colors</span>
                <div className="client-overview__swatches">
                  {client.brand.colors.map((c) => (
                    <span key={c} className="client-overview__swatch" title={c}>
                      <span style={{ background: c }} aria-hidden />
                      <span className="mono">{c}</span>
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <span className="client-overview__label">Fonts</span>
                <p>{client.brand.fonts.join(", ")}</p>
              </div>
              <div>
                <span className="client-overview__label">Tone of voice</span>
                <p>{client.brand.toneOfVoice}</p>
              </div>
              {client.brand.guidelines.length > 0 && (
                <div>
                  <span className="client-overview__label">Brand rules</span>
                  <ul className="client-overview__rules">
                    {client.brand.guidelines.map((g) => (
                      <li key={g}>{g}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </Panel>
          <Panel title="Social accounts">
            {client.socialAccounts.length ? (
              <ul className="client-overview__social">
                {client.socialAccounts.map((s) => (
                  <li key={s.platform}>
                    <span className="client-overview__platform mono">{PLATFORMS[s.platform].short}</span>
                    <span>{PLATFORMS[s.platform].label}</span>
                    <span className="subtle mono">{s.handle}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="subtle">No social accounts linked.</p>
            )}
          </Panel>
          {client.notes && (
            <Panel title="Notes">
              <p className="client-overview__notes">{client.notes}</p>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
