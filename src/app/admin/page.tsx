"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppHeader";

type UserRow = { id: string; email: string; monthly_allowance: number; used: number };
type Inquiry = { id: string; name: string; business: string; email: string; reels_per_month: string | null; note: string | null; created_at: string };
type Template = { id: string; title: string; hidden: boolean; likes: number; author: { name: string } };

export default function AdminPage() {
  const router = useRouter();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [saved, setSaved] = useState("");
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);

  async function loadTemplates() {
    const response = await fetch("/api/admin/templates");
    if (response.ok) setTemplates(((await response.json()) as { templates: Template[] }).templates);
  }

  useEffect(() => {
    fetch("/api/me")
      .then(async (meResponse) => {
        const me = meResponse.ok ? await meResponse.json() : null;
        if (!me?.admin) {
          router.push(meResponse.status === 401 ? "/login" : "/make");
          return;
        }
        return fetch("/api/admin/users");
      })
      .then(async (response) => {
      if (!response) return;
      if (!response.ok) {
        router.push("/make");
        return;
      }
      const data = await response.json();
      setUsers(data.users ?? []);
      await loadTemplates();
      const inq = await fetch("/api/admin/inquiries");
      if (inq.ok) setInquiries(((await inq.json()) as { inquiries: Inquiry[] }).inquiries ?? []);
    });
  }, [router]);

  async function save(id: string, monthlyAllowance: number) {
    const response = await fetch(`/api/admin/users/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ monthlyAllowance }),
    });
    setSaved(response.ok ? id : "");
  }

  async function setHidden(id: string, hidden: boolean) {
    await fetch(`/api/admin/templates/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ hidden }),
    });
    await loadTemplates();
  }

  return (
    <AppShell title="Admin" wide>
      <section className="panel">
        <h2>Accounts</h2>
        <div className="table-wrap" style={{ marginTop: 8 }}>
          <table className="table">
            <thead>
              <tr><th>Email</th><th>Used this month</th><th>Monthly allowance</th><th></th></tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td><strong>{user.email}</strong></td>
                  <td className="muted">{user.used}</td>
                  <td colSpan={2}>
                    <form
                      style={{ display: "flex", gap: 8, alignItems: "center" }}
                      onSubmit={(event) => {
                        event.preventDefault();
                        const form = new FormData(event.currentTarget);
                        void save(user.id, Number(form.get("allowance")));
                      }}
                    >
                      <input className="input" name="allowance" type="number" defaultValue={user.monthly_allowance} aria-label={`Allowance for ${user.email}`} />
                      <button className="btn secondary sm" type="submit">Save allowance</button>
                      {saved === user.id ? <span className="small" style={{ color: "var(--good)" }}>Saved</span> : null}
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel" style={{ marginTop: 12 }} id="business-inquiries">
        <h2>Business inquiries</h2>
        {inquiries.length === 0 ? <p className="muted small" style={{ marginTop: 8 }}>No inquiries yet.</p> : null}
        <div className="table-wrap">
          <table className="table">
            <tbody>
              {inquiries.map((q) => (
                <tr key={q.id}>
                  <td><strong>{q.business}</strong><div className="muted small">{q.name}</div></td>
                  <td><a href={`mailto:${q.email}`}>{q.email}</a></td>
                  <td className="muted">{q.reels_per_month ? `${q.reels_per_month} reels/mo` : ""}</td>
                  <td className="muted small">{q.note ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel" style={{ marginTop: 12 }}>
        <h2>Shared templates</h2>
        {templates.length === 0 ? <p className="muted small" style={{ marginTop: 8 }}>No shared templates yet.</p> : null}
        <div className="table-wrap">
          <table className="table">
            <tbody>
              {templates.map((template) => (
                <tr key={template.id}>
                  <td><strong>{template.title}</strong><div className="muted small">by {template.author.name} · {template.likes} likes</div></td>
                  <td>{template.hidden ? <span className="pill warn">Hidden</span> : <span className="pill good">Visible</span>}</td>
                  <td>
                    <button className="btn secondary sm" onClick={() => void setHidden(template.id, !template.hidden)}>
                      {template.hidden ? "Unhide" : "Hide"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </AppShell>
  );
}
