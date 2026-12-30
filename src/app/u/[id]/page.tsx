"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { AppShell, PublicHeader } from "@/components/AppHeader";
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

  const content = (
    <>
      {missing ? <div className="empty"><h3>Profile not found</h3></div> : null}
      {profile ? (
        <>
          <div className="profile-head">
            <Avatar name={profile.name} url={profile.avatarUrl} large />
            <div style={{ flex: 1, minWidth: 0 }}>
              <h1>{profile.name}</h1>
              {profile.bio ? <p className="t2 small" style={{ marginTop: 2 }}>{profile.bio}</p> : null}
              <div className="profile-stats"><span>{templates.length} shared template{templates.length === 1 ? "" : "s"}</span></div>
            </div>
            {profile.mine ? <Link className="btn secondary sm" href="/settings">Edit</Link> : null}
          </div>
          {templates.length === 0 ? <div className="empty"><p className="muted small">No shared templates yet.</p></div> : null}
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
    </>
  );

  if (!signedIn) {
    return (
      <>
        <PublicHeader />
        <main className="public-main" style={{ paddingTop: 20 }}>{content}</main>
      </>
    );
  }
  return <AppShell title="Profile" back="/community" wide>{content}</AppShell>;
}
