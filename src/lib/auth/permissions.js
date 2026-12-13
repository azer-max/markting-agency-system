import { ROLES } from "@/config/roles";

function grantMatches(grant, permission) {
  if (grant === "*" || grant === permission) return true;
  if (grant.endsWith(".*")) return permission.startsWith(grant.slice(0, -1));
  return false;
}

export function roleHasPermission(role, permission) {
  return ROLES[role].permissions.some((grant) => grantMatches(grant, permission));
}

export const roleHasAny = (role, permissions) => permissions.some((p) => roleHasPermission(role, p));
