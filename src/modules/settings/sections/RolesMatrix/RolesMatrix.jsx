import { useMemo } from "react";
import { Check } from "lucide-react";
import { PERMISSIONS } from "@/config/permissions";
import { ROLE_KEYS, ROLES } from "@/config/roles";
import { roleHasPermission } from "@/lib/auth/permissions";
import { Panel } from "@/components/ui/Panel/Panel";
import "./RolesMatrix.css";

/** Every role × permission, derived from config/roles and config/permissions. */
export function RolesMatrix() {
  const groups = useMemo(() => {
    const map = new Map();
    Object.values(PERMISSIONS).forEach((perm) => {
      const ns = perm.split(".")[0];
      map.set(ns, [...(map.get(ns) ?? []), perm]);
    });
    return Array.from(map.entries());
  }, []);

  return (
    <Panel
      flush
      title="Permission matrix"
      subtitle={`${ROLE_KEYS.length} roles · ${Object.keys(PERMISSIONS).length} permissions. New roles are added in config/roles without UI changes.`}
    >
      <div className="roles-matrix">
        <table>
          <caption className="visually-hidden">Role permissions</caption>
          <thead>
            <tr>
              <th scope="col">Permission</th>
              {ROLE_KEYS.map((key) => (
                <th key={key} scope="col" title={ROLES[key].description}>
                  {ROLES[key].label}
                </th>
              ))}
            </tr>
          </thead>
          {groups.map(([ns, perms]) => (
            <tbody key={ns}>
              <tr className="roles-matrix__group">
                <th scope="rowgroup" colSpan={ROLE_KEYS.length + 1}>
                  {ns}
                </th>
              </tr>
              {perms.map((perm) => (
                <tr key={perm}>
                  <th scope="row" className="mono">
                    {perm}
                  </th>
                  {ROLE_KEYS.map((key) => (
                    <td key={key}>
                      {roleHasPermission(key, perm) ? (
                        <Check size={14} className="text-success" aria-label="Granted" />
                      ) : (
                        <span className="roles-matrix__no" aria-label="Not granted" />
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </Panel>
  );
}
