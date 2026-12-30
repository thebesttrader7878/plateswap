"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Heart, Bookmark } from "lucide-react";

export type Template = {
  id: string;
  title: string;
  description: string | null;
  tags: string[];
  durationSeconds: number;
  likes: number;
  saves: number;
  uses: number;
  hidden: boolean;
  liked: boolean;
  saved: boolean;
  mine: boolean;
  videoUrl: string | null;
  author: { id: string; name: string; avatarUrl: string | null };
};

export function Avatar({ name, url, large }: { name: string; url: string | null; large?: boolean }) {
  const initial = (name || "P").trim().charAt(0).toUpperCase();
  if (url) return <img className={`avatar${large ? " lg" : ""}`} src={url} alt="" />;
  return <span className={`avatar${large ? " lg" : ""}`} aria-hidden="true">{initial}</span>;
}

export async function copyTemplateToProject(id: string, router: ReturnType<typeof useRouter>) {
  const response = await fetch(`/api/community/${id}/use`, { method: "POST" });
  if (response.status === 401) {
    router.push("/signup");
    return "signin";
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) return data.error || "Could not use that template.";
  sessionStorage.setItem("plateswap_template", JSON.stringify(data));
  router.push("/make?template=1");
  return "";
}

export function TemplateCard({ template, signedIn, onChange }: { template: Template; signedIn: boolean; onChange?: (t: Template) => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function toggle(kind: "like" | "save") {
    if (!signedIn) {
      router.push("/login");
      return;
    }
    const response = await fetch(`/api/community/${template.id}/${kind}`, { method: "POST" });
    if (!response.ok) return;
    const data = await response.json();
    onChange?.({
      ...template,
      liked: kind === "like" ? data.liked : template.liked,
      likes: kind === "like" ? data.likes : template.likes,
      saved: kind === "save" ? data.saved : template.saved,
      saves: kind === "save" ? data.saves : template.saves,
    });
  }

  async function use() {
    setBusy(true);
    const result = await copyTemplateToProject(template.id, router);
    setBusy(false);
    if (result) setError(result);
  }

  return (
    <article className="post">
      {template.videoUrl ? (
        <div className="media">
          <video src={template.videoUrl} muted loop playsInline controls preload="metadata" />
        </div>
      ) : null}
      <div className="body">
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
          <h3><Link href={`/community/${template.id}`}>{template.title}</Link></h3>
          {template.hidden ? <span className="pill warn">Hidden</span> : null}
        </div>
        <Link className="author" href={`/u/${template.author.id}`}>
          <Avatar name={template.author.name} url={template.author.avatarUrl} />
          <span className="name">{template.author.name}</span>
        </Link>
        {template.description ? <p className="t2 small">{template.description}</p> : null}
        {template.tags.length ? (
          <div className="tags">{template.tags.map((tag) => <span className="tag" key={tag}>#{tag}</span>)}</div>
        ) : null}
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <div className="post-actions" style={{ flex: 1 }}>
            <button className={`act${template.liked ? " on" : ""}`} onClick={() => void toggle("like")} aria-pressed={template.liked} aria-label="Like">
              <Heart size={20} fill={template.liked ? "currentColor" : "none"} /> {template.likes}
            </button>
            <button className={`act${template.saved ? " on saved" : ""}`} onClick={() => void toggle("save")} aria-pressed={template.saved}>
              <Bookmark size={20} fill={template.saved ? "currentColor" : "none"} /> {template.saved ? "Saved" : "Save"}
            </button>
          </div>
          <button className="btn sm" disabled={busy} onClick={() => void use()}>
            {busy ? "Copying..." : "Use this template"}
          </button>
        </div>
        {error ? <p className="msg error small">{error}</p> : null}
      </div>
    </article>
  );
}
