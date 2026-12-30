"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { AppHeader, PublicHeader } from "@/components/AppHeader";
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

  return (
    <main className="shell narrow">
      {signedIn ? <AppHeader /> : <PublicHeader />}
      <p><Link className="navlink" href="/community">← Community</Link></p>
      {missing ? <div className="empty"><p>This template is not available.</p></div> : null}
      {template ? <TemplateCard template={template} signedIn={signedIn} onChange={setTemplate} /> : null}
    </main>
  );
}
