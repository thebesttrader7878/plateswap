"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";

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

  const waiting = reel && reel.status !== "completed" && reel.status !== "failed";

  return (
    <main className="shell mid">
      <AppHeader demoMode={reel?.demoMode} />
      <section className="card">
        {!reel ? <p>Loading your reel…</p> : null}
        {waiting ? (
          <>
            <span className="badge warn">Working on it</span>
            <h1 style={{ marginTop: 12 }}>Making your reel</h1>
            <p className="muted">
              {reel.status === "queued" || reel.status === "submitting"
                ? `You are number ${reel.queuePosition || 1} in line.`
                : "Matching your dish to the clip and setting the scene."}
            </p>
            <div className="meter"><i style={{ width: reel.status === "running" ? "70%" : "30%" }} /></div>
          </>
        ) : null}
        {reel?.status === "completed" && reel.previewUrl ? (
          <>
            <span className="badge good">Ready</span>
            <h1 style={{ marginTop: 12 }}>Your reel is ready</h1>
            <video className="phone" src={reel.previewUrl} controls playsInline />
            <a className="btn" href={reel.previewUrl}>Download MP4</a>
          </>
        ) : null}
        {reel?.status === "failed" ? <p className="error">{reel.error}</p> : null}
        <div className="flow-actions">
          <Link className="btn secondary" href="/reels">Back to dashboard</Link>
          {reel ? (
            <button className="btn danger" onClick={() => void remove()}>
              Delete this reel
            </button>
          ) : null}
        </div>
      </section>

      {reel?.status === "completed" ? (
        <section className="card">
          <div className="flow-meta">
            <h2 style={{ margin: 0 }}>Share as a template</h2>
            {share?.shared ? <span className="badge good">Shared</span> : <span className="badge neutral">Private</span>}
          </div>
          <p className="muted">
            Shared templates show up in the Community feed with your name and avatar. Other owners can use them as a starting point. They get their own copy and can never change yours.
          </p>
          {share?.hidden ? <p className="notice">An admin hid this post from the community.</p> : null}
          <form onSubmit={saveShare}>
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
            <div className="flow-actions">
              <button className="btn" type="submit" disabled={busy}>{share?.shared ? "Update shared template" : "Share to community"}</button>
              {share?.shared ? (
                <button className="btn secondary auto" type="button" disabled={busy} onClick={() => void unshare()}>Unshare</button>
              ) : null}
            </div>
          </form>
          {message ? <p className="success">{message}</p> : null}
          {share?.shared && share.templateId ? (
            <p className="muted small"><Link href={`/community/${share.templateId}`}>View it in the community</Link></p>
          ) : null}
        </section>
      ) : null}
    </main>
  );
}
