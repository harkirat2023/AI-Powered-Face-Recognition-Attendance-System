import { API_BASE } from "./config";

let clerkGetTokenFn = null;

export function setClerkTokenProvider(fn) {
  clerkGetTokenFn = fn;
}

export async function apiFetch(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`;
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  // Attach Clerk Token if available
  if (clerkGetTokenFn) {
    try {
      const token = await clerkGetTokenFn();
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }
    } catch (e) {
      console.warn("Clerk token acquisition notice:", e);
    }
  }

  // Pass active professor identity headers if stored in localStorage
  const localProf = localStorage.getItem("visionmark_prof_id");
  if (localProf) {
    headers["X-User-Id"] = localProf;
  }
  const localProfName = localStorage.getItem("visionmark_prof_name");
  if (localProfName) {
    headers["X-User-Name"] = localProfName;
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let errorDetail = `Request failed (${res.status})`;
    try {
      const errorJson = await res.json();
      errorDetail = errorJson.detail || errorDetail;
    } catch {
      // Ignore text fallback
    }
    throw new Error(errorDetail);
  }

  // Handle blob responses (e.g. CSV)
  if (options.responseType === "blob") {
    return res.blob();
  }

  return res.json();
}
