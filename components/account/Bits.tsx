"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, errText } from "@/lib/client";
import { useStore } from "../store/StoreProvider";
import { formObj, useSubmit } from "./useSubmit";

export function CartWishCounts({ which }: { which: "cart" | "wish" }) {
  const { cart, wish } = useStore();
  const n = which === "cart" ? cart.count : wish.size;
  return <>{which === "cart" ? `${n} ${n === 1 ? "item" : "items"}` : `${n} saved ${n === 1 ? "item" : "items"}`}</>;
}

export function SignOut() {
  const { signOut } = useStore();
  return <button className="obtn" id="signOut" onClick={() => signOut()}>Sign out</button>;
}

export function BuyAgain({ id, name, img, price }: { id: number; name: string; img: string; price: number }) {
  const { add } = useStore();
  return <button className="obtn sm" onClick={() => add({ id, name, img, price }, 1)}>Buy it again</button>;
}

export function CancelOrder({ orderNo }: { orderNo: string }) {
  const { showToast } = useStore();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(false);
  if (!sure) return <button className="lnk" onClick={() => setSure(true)}>Cancel order</button>;
  return (
    <span>
      Cancel this order?{" "}
      <button className="lnk" disabled={busy} onClick={async () => {
        setBusy(true);
        try {
          await api(`/orders/${encodeURIComponent(orderNo)}/cancel`, { method: "POST" });
          showToast("Order cancelled");
          router.refresh();
        } catch (e) {
          showToast(errText(e));
        }
        setBusy(false);
        setSure(false);
      }}>Yes, cancel</button>{" "}
      <button className="lnk" onClick={() => setSure(false)}>Keep it</button>
    </span>
  );
}

export function ProfileForm({ me }: { me: { name: string; phone: string; email: string | null } }) {
  const s = useSubmit();
  const { refresh } = useStore();
  return (
    <form id="fProf" className="af card" onSubmit={async (e) => {
      e.preventDefault();
      const f = e.currentTarget;
      const d = formObj(f);
      const ok = await s.run(async () => {
        const r = await api<{ message: string }>("/auth/profile", { method: "PATCH", body: { name: d.name, phone: d.phone, email: d.email ?? "", password: d.pw ?? "", currentPassword: d.current ?? "" } });
        return r.message;
      });
      if (ok) { (f.elements.namedItem("pw") as HTMLInputElement).value = ""; (f.elements.namedItem("current") as HTMLInputElement).value = ""; refresh(); }
    }}>
      <label>Name<input name="name" required defaultValue={me.name} maxLength={80} /></label>
      <label>Mobile number<input name="phone" required defaultValue={me.phone} maxLength={17} /></label>
      <label>Email<input name="email" type="email" defaultValue={me.email ?? ""} maxLength={200} /></label>
      <label>New password <small>(leave blank to keep)</small><input name="pw" type="password" minLength={6} maxLength={200} autoComplete="new-password" /></label>
      <label>Current password <small>(needed to change mobile, email or password)</small><input name="current" type="password" maxLength={200} autoComplete="current-password" /></label>
      <p className="aerr" role="status">{s.error ?? s.ok}</p>
      <button className="abtn" disabled={s.pending}>{s.pending ? "Saving…" : "Save changes"}</button>
    </form>
  );
}
