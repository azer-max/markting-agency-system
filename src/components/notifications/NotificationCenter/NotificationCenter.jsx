import { useEffect, useMemo, useRef, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { NOTIFICATION_TYPES } from "@/config/notifications";
import { useCollection } from "@/hooks/useData";
import { useRequiredUser } from "@/hooks/useCurrentUser";
import { useNow } from "@/hooks/useNow";
import { markAllNotificationsRead, markNotificationRead } from "@/services/notification.service";
import { formatRelative } from "@/utils/date";
import { cx } from "@/utils/classNames";
import { IconButton } from "@/components/ui/Button/Button";
import { EmptyState } from "@/components/ui/States/States";
import "./NotificationCenter.css";

export function NotificationItem({ notification, onOpen }) {
  const now = useNow();
  const meta = NOTIFICATION_TYPES[notification.type];
  return (
    <button
      type="button"
      className={cx("notif", !notification.readAt && "notif--unread", notification.type === "EMERGENCY" && "notif--emergency")}
      onClick={() => onOpen(notification)}
      data-tone={meta.tone}
    >
      <span className="notif__marker" aria-hidden />
      <span className="notif__content">
        <span className="notif__type">{meta.label}</span>
        <span className="notif__title">{notification.title}</span>
        <span className="notif__body">{notification.body}</span>
      </span>
      <span className="notif__time">{formatRelative(notification.createdAt, now)}</span>
    </button>
  );
}

/** Bell + popover of the latest in-app notifications (updates live). */
export function NotificationCenter() {
  const user = useRequiredUser();
  const all = useCollection("notifications");
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();

  const mine = useMemo(() => all.filter((n) => n.recipientId === user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [all, user.id]);
  const unread = mine.filter((n) => !n.readAt).length;

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const openNotification = (n) => {
    if (!n.readAt) markNotificationRead(n.id);
    setOpen(false);
    if (n.link) navigate(n.link);
  };

  return (
    <div className="notif-center" ref={ref}>
      <IconButton icon={Bell} label={`Notifications (${unread} unread)`} badge={unread} onClick={() => setOpen((o) => !o)} aria-expanded={open} />
      {open && (
        <div className="notif-center__panel" role="dialog" aria-label="Notifications">
          <header className="notif-center__header">
            <span>Notifications</span>
            <button type="button" className="notif-center__mark" onClick={() => markAllNotificationsRead(user.id)} disabled={!unread}>
              <CheckCheck size={13} /> Mark all read
            </button>
          </header>
          <div className="notif-center__list">
            {mine.length ? (
              mine.slice(0, 12).map((n) => <NotificationItem key={n.id} notification={n} onOpen={openNotification} />)
            ) : (
              <EmptyState compact icon={Bell} title="You're all caught up" />
            )}
          </div>
          <Link to="/notifications" className="notif-center__all" onClick={() => setOpen(false)}>
            View all notifications
          </Link>
        </div>
      )}
    </div>
  );
}
