/**
 * In-process pub/sub. In production this is backed by a WebSocket channel;
 * the topic contract stays the same so UI subscribers don't change.
 */

const handlers = new Map();

export const eventBus = {
  publish(topic, payload) {
    handlers.get(topic)?.forEach((handler) => handler(payload));
  },
  subscribe(topic, handler) {
    if (!handlers.has(topic)) handlers.set(topic, new Set());
    handlers.get(topic).add(handler);
    return () => {
      handlers.get(topic)?.delete(handler);
    };
  },
};

export const toast = (message, tone = "success") => eventBus.publish("toast", { tone, message });
