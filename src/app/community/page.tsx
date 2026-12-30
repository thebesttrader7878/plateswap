"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppHeader, PublicHeader } from "@/components/AppHeader";
import { TemplateCard, type Template } from "@/components/TemplateCard";

export default function CommunityPage() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<"all" | "saved">("all");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const search = new URLSearchParams();
      if (q.trim()) search.set("q", q.trim());
      if (tab === "saved") search.set("saved", "1");
      fetch(`/api/community?${search.toString()}`)
        .then((response) => response.json())
        .then((data: { templates: Template[]; signedIn: boolean }) => {
          setTemplates(data.templates ?? []);
          setSignedIn(Boolean(data.signedIn));
          setLoaded(true);
        });
    }, 150);
    return () => window.clearTimeout(timer);
  }, [q, tab]);

  function update(next: Template) {
    setTemplates((current) => current.map((t) => (t.id === next.id ? next : t)).filter((t) => tab !== "saved" || t.saved));
  }

  return (
    <main className="shell">
      {signedIn ? <AppHeader /> : <PublicHeader />}
      <div className="dash-head">
        <div>
          <span className="badge">Community</span>
          <h1 style={{ marginTop: 10 }}>Templates from other owners</h1>
          <p className="muted" style={{ margin: 0 }}>Like and save styles you love, or use one as the start of your own reel.</p>
        </div>
        {signedIn ? <Link className="btn auto" href="/reels">Share one of yours</Link> : <Link className="btn auto" href="/signup">Start free</Link>}
      </div>
      <div className="toolbar">
        <input className="input" placeholder="Search templates or tags" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search templates" />
        <div className="tabs">
          <button className={`tab${tab === "all" ? " on" : ""}`} onClick={() => setTab("all")}>All</button>
          {signedIn ? <button className={`tab${tab === "saved" ? " on" : ""}`} onClick={() => setTab("saved")}>Saved</button> : null}
        </div>
      </div>
      {loaded && templates.length === 0 ? (
        <div className="empty">
          <p>{tab === "saved" ? "You have not saved any templates yet." : "No shared templates yet. Finish a reel and share it from your dashboard."}</p>
        </div>
      ) : null}
      <div className="feed">
        {templates.map((template) => (
          <TemplateCard key={template.id} template={template} signedIn={signedIn} onChange={update} />
        ))}
      </div>
    </main>
  );
}
