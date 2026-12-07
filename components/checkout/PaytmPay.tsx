"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api, errText } from "@/lib/client";

type Start = { paid: true } | { paid: false; mid: string; orderId: string; txnToken: string; amount: string; scriptUrl: string };
type CheckoutJS = { onLoad?: (cb: () => void) => void; init: (c: unknown) => Promise<unknown>; invoke: () => void; close?: () => void };
declare global { interface Window { Paytm?: { CheckoutJS?: CheckoutJS } } }

/** Loads Paytm's checkout script once. */
function loadScript(src: string) {
  return new Promise<CheckoutJS>((resolve, reject) => {
    const ready = () => {
      const c = window.Paytm?.CheckoutJS;
      if (!c) return reject(new Error("Paytm checkout did not load."));
      if (c.onLoad) c.onLoad(() => resolve(c));
      else resolve(c);
    };
    if (window.Paytm?.CheckoutJS) return ready();
    const s = document.createElement("script");
    s.src = src;
    s.crossOrigin = "anonymous";
    s.onload = ready;
    s.onerror = () => reject(new Error("Could not reach Paytm. Check your internet connection and try again."));
    document.body.appendChild(s);
  });
}

/**
 * "Pay with UPI" through Paytm. The payment is confirmed only by our backend asking Paytm's status API;
 * this component just opens the checkout and keeps checking until the order is confirmed.
 */
export function PaytmPay({ orderNo, amountText, autoStart }: { orderNo: string; amountText: string; autoStart: boolean }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "opening" | "waiting">("idle");
  const [error, setError] = useState<string | null>(null);
  const poll = useRef<ReturnType<typeof setInterval>>(undefined);
  const started = useRef(false);

  const check = useCallback(async () => {
    try {
      const r = await api<{ status: string }>(`/orders/${encodeURIComponent(orderNo)}/paytm/check`, { method: "POST" });
      if (r.status !== "PENDING_PAYMENT") {
        clearInterval(poll.current);
        router.refresh();
      }
    } catch {}
  }, [orderNo, router]);

  const startPolling = useCallback(() => {
    clearInterval(poll.current);
    let n = 0;
    poll.current = setInterval(() => {
      if (++n > 120) clearInterval(poll.current); // 10 minutes
      check();
    }, 5000);
  }, [check]);

  const pay = useCallback(async () => {
    setError(null);
    setState("opening");
    try {
      const s = await api<Start>(`/orders/${encodeURIComponent(orderNo)}/paytm`, { method: "POST" });
      if (s.paid) return router.refresh();
      const checkout = await loadScript(s.scriptUrl);
      await checkout.init({
        root: "",
        flow: "DEFAULT",
        data: { orderId: s.orderId, token: s.txnToken, tokenType: "TXN_TOKEN", amount: s.amount },
        merchant: { redirect: true }, // after payment Paytm returns the customer to our callback, which confirms with Paytm
        handler: {
          notifyMerchant: (event: string) => {
            if (event === "APP_CLOSED") { setState("waiting"); check(); }
          },
        },
      });
      checkout.invoke();
      setState("waiting");
      startPolling();
    } catch (e) {
      setState("idle");
      setError(errText(e));
    }
  }, [orderNo, router, check, startPolling]);

  useEffect(() => {
    if (autoStart && !started.current) {
      started.current = true;
      pay();
    }
    return () => clearInterval(poll.current);
  }, [autoStart, pay]);

  return (
    <div className="sum-card" style={{ textAlign: "left", margin: "18px 0" }}>
      <h2 style={{ fontSize: 20, marginBottom: 6 }}>Pay {amountText} with UPI</h2>
      <p className="small" style={{ marginBottom: 12 }}>Google Pay, PhonePe, Paytm, BHIM or any UPI app. Secured by Paytm. Your order is confirmed automatically as soon as the payment goes through.</p>
      <button className="abtn" style={{ width: "100%" }} disabled={state === "opening"} onClick={pay}>
        {state === "opening" ? <><span className="mz-spin" /> Opening payment…</> : state === "waiting" ? "Open payment again" : `Pay ${amountText} now`}
      </button>
      {state === "waiting" && (
        <p className="mz-note" style={{ marginTop: 12 }}>
          <span className="mz-spin" /> Waiting for your payment… This page updates by itself once it is done.{" "}
          <a href="#" onClick={(e) => { e.preventDefault(); check(); }}>Check now</a>
        </p>
      )}
      {error && <p className="aerr" role="alert">{error}</p>}
    </div>
  );
}
