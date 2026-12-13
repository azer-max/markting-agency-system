export const createId = (prefix) => `${prefix}_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;

export const createToken = () => Array.from({ length: 24 }, () => Math.floor(Math.random() * 36).toString(36)).join("");
