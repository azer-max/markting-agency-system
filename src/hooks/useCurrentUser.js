import { useCallback, useSyncExternalStore } from "react";
import { ROLES } from "@/config/roles";
import { roleHasAny, roleHasPermission } from "@/lib/auth/permissions";
import { session } from "@/lib/session";
import { useEntity } from "./useData";

export function useSessionUserId() {
  return useSyncExternalStore(session.subscribe, session.getUserId);
}

export function useCurrentUser() {
  return useEntity("employees", useSessionUserId());
}

/** Signed-in user (components under the authenticated layout only). */
export function useRequiredUser() {
  const user = useCurrentUser();
  if (!user) throw new Error("useRequiredUser used outside an authenticated route");
  return user;
}

export function usePermissions() {
  const user = useCurrentUser();
  const can = useCallback((permission) => Boolean(user && roleHasPermission(user.role, permission)), [user]);
  const canAny = useCallback((permissions) => Boolean(user && roleHasAny(user.role, permissions)), [user]);
  return { user, role: user ? ROLES[user.role] : null, can, canAny };
}
