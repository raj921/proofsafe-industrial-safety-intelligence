const API_PREFIX = "/api/v1";

export class ApiError extends Error {
  constructor(message, status = 0, code = "NETWORK_ERROR") {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_PREFIX}${path}`, {
      headers: { Accept: "application/json", ...(options.headers ?? {}) },
      ...options,
    });
  } catch {
    throw new ApiError("The PROOFSAFE API is unavailable. Start the complete app with npm run dev.");
  }

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(body?.error?.message ?? "The API request failed", response.status, body?.error?.code);
  }
  return body;
}

export function getHealth(signal) {
  return request("/health", { signal });
}

export function getReplay(signal) {
  return request("/replay", { signal });
}

export function getDecisions(signal) {
  return request("/decisions?limit=8", { signal });
}

export function getGuidance(query, signal) {
  return request(`/guidance?q=${encodeURIComponent(query)}&limit=3`, { signal });
}

export function getAiSafetyBrief(snapshot, signal) {
  return request("/ai/safety-brief", {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ snapshot }),
  });
}

export function createIdempotencyKey() {
  if (globalThis.crypto?.randomUUID) return `proofsafe-${globalThis.crypto.randomUUID()}`;
  return `proofsafe-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export function createDecision({ snapshot, actionId, actor }, idempotencyKey) {
  return request("/decisions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify({ snapshot, actionId, actor }),
  });
}
