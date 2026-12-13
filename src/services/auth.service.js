import { roleHasPermission } from "@/lib/auth/permissions";
import { ForbiddenError } from "@/lib/errors";
import { repos } from "./repositories";

/** Authorization guard used by every service (mirrors API permission middleware). */
export function authorize(actorId, permission) {
  const actor = repos.employees.get(actorId);
  if (!actor) throw new ForbiddenError("Unknown user.");
  if (!roleHasPermission(actor.role, permission)) throw new ForbiddenError();
  return actor;
}

export function can(actorId, permission) {
  const actor = repos.employees.get(actorId);
  return Boolean(actor && roleHasPermission(actor.role, permission));
}

export const employeesWith = (permission) => repos.employees.list().filter((e) => e.status !== "INACTIVE" && roleHasPermission(e.role, permission));

export const nameOf = (id) => (id ? (repos.employees.get(id)?.name ?? "Unknown") : "System");
