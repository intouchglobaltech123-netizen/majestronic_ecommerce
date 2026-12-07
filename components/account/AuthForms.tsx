"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { useStore } from "../store/StoreProvider";
import { formObj, useSubmit } from "./useSubmit";

function Pw(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  return (
    <span className="pwf">
      <input {...props} type={show ? "text" : "password"} />
      <button type="button" className="eye" aria-label={show ? "Hide password" : "Show password"} onClick={() => setShow(!show)}>{show ? "Hide" : "Show"}</button>
    </span>
  );
}

export function AuthForms({ next, initial }: { next: string; initial: "in" | "up" }) {
  const [tab, setTab] = useState(initial);
  const signIn = useSubmit();
  const signUp = useSubmit();
  const router = useRouter();
  const { refresh } = useStore();
  const done = async () => {
    await refresh();
    router.replace(next);
    router.refresh();
  };
  return (
    <div className="auth-card">
      <div className="auth-tabs">
        <button className={tab === "in" ? "on" : ""} onClick={() => setTab("in")}>Sign in</button>
        <button className={tab === "up" ? "on" : ""} onClick={() => setTab("up")}>Create account</button>
      </div>
      <form id="fIn" className="af" hidden={tab !== "in"} onSubmit={async (e) => {
        e.preventDefault();
        const d = formObj(e.currentTarget);
        if (await signIn.run(() => api("/auth/login", { body: { id: d.id, password: d.pw } }).then(() => {}))) await done();
      }}>
        <h1>Sign in</h1><p className="sub">Welcome back to MAJESTRONICZ.</p>
        <label>Mobile number or email<input name="id" required autoComplete="username" placeholder="10-digit mobile or email" maxLength={200} /></label>
        <label>Password<Pw name="pw" required autoComplete="current-password" placeholder="Your password" maxLength={200} /></label>
        <p className="aerr" role="alert">{signIn.error}</p>
        <button className="abtn" disabled={signIn.pending}>{signIn.pending ? "Signing in…" : "Sign in"}</button>
        <p className="small">New here? <Link href="#" onClick={(e) => { e.preventDefault(); setTab("up"); }}>Create your account</Link></p>
      </form>
      <form id="fUp" className="af" hidden={tab !== "up"} onSubmit={async (e) => {
        e.preventDefault();
        const d = formObj(e.currentTarget);
        if (await signUp.run(() => api("/auth/register", { body: { name: d.name, phone: d.phone, email: d.email ?? "", password: d.pw } }).then(() => {}))) await done();
      }}>
        <h1>Create account</h1><p className="sub">Track orders, save addresses and check out faster.</p>
        <label>Your name<input name="name" required autoComplete="name" placeholder="First and last name" maxLength={80} /></label>
        <label>Mobile number<input name="phone" required inputMode="tel" pattern="[0-9+ \-]{10,17}" maxLength={17} autoComplete="tel" placeholder="10-digit mobile" /></label>
        <label>Email (optional)<input name="email" type="email" autoComplete="email" placeholder="you@example.com" maxLength={200} /></label>
        <label>Password<Pw name="pw" required minLength={6} autoComplete="new-password" placeholder="At least 6 characters" maxLength={200} /></label>
        <p className="aerr" role="alert">{signUp.error}</p>
        <button className="abtn" disabled={signUp.pending}>{signUp.pending ? "Creating account…" : "Create account"}</button>
        <p className="small">Already have an account? <Link href="#" onClick={(e) => { e.preventDefault(); setTab("in"); }}>Sign in</Link></p>
      </form>
    </div>
  );
}
