import "server-only";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import type { Me } from "./types";

// Server-side calls from Next.js pages to the NestJS backend.
// Public catalog data is cached by Next (tag "catalog", refreshed when the backend calls /api/revalidate).
// Personal data forwards the visitor's cookies so the backend knows who is asking.
const BACKEND = process.env.BACKEND_URL ?? "http://localhost:4000";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function call<T>(path: string, init: RequestInit & { next?: { revalidate?: number | false; tags?: string[] } }): Promise<T> {
  const res = await fetch(`${BACKEND}/api${path}`, init);
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { message?: string | string[] };
    throw new ApiError(res.status, Array.isArray(body.message) ? body.message.join(" ") : (body.message ?? res.statusText));
  }
  return (await res.json()) as T;
}

/** Public catalog data, cached for `revalidate` seconds and refreshed on demand. */
export async function publicApi<T>(path: string, revalidate = 600) {
  // Hosts build the site where the backend can't be reached, so leave these pages to the first visit.
  if (process.env.NEXT_PHASE === "phase-production-build") await connection();
  return call<T>(path, { next: { revalidate, tags: ["catalog"] } });
}

/** Personal data: forwards the visitor's cookies and IP, never cached. */
export async function userApi<T>(path: string): Promise<T> {
  const h = await headers();
  return call<T>(path, {
    cache: "no-store",
    headers: {
      cookie: (await cookies()).toString(),
      "x-forwarded-for": h.get("x-forwarded-for") ?? "",
    },
  });
}

/** 404 page when the backend says the thing doesn't exist. */
export async function orNotFound<T>(p: Promise<T>): Promise<T> {
  try {
    return await p;
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) notFound();
    throw e;
  }
}

export async function getMe(): Promise<Me | null> {
  return (await userApi<{ user: Me | null }>("/auth/me")).user;
}

/** For pages that need a signed-in customer: sends guests to /login and back afterwards. */
export async function requireUser(next: string) {
  const u = await getMe();
  if (!u) redirect(`/login?next=${encodeURIComponent(next)}`);
  return u;
}

export async function requireAdmin() {
  const u = await getMe();
  if (!u) redirect("/login?next=/admin");
  if (u.role !== "ADMIN") redirect("/");
  return u;
}
