"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Search, Users } from "lucide-react";
import { AppShell, PublicHeader } from "@/components/AppHeader";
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

  const content = (
    <>
      <div className="toolbar">
        <div style={{ position: "relative", flex: 1, minWidth: 0 }}>
          <Search size={18} style={{ position: "absolute", left: 12, top: 13, color: "var(--muted)" }} />
          <input className="input" style={{ paddingLeft: 38 }} placeholder="Search templates or tags" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search templates" />
        </div>
      </div>
      <div className="chips">
        <button className={`chip-btn${tab === "all" ? " on" : ""}`} onClick={() => setTab("all")}>All</button>
        {signedIn ? <button className={`chip-btn${tab === "saved" ? " on" : ""}`} onClick={() => setTab("saved")}>Saved</button> : null}
        {signedIn ? <Link className="chip-btn" href="/reels" style={{ textDecoration: "none" }}>Share one of yours</Link> : null}
      </div>
      {!loaded ? (
        <div className="feed">{[1, 2].map((n) => <div key={n} className="sk" style={{ aspectRatio: "4 / 5", borderRadius: 16 }} />)}</div>
      ) : null}
      {loaded && templates.length === 0 ? (
        <div className="empty">
          <span className="e-icon"><Users size={24} /></span>
          <h3>{tab === "saved" ? "No saved templates" : "No templates yet"}</h3>
          <p className="muted small">{tab === "saved" ? "Tap Save on a template to keep it here." : "Finish a reel and share it from its page."}</p>
          {signedIn && tab !== "saved" ? <Link className="btn" href="/reels">Go to My Reels</Link> : null}
          {!signedIn ? <Link className="btn" href="/signup">Start free</Link> : null}
        </div>
      ) : null}
      <div className="feed">
        {templates.map((template) => (
          <TemplateCard key={template.id} template={template} signedIn={signedIn} onChange={update} />
        ))}
      </div>
    </>
  );

  if (!signedIn) {
    return (
      <>
        <PublicHeader />
        <main className="public-main" style={{ paddingTop: 16, maxWidth: 1040 }}>
          <h1 style={{ marginBottom: 4 }}>Community</h1>
          <p className="muted small" style={{ marginBottom: 14 }}>Reel styles shared by other owners.</p>
          {content}
        </main>
      </>
    );
  }
  return <AppShell title="Community" wide largeTitle>{content}</AppShell>;
}
