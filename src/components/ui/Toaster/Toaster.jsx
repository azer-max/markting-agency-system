import { useEffect, useState } from "react";
import { AlertTriangle, Bell, CheckCircle2, Info, Siren, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { NOTIFICATION_TYPES } from "@/config/notifications";
import { useSessionUserId } from "@/hooks/useCurrentUser";
import { eventBus } from "@/lib/realtime/eventBus";
import "./Toaster.css";

const ICONS = { success: CheckCircle2, danger: AlertTriangle, info: Info, warning: Bell, emergency: Siren };
let counter = 0;

/** Live toasts for UI feedback and real-time notifications addressed to the current user. */
export function Toaster() {
  const [items, setItems] = useState([]);
  const userId = useSessionUserId();
  const navigate = useNavigate();

  useEffect(() => {
    const push = (item) => {
      const id = ++counter;
      setItems((list) => [...list.slice(-3), { ...item, id }]);
      setTimeout(() => setItems((list) => list.filter((t) => t.id !== id)), item.tone === "emergency" ? 9000 : 4500);
    };
    const offToast = eventBus.subscribe("toast", ({ tone, message }) => push({ tone, title: message }));
    const offNotification = eventBus.subscribe("notification.created", (n) => {
      if (n.recipientId !== userId) return;
      const tone = NOTIFICATION_TYPES[n.type].tone;
      push({ tone: n.type === "EMERGENCY" ? "emergency" : tone === "danger" ? "danger" : tone === "warning" ? "warning" : "info", title: n.title, body: n.body, link: n.link });
    });
    return () => {
      offToast();
      offNotification();
    };
  }, [userId]);

  return (
    <div className="toaster" aria-live="polite">
      {items.map((t) => {
        const Icon = ICONS[t.tone];
        return (
          <div key={t.id} className={`toast toast--${t.tone}`} role={t.tone === "danger" || t.tone === "emergency" ? "alert" : "status"}>
            <Icon size={16} className="toast__icon" aria-hidden />
            <button type="button" className="toast__content" onClick={() => t.link && navigate(t.link)} disabled={!t.link}>
              <span className="toast__title">{t.title}</span>
              {t.body && <span className="toast__body">{t.body}</span>}
            </button>
            <button type="button" className="toast__close" aria-label="Dismiss" onClick={() => setItems((list) => list.filter((x) => x.id !== t.id))}>
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
