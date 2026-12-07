"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, errText } from "@/lib/client";
import { AddressModal, addrLines, type Addr } from "./AddressModal";
import { useStore } from "../store/StoreProvider";

export function AddressBook({ list, me }: { list: Addr[]; me: { name: string; phone: string } }) {
  const [edit, setEdit] = useState<Partial<Addr> | null>(null);
  const router = useRouter();
  const { showToast } = useStore();
  const act = (p: Promise<unknown>) => p.then(() => router.refresh()).catch((e) => showToast(errText(e)));
  return (
    <>
      <div className="addr-grid" id="addrList">
        <button className="addr add" onClick={() => setEdit({ name: me.name, phone: me.phone })}>+<span>Add address</span></button>
        {list.map((a) => (
          <div className="addr" key={a.id}>
            {a.isDefault && <em>Default</em>}
            <p>{addrLines(a)}</p>
            <div className="al">
              <button onClick={() => setEdit(a)}>Edit</button>
              <button onClick={() => act(api(`/addresses/${a.id}`, { method: "DELETE" }))}>Remove</button>
              {!a.isDefault && <button onClick={() => act(api(`/addresses/${a.id}/default`, { method: "POST" }))}>Set as default</button>}
            </div>
          </div>
        ))}
      </div>
      <AddressModal open={!!edit} edit={edit} onClose={() => setEdit(null)} onSaved={() => { showToast("Address saved"); router.refresh(); }} />
    </>
  );
}
