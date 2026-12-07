import { userApi } from "@/lib/api";
import { rs } from "@/lib/money";
import { RoleForm } from "@/components/admin/Forms";

export const dynamic = "force-dynamic";
type Row = { id: string; name: string; phone: string; email: string | null; role: string; createdAt: string; orders: number; spent: number };

export default async function Customers({ searchParams }: PageProps<"/admin/customers">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";
  const users = await userApi<Row[]>(`/admin/customers?q=${encodeURIComponent(q)}`);
  return (
    <>
      <h1>Customers</h1>
      <form className="inline" style={{ marginBottom: 10 }}>
        <input name="q" defaultValue={q} placeholder="Name, phone or email" style={{ minWidth: 260 }} />
        <button className="b">Search</button>
      </form>
      <table>
        <thead><tr><th>Name</th><th>Phone</th><th>Email</th><th>Joined</th><th className="num">Orders</th><th className="num">Spent</th><th>Role</th></tr></thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id}>
              <td>{u.name}</td><td>{u.phone}</td><td>{u.email}</td>
              <td>{new Date(u.createdAt).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}</td>
              <td className="num">{u.orders}</td>
              <td className="num">{rs(u.spent)}</td>
              <td>{u.role} <RoleForm userId={u.id} role={u.role} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
