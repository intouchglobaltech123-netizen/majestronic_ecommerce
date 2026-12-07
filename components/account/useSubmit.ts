"use client";
import { useState } from "react";
import { errText } from "@/lib/client";

/** Small helper for forms that call the API: pending flag + error/ok message. */
export function useSubmit() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const run = async (fn: () => Promise<string | void>) => {
    setPending(true);
    setError(null);
    setOk(null);
    try {
      const m = await fn();
      if (m) setOk(m);
      return true;
    } catch (e) {
      setError(errText(e));
      return false;
    } finally {
      setPending(false);
    }
  };
  return { pending, error, ok, run, setError };
}

export const formObj = (f: HTMLFormElement) => Object.fromEntries(new FormData(f)) as Record<string, string>;
