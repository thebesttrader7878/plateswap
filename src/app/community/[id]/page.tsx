"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { AppShell, PublicHeader } from "@/components/AppHeader";
import { TemplateCard, type Template } from "@/components/TemplateCard";

export default function TemplatePage() {
  const params = useParams<{ id: string }>();
  const [template, setTemplate] = useState<Template | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    fetch(`/api/community/${params.id}`).then(async (response) => {
      if (!response.ok) {
        setMissing(true);
        return;
      }
      const data = (await response.json()) as { template: Template; signedIn: boolean };
      setTemplate(data.template);
      setSignedIn(Boolean(data.signedIn));
    });
  }, [params.id]);

  const content = (
    <>
      {missing ? <div className="empty"><h3>This template is not available</h3><Link className="btn secondary" href="/community">Back to Community</Link></div> : null}
      {template ? <TemplateCard template={template} signedIn={signedIn} onChange={setTemplate} /> : null}
    </>
  );

  if (!signedIn) {
    return (
      <>
        <PublicHeader />
        <main className="public-main narrow" style={{ maxWidth: 520 }}>
          <p style={{ marginBottom: 12 }}><Link href="/community" className="muted">Back to Community</Link></p>
          {content}
        </main>
      </>
    );
  }
  return <AppShell title="Template" back="/community">{content}</AppShell>;
}
