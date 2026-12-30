"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { copyTemplateToProject, type Template } from "@/components/TemplateCard";
import { useRouter } from "next/navigation";

export function InspireRow() {
  const router = useRouter();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [busy, setBusy] = useState("");

  useEffect(() => {
    fetch("/api/community?sort=likes")
      .then(async (r) => (r.ok ? ((await r.json()) as { templates: Template[] }) : { templates: [] }))
      .then((data) => setTemplates((data.templates ?? []).slice(0, 8)))
      .catch(() => undefined);
  }, []);

  if (templates.length === 0) return null;

  return (
    <section className="inspire" aria-label="Get inspired">
      <div className="inspire-head">
        <h2>Get inspired</h2>
        <Link href="/community">See all</Link>
      </div>
      <div className="inspire-row">
        {templates.map((template) => (
          <button
            key={template.id}
            className="inspire-card"
            disabled={busy === template.id}
            onClick={async () => {
              setBusy(template.id);
              const ok = await copyTemplateToProject(template.id, router);
              if (ok) router.push("/make?template=1");
              else {
                setBusy("");
                router.push("/community/" + template.id);
              }
            }}
          >
            <div className="m">
              {template.videoUrl ? <video src={template.videoUrl} muted playsInline preload="metadata" /> : null}
            </div>
            <div className="t">
              {template.title}
              <small style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <Heart size={12} /> {template.likes > 0 ? `${template.likes} · ` : ""}Use this template
              </small>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
