"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";

type Reel = {
  id: string;
  status: string;
  durationSeconds: number;
  createdAt: string;
  previewUrl: string | null;
  note: string | null;
  title: string | null;
  categoryId: string | null;
  categoryName: string | null;
  shared: boolean;
};

type Category = { id: string; name: string; count: number };

function statusBadge(status: string) {
  if (status === "completed") return <span className="badge good status">Ready</span>;
  if (status === "failed") return <span className="badge status" style={{ color: "#ff8a9a" }}>Failed</span>;
  return <span className="badge warn status">Making</span>;
}

function formatDate(value: string) {
  const date = new Date(value.includes("T") ? value : value.replace(" ", "T") + "Z");
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default function ReelsPage() {
  const router = useRouter();
  const [reels, setReels] = useState<Reel[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [demoMode, setDemoMode] = useState(false);
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("newest");
  const [newCategory, setNewCategory] = useState("");
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [editingTitle, setEditingTitle] = useState<string | null>(null);
  const [titleValue, setTitleValue] = useState("");
  const [message, setMessage] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [total, setTotal] = useState(0);

  const loadCategories = useCallback(async () => {
    const response = await fetch("/api/categories");
    if (response.ok) setCategories(((await response.json()) as { categories: Category[] }).categories);
  }, []);

  const loadReels = useCallback(async () => {
    const search = new URLSearchParams();
    if (filter !== "all") search.set("category", filter);
    if (q.trim()) search.set("q", q.trim());
    search.set("sort", sort);
    const response = await fetch(`/api/reels?${search.toString()}`);
    if (response.status === 401) {
      router.push("/login");
      return;
    }
    const data = (await response.json()) as { reels: Reel[] };
    setReels(data.reels ?? []);
    setLoaded(true);
  }, [filter, q, sort, router]);

  useEffect(() => {
    fetch("/api/me").then(async (response) => {
      if (response.status === 401) {
        router.push("/login");
        return;
      }
      const me = await response.json();
      setDemoMode(Boolean(me.demoMode));
    });
    fetch("/api/reels").then(async (response) => {
      if (response.ok) setTotal(((await response.json()) as { reels: Reel[] }).reels.length);
    });
    void loadCategories();
  }, [router, loadCategories]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadReels(), 150);
    return () => window.clearTimeout(timer);
  }, [loadReels]);

  async function addCategory(event: React.FormEvent) {
    event.preventDefault();
    setMessage("");
    const response = await fetch("/api/categories", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: newCategory }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setMessage(data.error || "Could not add that category.");
      return;
    }
    setNewCategory("");
    await loadCategories();
  }

  async function renameCategory(id: string) {
    setMessage("");
    const response = await fetch(`/api/categories/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: renameValue }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setMessage(data.error || "Could not rename that category.");
      return;
    }
    setRenaming(null);
    await loadCategories();
    await loadReels();
  }

  async function deleteCategory(id: string) {
    if (!window.confirm("Delete this category? Its projects stay in your dashboard.")) return;
    await fetch(`/api/categories/${id}`, { method: "DELETE" });
    if (filter === id) setFilter("all");
    await loadCategories();
    await loadReels();
  }

  async function assign(reelId: string, categoryId: string) {
    await fetch(`/api/reels/${reelId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ categoryId: categoryId || null }),
    });
    await loadCategories();
    await loadReels();
  }

  async function saveTitle(reelId: string) {
    await fetch(`/api/reels/${reelId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title: titleValue }),
    });
    setEditingTitle(null);
    await loadReels();
  }

  const uncategorized = Math.max(0, total - categories.reduce((sum, c) => sum + c.count, 0));

  return (
    <main className="shell">
      <AppHeader demoMode={demoMode} />
      <div className="dash-head">
        <div>
          <h1>Your dashboard</h1>
          <p className="muted" style={{ margin: 0 }}>{total} project{total === 1 ? "" : "s"} · only you can see these unless you share them</p>
        </div>
        <Link className="btn auto" href="/make">+ New reel</Link>
      </div>

      <div className="dash-layout">
        <aside className="card side">
          <h3>Categories</h3>
          <div className="cat-list">
            <button className={`cat-item${filter === "all" ? " active" : ""}`} onClick={() => setFilter("all")}>
              <span>All projects</span><span className="count">{total}</span>
            </button>
            <button className={`cat-item${filter === "none" ? " active" : ""}`} onClick={() => setFilter("none")}>
              <span>Uncategorized</span><span className="count">{uncategorized}</span>
            </button>
            {categories.map((category) => (
              <div key={category.id}>
                {renaming === category.id ? (
                  <div className="inline-form">
                    <input className="input" value={renameValue} onChange={(e) => setRenameValue(e.target.value)} aria-label="New category name" />
                    <button className="btn small" onClick={() => void renameCategory(category.id)}>Save</button>
                  </div>
                ) : (
                  <div className={`cat-item${filter === category.id ? " active" : ""}`}>
                    <button
                      style={{ background: "none", border: 0, padding: 0, cursor: "pointer", flex: 1, textAlign: "left" }}
                      onClick={() => setFilter(category.id)}
                    >
                      {category.name} <span className="count">{category.count}</span>
                    </button>
                    <span className="cat-actions">
                      <button className="icon-btn" aria-label={`Rename ${category.name}`} onClick={() => { setRenaming(category.id); setRenameValue(category.name); }}>Rename</button>
                      <button className="icon-btn" aria-label={`Delete ${category.name}`} onClick={() => void deleteCategory(category.id)}>Delete</button>
                    </span>
                  </div>
                )}
              </div>
            ))}
          </div>
          <form className="inline-form" onSubmit={addCategory}>
            <input className="input" placeholder="New category" value={newCategory} onChange={(e) => setNewCategory(e.target.value)} aria-label="New category" />
            <button className="btn small" type="submit">Add</button>
          </form>
          {message ? <p className="error small">{message}</p> : null}
        </aside>

        <section>
          <div className="toolbar">
            <input className="input" placeholder="Search projects" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search projects" />
            <select className="input" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort projects">
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="title">By title</option>
            </select>
          </div>
          {loaded && reels.length === 0 ? (
            <div className="empty">
              <p>{total === 0 ? "No projects yet. Make your first reel." : "No projects match this view."}</p>
              {total === 0 ? <Link className="btn auto" href="/make">Make a reel</Link> : null}
            </div>
          ) : null}
          <div className="project-grid">
            {reels.map((reel) => {
              const name = reel.title || reel.note || `${reel.durationSeconds}s reel`;
              return (
                <article className="project" key={reel.id}>
                  <Link href={`/reels/${reel.id}`} className="thumb">
                    {reel.previewUrl ? (
                      <video src={reel.previewUrl} muted playsInline preload="metadata" />
                    ) : (
                      <img src="/examples/example-after-reel.jpg" alt="" style={{ opacity: 0.35 }} />
                    )}
                    {statusBadge(reel.status)}
                  </Link>
                  <div className="body">
                    {editingTitle === reel.id ? (
                      <div className="inline-form" style={{ marginTop: 0 }}>
                        <input className="input title-edit" value={titleValue} onChange={(e) => setTitleValue(e.target.value)} aria-label="Project title" />
                        <button className="btn small" onClick={() => void saveTitle(reel.id)}>Save</button>
                      </div>
                    ) : (
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 6, alignItems: "center" }}>
                        <Link className="title" href={`/reels/${reel.id}`}>{name}</Link>
                        <button className="icon-btn" onClick={() => { setEditingTitle(reel.id); setTitleValue(reel.title || ""); }}>Rename</button>
                      </div>
                    )}
                    <div className="meta">
                      <span>{formatDate(reel.createdAt)} · {reel.durationSeconds}s</span>
                      {reel.shared ? <span className="badge" style={{ padding: "2px 8px" }}>Shared</span> : null}
                    </div>
                    <select
                      className="input"
                      value={reel.categoryId ?? ""}
                      onChange={(e) => void assign(reel.id, e.target.value)}
                      aria-label={`Category for ${name}`}
                    >
                      <option value="">No category</option>
                      {categories.map((category) => (
                        <option key={category.id} value={category.id}>{category.name}</option>
                      ))}
                    </select>
                    <div className="row">
                      <Link className="btn secondary small" style={{ flex: 1 }} href={`/reels/${reel.id}`}>Open</Link>
                      {reel.previewUrl ? <a className="btn ghost small" href={reel.previewUrl}>Download</a> : null}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}
