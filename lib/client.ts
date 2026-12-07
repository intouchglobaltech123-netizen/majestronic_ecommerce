"use client";
// Browser-side calls to the backend through the website's own /api proxy (same origin, so the
// httpOnly session cookie is sent automatically). X-MZ marks the request as coming from our own pages (CSRF guard).
export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function api<T>(path: string, opts: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: opts.method ?? (opts.body !== undefined ? "POST" : "GET"),
    headers: { "x-mz": "1", ...(opts.body !== undefined ? { "content-type": "application/json" } : {}) },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    signal: opts.signal,
    credentials: "same-origin",
  });
  const data = (await res.json().catch(() => ({}))) as { message?: string | string[] };
  if (!res.ok) {
    const m = data.message;
    throw new ApiError(res.status, Array.isArray(m) ? m.join(" ") : m || (res.status === 429 ? "Too many requests. Please wait a moment." : "Something went wrong. Please try again."));
  }
  return data as T;
}

/** Error message for UI from anything thrown by api(). */
export const errText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Please try again.");
