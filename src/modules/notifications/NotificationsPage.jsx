import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, CheckCheck } from "lucide-react";
import { NOTIFICATION_TYPES } from "@/config/notifications";
import { useCollection } from "@/hooks/useData";
import { useRequiredUser } from "@/hooks/useCurrentUser";
import { markAllNotificationsRead, markNotificationRead } from "@/services/notification.service";
import { NotificationItem } from "@/components/notifications/NotificationCenter/NotificationCenter";
import { Button } from "@/components/ui/Button/Button";
import { Select } from "@/components/ui/Field/Field";
import { PageHeader } from "@/components/ui/PageHeader/PageHeader";
import { Panel } from "@/components/ui/Panel/Panel";
import { EmptyState } from "@/components/ui/States/States";
import { Tabs } from "@/components/ui/Tabs/Tabs";

export default function NotificationsPage() {
  const user = useRequiredUser();
  const navigate = useNavigate();
  const all = useCollection("notifications");
  const [filter, setFilter] = useState("unread");
  const [type, setType] = useState("");

  const mine = useMemo(() => all.filter((n) => n.recipientId === user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [all, user.id]);
  const unread = mine.filter((n) => !n.readAt);
  const shown = (filter === "unread" ? unread : mine).filter((n) => !type || n.type === type);

  const open = (n) => {
    if (!n.readAt) markNotificationRead(n.id);
    if (n.link) navigate(n.link);
  };

  return (
    <div className="page">
      <PageHeader
        title="Notifications"
        description="In-app alerts for assignments, deadlines, approvals, leave and payments"
        actions={
          <Button icon={CheckCheck} disabled={!unread.length} onClick={() => markAllNotificationsRead(user.id)}>
            Mark all read
          </Button>
        }
      />
      <div className="toolbar">
        <Tabs
          variant="segmented"
          ariaLabel="Notification filter"
          value={filter}
          onChange={setFilter}
          items={[
            { key: "unread", label: "Unread", count: unread.length },
            { key: "all", label: "All", count: mine.length },
          ]}
        />
        <Select value={type} onChange={(e) => setType(e.target.value)} aria-label="Type">
          <option value="">All types</option>
          {Object.entries(NOTIFICATION_TYPES).map(([k, t]) => (
            <option key={k} value={k}>
              {t.label}
            </option>
          ))}
        </Select>
      </div>
      <Panel flush>
        {shown.length ? (
          <div className="stack">
            {shown.map((n) => (
              <NotificationItem key={n.id} notification={n} onOpen={open} />
            ))}
          </div>
        ) : (
          <EmptyState icon={Bell} title={filter === "unread" ? "You're all caught up" : "No notifications yet"} />
        )}
      </Panel>
    </div>
  );
}
