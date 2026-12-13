import { NAVIGATION } from "@/config/navigation";
import { usePermissions } from "@/hooks/useCurrentUser";
import { AccessDenied } from "@/components/ui/States/States";

const NAV_PERMISSIONS = new Map(NAVIGATION.flatMap((g) => g.items).map((i) => [i.path, i.anyOf]));

/** Route guard. Permissions default to the navigation entry for `path` so they're defined once. */
export function RequirePermission({ path, anyOf, children }) {
  const { canAny } = usePermissions();
  const required = anyOf ?? (path ? NAV_PERMISSIONS.get(path) : undefined) ?? [];
  if (required.length && !canAny(required)) return <AccessDenied />;
  return <>{children}</>;
}
