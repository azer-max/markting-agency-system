import { PERMISSIONS as P } from "@/config/permissions";
import { ValidationError } from "@/lib/errors";
import { addDays, toDayKey } from "@/utils/date";
import { logActivity } from "./activity.service";
import { authorize, nameOf } from "./auth.service";
import { repos } from "./repositories";

export function createClient(actorId, input) {
  authorize(actorId, P.CLIENTS_MANAGE);
  if (!input.companyName.trim()) throw new ValidationError("Company name is required.");
  const now = new Date();
  const client = repos.clients.insert({
    companyName: input.companyName.trim(),
    companyType: input.companyType,
    industry: input.industry,
    website: input.website,
    phone: input.phone,
    email: input.email,
    address: "",
    country: input.country,
    city: input.city,
    primaryContact: { name: input.contactName, title: "", email: input.contactEmail, phone: "" },
    accountManagerId: input.accountManagerId,
    contractType: input.contractType,
    monthlyRetainer: input.monthlyRetainer,
    contractStart: toDayKey(now),
    contractEnd: toDayKey(addDays(now, 365)),
    billingCycle: input.contractType === "PROJECT" ? "MILESTONE" : "MONTHLY",
    paymentTermsDays: input.paymentTermsDays,
    status: "ONBOARDING",
    notes: "",
    brand: { colors: [], fonts: [], toneOfVoice: "", guidelines: [] },
    socialAccounts: [],
  });
  logActivity({
    actorId,
    action: "client.created",
    entityType: "client",
    entityId: client.id,
    clientId: client.id,
    summary: `${nameOf(actorId)} added client ${client.companyName}`,
  });
  return client;
}

export function createProject(actorId, input) {
  authorize(actorId, P.PROJECTS_MANAGE);
  if (!input.name.trim()) throw new ValidationError("Project name is required.");
  const client = repos.clients.get(input.clientId);
  const code = `${(client?.companyName ?? "PRJ")
    .replace(/[^A-Za-z]/g, "")
    .slice(0, 2)
    .toUpperCase()}-${input.name
    .replace(/[^A-Za-z]/g, "")
    .slice(0, 3)
    .toUpperCase()}`;
  const project = repos.projects.insert({ ...input, code, status: "PLANNING", healthOverride: null, teamIds: [] });
  logActivity({
    actorId,
    action: "project.created",
    entityType: "project",
    entityId: project.id,
    clientId: project.clientId,
    summary: `${nameOf(actorId)} created project ${project.name}`,
  });
  return project;
}

export function setProjectHealthOverride(actorId, projectId, health) {
  authorize(actorId, P.PROJECTS_MANAGE);
  const project = repos.projects.update(projectId, { healthOverride: health });
  logActivity({
    actorId,
    action: "project.health",
    entityType: "project",
    entityId: projectId,
    clientId: project.clientId,
    summary: health ? `${nameOf(actorId)} set ${project.name} health to ${health}` : `${nameOf(actorId)} reset ${project.name} health to automatic`,
  });
}

export function createCampaign(actorId, input) {
  authorize(actorId, P.CAMPAIGNS_MANAGE);
  if (!input.name.trim()) throw new ValidationError("Campaign name is required.");
  const campaign = repos.campaigns.insert({ ...input, kpiActual: 0, status: "DRAFT", teamIds: [] });
  logActivity({
    actorId,
    action: "campaign.created",
    entityType: "campaign",
    entityId: campaign.id,
    clientId: campaign.clientId,
    summary: `${nameOf(actorId)} created campaign ${campaign.name}`,
  });
  return campaign;
}
