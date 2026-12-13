import { Link } from "react-router-dom";
import { CLIENT_STATUSES } from "@/config/statuses";
import { isLowMargin } from "@/services/engines";
import { formatCompactMoney } from "@/utils/format";
import { StatusBadge } from "@/components/indicators/StatusBadge/StatusBadge";
import { Avatar } from "@/components/ui/Avatar/Avatar";
import "./ClientCard.css";

export function ClientCard({ client, accountManager, activeProjects, openTasks, balance, profit }) {
  return (
    <Link to={`/clients/${client.id}`} className="client-card">
      <div className="client-card__head">
        <span className="client-card__logo" aria-hidden style={{ background: client.brand.colors[0] }}>
          {client.companyName.slice(0, 1)}
        </span>
        <span className="client-card__name">
          <strong className="truncate">{client.companyName}</strong>
          <span className="subtle truncate">
            {client.industry} · {client.city}
          </span>
        </span>
        <StatusBadge map={CLIENT_STATUSES} value={client.status} />
      </div>
      <dl className="client-card__stats">
        <div>
          <dt>Retainer</dt>
          <dd className="mono">{client.monthlyRetainer ? formatCompactMoney(client.monthlyRetainer) : "—"}</dd>
        </div>
        <div>
          <dt>Projects</dt>
          <dd>{activeProjects}</dd>
        </div>
        <div>
          <dt>Open tasks</dt>
          <dd>{openTasks}</dd>
        </div>
        {profit !== undefined && (
          <div>
            <dt>Margin</dt>
            <dd className={isLowMargin(profit) ? "text-warning" : undefined}>{profit.revenue ? `${Math.round(profit.marginPct)}%` : "—"}</dd>
          </div>
        )}
      </dl>
      <div className="client-card__foot">
        {accountManager && (
          <span className="client-card__am">
            <Avatar id={accountManager.id} name={accountManager.name} size="xs" />
            <span className="truncate">{accountManager.name}</span>
          </span>
        )}
        {balance !== undefined && balance > 0 && <span className="client-card__balance mono">{formatCompactMoney(balance)} due</span>}
      </div>
    </Link>
  );
}
