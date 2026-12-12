"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { formObj, useSubmit } from "../account/useSubmit";

function Msg({ error, ok }: { error: string | null; ok: string | null }) {
  return error ? <p className="err">{error}</p> : ok ? <p className="msg">{ok}</p> : null;
}

/** Runs an admin API call, shows the result and reloads the page data. */
function useAdmin() {
  const s = useSubmit();
  const router = useRouter();
  const call = (path: string, body: unknown, method = "POST") =>
    s.run(async () => {
      const r = await api<{ message?: string }>(path, { method, body });
      router.refresh();
      return r.message;
    });
  return { ...s, call };
}

export function PaymentReview({ paymentId, amount }: { paymentId: string; amount: string }) {
  const a = useAdmin();
  return (
    <div>
      <p className="muted">Open your bank / UPI app and check that a credit of exactly <b>{amount}</b> with this UTR has arrived before verifying.</p>
      <form className="inline" onSubmit={(e) => { e.preventDefault(); a.call(`/admin/payments/${paymentId}/verify`, { note: formObj(e.currentTarget).note }); }}>
        <input name="note" placeholder="Note (optional)" maxLength={300} />
        <button className="b ok" disabled={a.pending}>✓ Payment received – confirm order</button>
      </form>
      <form className="inline" style={{ marginTop: 8 }} onSubmit={(e) => { e.preventDefault(); a.call(`/admin/payments/${paymentId}/reject`, { note: formObj(e.currentTarget).note }); }}>
        <input name="note" placeholder="Reason shown to customer" maxLength={300} style={{ flex: 1 }} />
        <button className="b no" disabled={a.pending}>✗ Not received – reject</button>
      </form>
      <Msg error={a.error} ok={a.ok} />
    </div>
  );
}

export function Advance({ orderId, status }: { orderId: string; status: string }) {
  const a = useAdmin();
  const next = status === "PLACED" ? "CONFIRMED" : status === "CONFIRMED" ? "SHIPPED" : status === "SHIPPED" ? "DELIVERED" : null;
  if (!next) return <Msg error={a.error} ok={a.ok} />;
  return (
    <form className="inline" onSubmit={(e) => {
      e.preventDefault();
      const d = formObj(e.currentTarget);
      a.call(`/admin/orders/${orderId}/advance`, { to: next, courier: d.courier ?? "", trackingNo: d.trackingNo ?? "" });
    }}>
      {next === "SHIPPED" && (<><input name="courier" placeholder="Courier (e.g. DTDC)" maxLength={60} /><input name="trackingNo" placeholder="Tracking number" maxLength={60} required /></>)}
      <button className="b" disabled={a.pending}>{next === "CONFIRMED" ? "Confirm COD order (called customer)" : next === "SHIPPED" ? "Mark shipped" : "Mark delivered"}</button>
      <Msg error={a.error} ok={a.ok} />
    </form>
  );
}

export function CancelForm({ orderId }: { orderId: string }) {
  const a = useAdmin();
  const [open, setOpen] = useState(false);
  if (!open) return <button className="b no" onClick={() => setOpen(true)}>Cancel order…</button>;
  return (
    <form className="inline" onSubmit={(e) => { e.preventDefault(); a.call(`/admin/orders/${orderId}/cancel`, { note: formObj(e.currentTarget).reason }); }}>
      <input name="reason" placeholder="Reason (shown to customer)" maxLength={300} style={{ flex: 1 }} />
      <button className="b no" disabled={a.pending}>Cancel and return stock</button>
      <Msg error={a.error} ok={a.ok} />
    </form>
  );
}

/** Inline stock / price (rupees) editor in the product table. */
export function QuickEdit({ id, field, value }: { id: number; field: "stock" | "price"; value: number }) {
  const [v, setV] = useState(String(value));
  const [saved, setSaved] = useState(String(value));
  const [err, setErr] = useState(false);
  const [pending, start] = useTransition();
  const dirty = v !== saved;
  return (
    <input
      className="qe"
      type="number"
      min={0}
      step={field === "price" ? "0.01" : "1"}
      value={v}
      aria-label={field}
      title={err ? "Not saved" : undefined}
      style={err ? { borderColor: "#8A1F1F" } : dirty ? { borderColor: "#E58A62" } : pending ? { opacity: 0.5 } : undefined}
      onChange={(e) => setV(e.target.value)}
      onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
      onBlur={() => {
        if (!dirty || v === "" || Number(v) < 0) return;
        const body = field === "stock" ? { stock: Math.trunc(Number(v)) } : { price: Math.round(Number(v) * 100) };
        start(async () => {
          try {
            await api(`/admin/products/${id}/quick`, { method: "PATCH", body });
            setSaved(v);
            setErr(false);
          } catch {
            setErr(true);
          }
        });
      }}
    />
  );
}

export type AdminProduct = {
  id?: number; name: string; displayName: string | null; summary: string; description: string; brand: string | null;
  categoryId: number; price: number; mrp: number | null; stock: number; images: string[]; isActive: boolean;
  videos: string[]; documents: { title: string; url: string }[];
};

const lines = (s?: string) => (s ?? "").split("\n").map((x) => x.trim()).filter(Boolean);

export function ProductForm({ p, categories }: { p: AdminProduct | null; categories: { id: number; name: string }[] }) {
  const a = useSubmit();
  const router = useRouter();
  const d: AdminProduct = p ?? { name: "", displayName: "", summary: "", description: "", brand: "", categoryId: categories[0]?.id, price: 0, mrp: null, stock: 0, images: [], videos: [], documents: [], isActive: true };
  return (
    <form className="adm-box" onSubmit={(e) => {
      e.preventDefault();
      const f = formObj(e.currentTarget);
      const body = {
        name: f.name, displayName: f.displayName || null, summary: f.summary, description: f.description ?? "", brand: f.brand || null,
        categoryId: Number(f.categoryId), price: Math.round(Number(f.price) * 100), mrp: f.mrp ? Math.round(Number(f.mrp) * 100) : null,
        stock: Math.trunc(Number(f.stock)), images: lines(f.images), isActive: f.isActive === "on",
        videos: lines(f.videos),
        documents: lines(f.documents).map((x) => {
          const cut = x.lastIndexOf("|");
          return { title: x.slice(0, Math.max(cut, 0)).trim(), url: x.slice(cut + 1).trim() };
        }),
      };
      a.run(async () => {
        if (p?.id !== undefined) {
          const r = await api<{ message: string }>(`/admin/products/${p.id}`, { method: "PATCH", body });
          router.refresh();
          return r.message;
        }
        const r = await api<{ id: number }>("/admin/products", { body });
        router.push(`/admin/products/${r.id}?saved=1`);
      });
    }}>
      <label>Name<input name="name" required defaultValue={d.name} maxLength={300} /></label>
      <div className="grid2">
        <label>Short name for cards (optional)<input name="displayName" defaultValue={d.displayName ?? ""} maxLength={200} /></label>
        <label>Brand (optional)<input name="brand" defaultValue={d.brand ?? ""} maxLength={60} /></label>
      </div>
      <div className="grid3">
        <label>Category<select name="categoryId" defaultValue={d.categoryId}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label>Price (₹)<input name="price" type="number" step="0.01" min="0.01" required defaultValue={d.price ? d.price / 100 : ""} /></label>
        <label>MRP (₹, optional)<input name="mrp" type="number" step="0.01" min="0" defaultValue={d.mrp ? d.mrp / 100 : ""} /></label>
      </div>
      <div className="grid3">
        <label>Stock<input name="stock" type="number" min="0" step="1" required defaultValue={d.stock} /></label>
        <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 26 }}><input type="checkbox" name="isActive" defaultChecked={d.isActive} style={{ width: "auto", margin: 0 }} /> Show in store</label>
      </div>
      <label>Short description (cards, search, Google)<textarea name="summary" rows={3} required defaultValue={d.summary} maxLength={600} /></label>
      <label>Full description (lines starting with • become a list)<textarea name="description" rows={10} defaultValue={d.description} maxLength={20000} /></label>
      <label>Images, one per line (first is the main photo). Paths like /po/p0001a.webp or https:// links<textarea name="images" rows={3} defaultValue={d.images.join("\n")} /></label>
      {d.images.length > 0 && <div className="row" style={{ marginBottom: 10 }}>{d.images.map((u) => <img key={u} src={u} alt="" className="thumb" style={{ width: 90, height: 90, flex: "none" }} />)}</div>}
      <label>Videos, one per line (optional). YouTube links or .mp4 files<textarea name="videos" rows={2} placeholder="https://www.youtube.com/watch?v=..." defaultValue={d.videos.join("\n")} /></label>
      <label>Documents, one per line (optional): title | link<textarea name="documents" rows={2} placeholder="Datasheet | https://example.com/datasheet.pdf" defaultValue={d.documents.map((x) => `${x.title} | ${x.url}`).join("\n")} /></label>
      <Msg error={a.error} ok={a.ok} />
      <button className="b" disabled={a.pending}>{a.pending ? "Saving…" : p ? "Save changes" : "Create product"}</button>
    </form>
  );
}

export function RoleForm({ userId, role }: { userId: string; role: string }) {
  const a = useAdmin();
  return (
    <form className="inline" onSubmit={(e) => { e.preventDefault(); a.call(`/admin/customers/${userId}/role`, { role: role === "ADMIN" ? "CUSTOMER" : "ADMIN" }); }}>
      <button className="b no" disabled={a.pending} style={{ padding: "4px 10px", fontSize: 12 }}>{role === "ADMIN" ? "Remove admin" : "Make admin"}</button>
      {a.error && <span className="err">{a.error}</span>}
    </form>
  );
}
