import { eventBus } from "@/lib/realtime/eventBus";
import { repos } from "./repositories";

/** Fan-out to in-app (+ email/WhatsApp channels via delivery workers in production). */
export function notify({ recipientIds, type, title, body, link = null, excludeId = null }) {
  const unique = Array.from(new Set(recipientIds.filter((id) => Boolean(id) && id !== excludeId)));
  return unique.map((recipientId) => {
    const notification = repos.notifications.insert({
      recipientId,
      type,
      title,
      body,
      link,
      readAt: null,
      channels: type === "EMERGENCY" ? ["IN_APP", "EMAIL", "WHATSAPP"] : ["IN_APP", "EMAIL"],
    });
    eventBus.publish("notification.created", notification);
    return notification;
  });
}

export function markNotificationRead(id) {
  repos.notifications.update(id, { readAt: new Date().toISOString() });
}

export function markAllNotificationsRead(recipientId) {
  const now = new Date().toISOString();
  repos.notifications
    .list()
    .filter((n) => n.recipientId === recipientId && !n.readAt)
    .forEach((n) => repos.notifications.update(n.id, { readAt: now }));
}
