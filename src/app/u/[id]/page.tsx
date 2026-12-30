"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { AppHeader, PublicHeader } from "@/components/AppHeader";
import { Avatar, TemplateCard, type Template } from "@/components/TemplateCard";

type Profile = { id: string; name: string; bio: string; avatarUrl: string | null; mine: boolean };

export default function ProfilePage() {
  const params = useParams<{ id: string }>();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    fetch(`/api/community/users/${params.id}`).then(async (response) => {
      if (!response.ok) {
        setMissing(true);
        return;
      }
      const data = await response.json();
      setProfile(data.profile);
      setTemplates(data.templates ?? []);
      setSignedIn(Boolean(data.signedIn));
    });
  }, [params.id]);

  return (
    <main className="shell">
      {signedIn ? <AppHeader /> : <PublicHeader />}
      {missing ? <div className="empty"><p>Profile not found.</p></div> : null}
      {profile ? (
        <>
          <div className="profile-head">
            <Avatar name={profile.name} url={profile.avatarUrl} large />
            <div style={{ flex: 1 }}>
              <h1 style={{ marginBottom: 4 }}>{profile.name}</h1>
              {profile.bio ? <p className="muted" style={{ margin: 0 }}>{profile.bio}</p> : null}
              <p className="muted small" style={{ margin: "6px 0 0" }}>{templates.length} shared template{templates.length === 1 ? "" : "s"}</p>
            </div>
            {profile.mine ? <Link className="btn secondary small" href="/settings">Edit profile</Link> : null}
          </div>
          {templates.length === 0 ? <div className="empty"><p>No shared templates yet.</p></div> : null}
          <div className="feed">
            {templates.map((template) => (
              <TemplateCard
                key={template.id}
                template={template}
                signedIn={signedIn}
                onChange={(next) => setTemplates((current) => current.map((t) => (t.id === next.id ? next : t)))}
              />
            ))}
          </div>
        </>
      ) : null}
    </main>
  );
}
