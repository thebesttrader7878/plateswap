"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Search, FolderCog, Clapperboard, Loader2, MoreHorizontal, Download, Pencil, ExternalLink } from "lucide-react";
import { AppShell } from "@/components/AppHeader";
import { DraftCard } from "@/components/DraftCard";
import { Sheet } from "@/components/Sheet";

type Reel = {
  id: string;
  status: string;
  durationSeconds: number;
  createdAt: string;
  previewUrl: string | null;
  note: string | null;
  title: string | null;
  error?: string | null;
  categoryId: string | null;
  categoryName: string | null;
  shared: boolean;
};

type Category = { id: string; name: string; count: number };

function StatusPill({ status }: { status: string }) {
  if (status === "completed") return <span className="pill good">Ready</span>;
  if (status === "failed") return <span className="pill bad">Failed</span>;
  return <span className="pill warn">Making</span>;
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
  const [message, setMessage] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [total, setTotal] = useState<number | null>(null);
  const [manageOpen, setManageOpen] = useState(false);
  const [menuReel, setMenuReel] = useState<Reel | null>(null);
  const [titleValue, setTitleValue] = useState("");

  const loadCategories = useCallback(async () => {
    const response = await fetch("/api/categories");
    if (response.ok) setCategories(((await response.json()) as { categories: Category[] }).categories);
  }, []);

  const loadTotal = useCallback(async () => {
    const response = await fetch("/api/reels");
    if (response.ok) setTotal(((await response.json()) as { reels: Reel[] }).reels.length);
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
    void loadTotal();
    void loadCategories();
  }, [router, loadCategories, loadTotal]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadReels(), 150);
    return () => window.clearTimeout(timer);
  }, [loadReels]);

  const working = reels.some((reel) => reel.status !== "completed" && reel.status !== "failed");
  useEffect(() => {
    if (!working) return;
    const timer = window.setInterval(() => void loadReels(), 3000);
    return () => window.clearInterval(timer);
  }, [working, loadReels]);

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
    if (!window.confirm("Delete this category? Its reels stay in My Reels.")) return;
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
    setMenuReel(null);
    await loadReels();
  }

  const uncategorized = Math.max(0, (total ?? 0) - categories.reduce((sum, c) => sum + c.count, 0));

  return (
    <AppShell
      title="My Reels"
      demoMode={demoMode}
      wide
      largeTitle
      actions={
        <>
          <button className="icon-btn" onClick={() => setManageOpen(true)} aria-label="Manage categories">
            <FolderCog size={22} />
          </button>
          <Link className="icon-btn" href="/make" aria-label="New reel">
            <Plus size={24} />
          </Link>
        </>
      }
    >
      <DraftCard />
      <div className="toolbar">
        <div style={{ position: "relative", flex: 1, minWidth: 0 }}>
          <Search size={18} style={{ position: "absolute", left: 12, top: 13, color: "var(--muted)" }} />
          <input className="input" style={{ paddingLeft: 38 }} placeholder="Search reels" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search projects" />
        </div>
        <select className="input" style={{ width: "auto" }} value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort projects">
          <option value="newest">Newest</option>
          <option value="oldest">Oldest</option>
          <option value="title">Title</option>
        </select>
      </div>

      <div className="chips" role="tablist" aria-label="Categories">
        <button className={`chip-btn${filter === "all" ? " on" : ""}`} onClick={() => setFilter("all")}>All {total ?? ""}</button>
        {categories.map((category) => (
          <button key={category.id} className={`chip-btn${filter === category.id ? " on" : ""}`} onClick={() => setFilter(category.id)}>
            {category.name} {category.count}
          </button>
        ))}
        {categories.length ? (
          <button className={`chip-btn${filter === "none" ? " on" : ""}`} onClick={() => setFilter("none")}>Uncategorized {uncategorized}</button>
        ) : null}
        <button className="chip-btn" onClick={() => setManageOpen(true)}><Plus size={15} /> Category</button>
      </div>

      {!loaded ? (
        <div className="reel-grid" aria-label="Loading">
          {[1, 2, 3, 4].map((n) => <div key={n} className="sk sk-card" />)}
        </div>
      ) : null}

      {loaded && reels.length === 0 ? (
        <div className="empty">
          <span className="e-icon"><Clapperboard size={24} /></span>
          {total === 0 ? (
            <>
              <h3>No reels yet</h3>
              <p className="muted small">Upload a clip, your dish, and your place to make your first reel.</p>
              <Link className="btn" href="/make">Create a reel</Link>
            </>
          ) : (
            <>
              <h3>Nothing here</h3>
              <p className="muted small">No reels match this search or category.</p>
              <button className="btn secondary" onClick={() => { setQ(""); setFilter("all"); }}>Show all reels</button>
            </>
          )}
        </div>
      ) : null}

      <div className="reel-grid">
        {reels.map((reel) => {
          const name = reel.title || reel.note || `${reel.durationSeconds}s reel`;
          return (
            <article className="reel-card" key={reel.id}>
              <Link href={`/reels/${reel.id}`} className="thumb" aria-label={`Open ${name}`}>
                {reel.previewUrl ? (
                  <video src={reel.previewUrl} muted playsInline preload="metadata" />
                ) : (
                  <img src="/examples/example-after-reel.jpg" alt="" style={{ opacity: 0.3 }} />
                )}
                {reel.status !== "completed" && reel.status !== "failed" ? (
                  <span className="reel-status"><Loader2 size={22} className="spin" />Making your reel</span>
                ) : null}
                <StatusPill status={reel.status} />
              </Link>
              <div className="body">
                <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  <Link className="title" style={{ flex: 1 }} href={`/reels/${reel.id}`}>{name}</Link>
                  <button className="icon-btn" style={{ width: 36, height: 36 }} aria-label={`Options for ${name}`} onClick={() => { setMenuReel(reel); setTitleValue(reel.title || ""); }}>
                    <MoreHorizontal size={20} />
                  </button>
                </div>
                <div className="meta">
                  <span>{formatDate(reel.createdAt)} · {reel.durationSeconds}s</span>
                  {reel.categoryName ? <span>{reel.categoryName}</span> : null}
                </div>
                {reel.shared ? <span className="pill accent" style={{ alignSelf: "flex-start" }}>Shared</span> : null}
                {reel.status === "failed" ? (
                  <p className="small" style={{ color: "var(--bad, #c0392b)", margin: 0 }}>
                    {reel.error || "This reel could not be finished."}
                  </p>
                ) : null}
              </div>
            </article>
          );
        })}
      </div>

      <Sheet open={manageOpen} title="Categories" onClose={() => setManageOpen(false)}>
        <div className="cat-manage">
          {categories.length === 0 ? <p className="muted small">No categories yet. Add one to group your reels.</p> : null}
          {categories.map((category) => (
            <div className="cat-row" key={category.id}>
              {renaming === category.id ? (
                <>
                  <input className="input sm" style={{ flex: 1 }} value={renameValue} onChange={(e) => setRenameValue(e.target.value)} aria-label="New category name" />
                  <button className="btn sm" onClick={() => void renameCategory(category.id)}>Save</button>
                </>
              ) : (
                <>
                  <span className="grow">{category.name} <span className="muted small">{category.count}</span></span>
                  <button className="btn ghost sm" aria-label={`Rename ${category.name}`} onClick={() => { setRenaming(category.id); setRenameValue(category.name); }}>Rename</button>
                  <button className="btn ghost sm" aria-label={`Delete ${category.name}`} onClick={() => void deleteCategory(category.id)}>Delete</button>
                </>
              )}
            </div>
          ))}
        </div>
        <form style={{ display: "flex", gap: 8, marginTop: 12 }} onSubmit={addCategory}>
          <input className="input" style={{ flex: 1 }} placeholder="New category" value={newCategory} onChange={(e) => setNewCategory(e.target.value)} aria-label="New category" />
          <button className="btn sm" type="submit">Add</button>
        </form>
        {message ? <p className="msg error">{message}</p> : null}
      </Sheet>

      <Sheet open={Boolean(menuReel)} title={menuReel ? (menuReel.title || menuReel.note || "Reel") : "Reel"} onClose={() => setMenuReel(null)}>
        {menuReel ? (
          <>
            <label className="field">
              <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}><Pencil size={15} /> Title</span>
              <div style={{ display: "flex", gap: 8 }}>
                <input className="input" value={titleValue} onChange={(e) => setTitleValue(e.target.value)} aria-label="Project title" />
                <button className="btn sm" onClick={() => void saveTitle(menuReel.id)}>Save</button>
              </div>
            </label>
            <label className="field">
              Category
              <select className="input" value={menuReel.categoryId ?? ""} onChange={(e) => { void assign(menuReel.id, e.target.value); setMenuReel({ ...menuReel, categoryId: e.target.value || null }); }} aria-label={`Category for ${menuReel.title || menuReel.note || "reel"}`}>
                <option value="">No category</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>{category.name}</option>
                ))}
              </select>
            </label>
            <div className="list">
              <Link className="list-row" href={`/reels/${menuReel.id}`}><ExternalLink size={18} /> Open reel</Link>
              {menuReel.previewUrl ? <a className="list-row" href={menuReel.previewUrl}><Download size={18} /> Download MP4</a> : null}
            </div>
          </>
        ) : null}
      </Sheet>
    </AppShell>
  );
}
