export const API_BASE = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");

export const WS_BASE = (
  import.meta.env.VITE_WS_URL ||
  `${window.location.protocol === "https:" ? "wss" : "ws"}://${window.location.hostname}${window.location.port ? `:${window.location.port}` : ""}/ws`
).replace(/\/$/, "");
