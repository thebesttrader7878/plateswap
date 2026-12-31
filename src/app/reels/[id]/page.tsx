"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Loader2, Download, Trash2, Share2, Plus, Check, Users } from "lucide-react";
import { AppShell } from "@/components/AppHeader";

type Reel = {
  status: string;
  queuePosition: number;
  durationSeconds: number;
  previewUrl: string | null;
  error: string | null;
  demoMode: boolean;
  title?: string | null;
};

type Share = { shared: boolean; templateId: string | null; title: string; description: string; tags: string; hidden: boolean };

export default function ReelPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [reel, setReel] = useState<Reel | null>(null);
  const [share, setShare] = useState<Share | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [tags, setTags] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [shareMsg, setShareMsg] = useState("");
  const shareForm = useRef<HTMLElement>(null);

  useEffect(() => {
    let timer: number | undefined;
    async function load() {
      const response = await fetch(`/api/reels/${params.id}`);
      if (response.status === 401) {
        router.push("/login");
        return;
      }
      if (!response.ok) {
        router.push("/reels");
        return;
      }
      const data = (await response.json()) as Reel;
      setReel(data);
      if (data.status === "queued" || data.status === "submitting" || data.status === "running") {
        timer = window.setTimeout(load, 2000);
      }
      if (data.status === "completed") {
        const shareResponse = await fetch(`/api/reels/${params.id}/share`);
        if (shareResponse.ok) {
          const shareData = (await shareResponse.json()) as Share;
          setShare(shareData);
          setTitle((current) => current || shareData.title || data.title || "");
          setDescription((current) => current || shareData.description || "");
          setTags((current) => current || shareData.tags || "");
        }
      }
    }
    void load();
    return () => {
      if (timer) window.clearTimeout(timer);
    };
  }, [params.id, router]);

  async function remove() {
    if (!window.confirm("Delete this reel? This cannot be undone.")) return;
    await fetch(`/api/reels/${params.id}`, { method: "DELETE" });
    router.push("/reels");
  }

  async function saveShare(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const response = await fetch(`/api/reels/${params.id}/share`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title, description, tags }),
    });
    const data = await response.json().catch(() => ({}));
    setBusy(false);
    if (!response.ok) {
      setMessage(data.error || "Could not share that reel.");
      return;
    }
    setShare((current) => ({ shared: true, templateId: data.templateId, title, description, tags, hidden: current?.hidden ?? false }));
    setMessage("Shared to the community.");
  }

  async function unshare() {
    setBusy(true);
    await fetch(`/api/reels/${params.id}/share`, { method: "DELETE" });
    setBusy(false);
    setShare((current) => (current ? { ...current, shared: false, templateId: null } : current));
    setMessage("Removed from the community.");
  }

  async function shareLink() {
    if (!reel?.previewUrl) return;
    const url = new URL(reel.previewUrl, window.location.origin).toString();
    try {
      navigator.vibrate?.(10);
    } catch {
      // optional
    }
    if (navigator.share) {
      try {
        await navigator.share({ title: "My MenuReel AI reel", url });
        return;
      } catch {
        // fall through to copy
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setShareMsg("Link copied. Only you can open it while signed in.");
    } catch {
      setShareMsg(url);
    }
  }

  const waiting = reel && reel.status !== "completed" && reel.status !== "failed";

  return (
    <AppShell title="Reel" back="/reels" demoMode={reel?.demoMode}>
      {!reel ? (
        <div aria-label="Loading">
          <div className="sk" style={{ height: 28, width: 180 }} />
          <div className="sk" style={{ width: "min(300px, 100%)", aspectRatio: "9 / 16", margin: "14px auto", borderRadius: 16 }} />
        </div>
      ) : null}

      {waiting ? (
        <section className="panel" style={{ textAlign: "center" }}>
          <div className="progress-ring" aria-hidden="true" />
          <h1>Making your reel</h1>
          <p className="t2" style={{ margin: "6px 0 0" }}>
            {reel.status === "queued" || reel.status === "submitting"
              ? `You are number ${reel.queuePosition || 1} in line.`
              : "Matching your dish to the clip and setting the scene."}
          </p>
          <ul className="progress-steps">
            <li className="done"><Check size={16} /> Uploads received</li>
            <li className={reel.status === "running" ? "done" : "now"}><Check size={16} /> {reel.status === "running" ? "Started" : "Waiting in line"}</li>
            <li className={reel.status === "running" ? "now" : ""}><Loader2 size={16} className={reel.status === "running" ? "spin" : ""} /> Building your reel</li>
          </ul>
          <p className="muted small" style={{ marginTop: 16 }}>You can leave this page. We&apos;ll keep working, and the reel will be in My Reels when it is done.</p>
          <Link className="btn secondary" style={{ marginTop: 12 }} href="/reels">Go to My Reels</Link>
        </section>
      ) : null}

      {reel?.status === "completed" && reel.previewUrl ? (
        <section className="panel ready">
          <div className="ready-check" aria-hidden="true"><Check size={30} strokeWidth={2.5} /></div>
          <h1>Your reel is ready</h1>
          <video className="detail-video" src={reel.previewUrl} controls playsInline autoPlay muted loop />
          <div className="ready-actions">
            <a className="btn" href={reel.previewUrl}><Download size={18} /> Download</a>
            <button className="btn secondary" onClick={() => void shareLink()}><Share2 size={18} /> Share</button>
            <button className="btn secondary" onClick={() => shareForm.current?.scrollIntoView({ behavior: "smooth", block: "start" })}><Users size={18} /> Share to Community</button>
            <Link className="btn secondary" href="/make"><Plus size={18} /> Make another</Link>
          </div>
          {shareMsg ? <p className="msg ok">{shareMsg}</p> : null}
        </section>
      ) : null}

      {reel?.status === "failed" ? (
        <section className="panel">
          <span className="pill bad">Failed</span>
          <p className="msg error">{reel.error || "This reel could not be finished."}</p>
          <Link className="btn" style={{ marginTop: 12 }} href="/make">Try again</Link>
        </section>
      ) : null}

      {reel?.status === "completed" ? (
        <section className="panel" style={{ marginTop: 12 }} ref={shareForm}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <h2 style={{ display: "inline-flex", gap: 8, alignItems: "center" }}><Share2 size={18} /> Share as a template</h2>
            {share?.shared ? <span className="pill good">Shared</span> : <span className="pill">Private</span>}
          </div>
          <p className="muted small" style={{ marginTop: 6 }}>
            Shared templates appear in Community with your name and photo. Others get their own copy and can never change yours.
          </p>
          {share?.hidden ? <p className="msg warn">An admin hid this post from the community.</p> : null}
          <form onSubmit={saveShare} style={{ marginTop: 12 }}>
            <label className="field">
              Title
              <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder="Cheese pull on a wood table" required />
            </label>
            <label className="field">
              Description
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} placeholder="What makes this style work" />
            </label>
            <label className="field">
              Tags
              <input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="pizza, cheese pull, cozy" />
            </label>
            <div className="row-actions">
              <button className="btn" type="submit" disabled={busy}>{share?.shared ? "Update shared template" : "Share to community"}</button>
              {share?.shared ? (
                <button className="btn secondary" type="button" disabled={busy} onClick={() => void unshare()}>Unshare</button>
              ) : null}
            </div>
          </form>
          {message ? <p className="msg ok">{message}</p> : null}
          {share?.shared && share.templateId ? (
            <p className="small" style={{ marginTop: 8 }}><Link href={`/community/${share.templateId}`} style={{ color: "var(--accent)" }}>View it in the community</Link></p>
          ) : null}
        </section>
      ) : null}

      {reel ? (
        <button className="btn danger" style={{ marginTop: 12 }} onClick={() => void remove()}>
          <Trash2 size={18} /> Delete this reel
        </button>
      ) : null}
    </AppShell>
  );
}
