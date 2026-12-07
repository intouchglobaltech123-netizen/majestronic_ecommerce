"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { useSubmit } from "../account/useSubmit";

export function UtrForm({ orderNo }: { orderNo: string }) {
  const { pending, error, run } = useSubmit();
  const router = useRouter();
  return (
    <form className="af" style={{ marginTop: 14 }} onSubmit={async (e) => {
      e.preventDefault();
      const utr = String(new FormData(e.currentTarget).get("utr") ?? "");
      if (await run(() => api(`/orders/${encodeURIComponent(orderNo)}/payment`, { body: { utr } }).then(() => {}))) router.refresh();
    }}>
      <label>
        UTR / transaction reference number
        <input name="utr" required inputMode="text" autoComplete="off" minLength={12} maxLength={26} pattern="[0-9A-Za-z ]{12,26}" placeholder="12-digit UTR from your UPI app" />
      </label>
      <p className="small">Find it in your UPI app under the payment details (called UTR, UPI Ref No. or Transaction ID).</p>
      {error && <p className="aerr" role="alert">{error}</p>}
      <button className="abtn" disabled={pending}>{pending ? "Submitting…" : "I have paid – submit reference"}</button>
    </form>
  );
}

export function CopyText({ text, label }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="lnk" onClick={async () => {
      try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); } catch {}
    }}>{done ? "Copied" : label ?? "Copy"}</button>
  );
}

export function PayCountdown({ until }: { until: string }) {
  const end = new Date(until);
  return (
    <p className="small">
      Please pay by <b>{end.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })}</b>{" "}
      ({end.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" })}). Unpaid orders are cancelled after that and the items go back on sale.
    </p>
  );
}
