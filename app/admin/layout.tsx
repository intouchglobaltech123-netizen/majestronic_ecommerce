import type { Metadata } from "next";
import "./admin.css";
import { requireAdmin } from "@/lib/api";
import { AdminNav } from "@/components/admin/AdminNav";

export const metadata: Metadata = { title: { default: "Admin", template: "%s – Admin" }, robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="adm">
      <AdminNav />
      {children}
    </div>
  );
}
