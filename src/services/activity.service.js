import { repos } from "./repositories";

/** Writes to the immutable audit trail. */
export function logActivity(input) {
  return repos.activity.append({
    actorId: input.actorId,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    summary: input.summary,
    clientId: input.clientId ?? null,
    metadata: input.metadata ?? {},
  });
}
