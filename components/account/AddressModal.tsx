"use client";
import { useEffect } from "react";
import { api } from "@/lib/client";
import { formObj, useSubmit } from "./useSubmit";
import type { Address } from "@/lib/types";
import { INDIAN_STATES } from "@/lib/shipping";

export type Addr = Address;

/** Add / edit address sheet. `edit` = address to edit, or {name, phone} defaults for a new one. */
export function AddressModal({ open, edit, onClose, onSaved }: {
  open: boolean;
  edit: Partial<Addr> | null;
  onClose: () => void;
  onSaved?: (id: string) => void;
}) {
  const s = useSubmit();
  const submit = async (f: HTMLFormElement) => {
    const d = formObj(f);
    const body = { name: d.name, phone: d.phone, line1: d.line1, line2: d.line2, city: d.city, pin: d.pin, state: d.state ?? "", isDefault: d.def === "on" };
    let saved: Address | null = null;
    const ok = await s.run(async () => {
      saved = await api<Address>(edit?.id ? `/addresses/${edit.id}` : "/addresses", { method: edit?.id ? "PUT" : "POST", body });
    });
    if (ok && saved) { onSaved?.((saved as Address).id); onClose(); }
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [onClose]);
  const e = edit ?? {};
  return (
    <>
      {open && <div className="scrim open" onClick={onClose} />}
      <div className={"modal sheet" + (open ? " open" : "")} id="addrModal" aria-hidden={!open}>
        <div className="mbox" role="dialog" aria-modal="true" style={{ position: "relative" }}>
          <button className="x" aria-label="Close" onClick={onClose}>×</button>
          <h2 style={{ fontSize: 24, marginBottom: 12 }} id="addrT">{e.id ? "Edit address" : "Add an address"}</h2>
          {open && (
            <form id="fAddr" className="af" key={e.id ?? "new"} onSubmit={(ev) => { ev.preventDefault(); submit(ev.currentTarget); }}>
              <div className="two">
                <label>Full name<input name="name" required defaultValue={e.name} maxLength={80} /></label>
                <label>Mobile number<input name="phone" required inputMode="tel" maxLength={17} pattern="[0-9+ \-]{10,17}" placeholder="10-digit mobile" defaultValue={e.phone} /></label>
              </div>
              <label>Flat, house no., building<input name="line1" required defaultValue={e.line1} maxLength={120} /></label>
              <label>Area, street, village<input name="line2" required defaultValue={e.line2} maxLength={120} /></label>
              <div className="two">
                <label>Town / city<input name="city" required defaultValue={e.city} maxLength={60} /></label>
                <label>Pincode<input name="pin" required pattern="[0-9]{6}" inputMode="numeric" maxLength={6} defaultValue={e.pin} /></label>
              </div>
              <label>State
                <select name="state" required defaultValue={e.state ?? ""}>
                  <option value="" disabled>Select your state</option>
                  {INDIAN_STATES.map((s) => <option key={s}>{s}</option>)}
                </select>
              </label>
              <label className="chk"><input type="checkbox" name="def" defaultChecked={!!e.isDefault} /> Make this my default address</label>
              {s.error && <p className="aerr" role="alert">{s.error}</p>}
              <button className="abtn" disabled={s.pending}>{s.pending ? "Saving…" : "Save address"}</button>
            </form>
          )}
        </div>
      </div>
    </>
  );
}

export const addrLines = (a: Pick<Addr, "name" | "line1" | "line2" | "city" | "state" | "pin" | "phone">) => (
  <><b>{a.name}</b><br />{a.line1}, {a.line2}<br />{a.city}, {a.state} {a.pin}<br />Phone: {a.phone}</>
);
