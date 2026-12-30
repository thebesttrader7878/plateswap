"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { Avatar } from "@/components/TemplateCard";

type Settings = {
  id: string;
  email: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  notifyReelReady: boolean;
  notifyCommunity: boolean;
  defaultNote: string;
  plan: string;
};

export default function SettingsPage() {
  const router = useRouter();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [defaultNote, setDefaultNote] = useState("");
  const [notifyReelReady, setNotifyReelReady] = useState(true);
  const [notifyCommunity, setNotifyCommunity] = useState(true);
  const [profileMsg, setProfileMsg] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordMsg, setPasswordMsg] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteMsg, setDeleteMsg] = useState("");
  const [avatarMsg, setAvatarMsg] = useState("");

  useEffect(() => {
    fetch("/api/settings").then(async (response) => {
      if (response.status === 401) {
        router.push("/login");
        return;
      }
      const data = (await response.json()) as Settings;
      setSettings(data);
      setDisplayName(data.displayName);
      setBio(data.bio);
      setDefaultNote(data.defaultNote);
      setNotifyReelReady(data.notifyReelReady);
      setNotifyCommunity(data.notifyCommunity);
    });
  }, [router]);

  async function saveProfile(event: React.FormEvent) {
    event.preventDefault();
    setProfileMsg("");
    const response = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ displayName, bio, defaultNote, notifyReelReady, notifyCommunity }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setProfileMsg(data.error || "Could not save.");
      return;
    }
    setSettings(data);
    setProfileMsg("Saved.");
  }

  async function uploadAvatar(file: File) {
    setAvatarMsg("");
    const form = new FormData();
    form.set("file", file);
    const response = await fetch("/api/settings/avatar", { method: "POST", body: form });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setAvatarMsg(data.error || "Could not upload that photo.");
      return;
    }
    setSettings((current) => (current ? { ...current, avatarUrl: data.avatarUrl } : current));
    setAvatarMsg("Photo updated.");
  }

  async function removeAvatar() {
    await fetch("/api/settings/avatar", { method: "DELETE" });
    setSettings((current) => (current ? { ...current, avatarUrl: null } : current));
    setAvatarMsg("Photo removed.");
  }

  async function changePassword(event: React.FormEvent) {
    event.preventDefault();
    setPasswordMsg("");
    const response = await fetch("/api/settings/password", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setPasswordMsg(data.error || "Could not change your password.");
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setPasswordMsg("Password changed.");
  }

  async function deleteAccount(event: React.FormEvent) {
    event.preventDefault();
    if (!window.confirm("Delete your account and all your projects? This cannot be undone.")) return;
    const response = await fetch("/api/account", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password: deletePassword }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setDeleteMsg(data.error || "Could not delete your account.");
      return;
    }
    router.push("/");
    router.refresh();
  }

  return (
    <main className="shell">
      <AppHeader />
      <div className="dash-head">
        <div>
          <h1>Settings</h1>
          <p className="muted" style={{ margin: 0 }}>{settings?.email}</p>
        </div>
        {settings ? <Link className="btn secondary small" href={`/u/${settings.id}`}>View public profile</Link> : null}
      </div>
      <div className="settings-grid">
        <section className="card">
          <h2>Profile</h2>
          <div className="avatar-row">
            <Avatar name={displayName || settings?.email || "P"} url={settings?.avatarUrl ?? null} large />
            <div>
              <label className="btn secondary small" style={{ cursor: "pointer" }}>
                Upload photo
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  style={{ display: "none" }}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void uploadAvatar(file);
                  }}
                />
              </label>
              {settings?.avatarUrl ? <button className="btn ghost small" style={{ marginLeft: 8 }} onClick={() => void removeAvatar()}>Remove</button> : null}
              {avatarMsg ? <p className="muted small">{avatarMsg}</p> : null}
            </div>
          </div>
          <form onSubmit={saveProfile}>
            <label className="field">
              Display name
              <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={40} placeholder="Your restaurant name" />
            </label>
            <label className="field">
              Bio
              <textarea value={bio} onChange={(e) => setBio(e.target.value)} maxLength={280} placeholder="Tell other owners about your place" />
            </label>
            <h2 style={{ marginTop: 22 }}>Defaults</h2>
            <label className="field">
              Default note for new reels
              <input value={defaultNote} onChange={(e) => setDefaultNote(e.target.value)} maxLength={300} placeholder="wood table by a window" />
            </label>
            <h2 style={{ marginTop: 22 }}>Notifications</h2>
            <label className="toggle">
              <span>Email me when a reel is ready</span>
              <input type="checkbox" checked={notifyReelReady} onChange={(e) => setNotifyReelReady(e.target.checked)} />
            </label>
            <label className="toggle">
              <span>Email me about likes and saves on my templates</span>
              <input type="checkbox" checked={notifyCommunity} onChange={(e) => setNotifyCommunity(e.target.checked)} />
            </label>
            <p className="muted small">Preferences are saved now. Email sending is not turned on yet.</p>
            <button className="btn" type="submit">Save changes</button>
            {profileMsg ? <p className="success">{profileMsg}</p> : null}
          </form>
        </section>

        <div>
          <section className="card">
            <h2>Password</h2>
            <form onSubmit={changePassword}>
              <label className="field">
                Current password
                <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" required />
              </label>
              <label className="field">
                New password
                <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" minLength={8} required />
              </label>
              <button className="btn secondary" type="submit">Change password</button>
              {passwordMsg ? <p className={passwordMsg === "Password changed." ? "success" : "error"}>{passwordMsg}</p> : null}
            </form>
          </section>

          <section className="card">
            <h2>Plan</h2>
            <p className="muted">You are on the <strong style={{ color: "var(--text)" }}>Free</strong> plan.</p>
            <Link className="btn secondary" href="/plan">Manage plan</Link>
          </section>

          <section className="card">
            <h2>Delete account</h2>
            <p className="muted small">This removes your account, projects, uploads, and shared templates.</p>
            <form onSubmit={deleteAccount}>
              <label className="field">
                Confirm your password
                <input type="password" value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} autoComplete="current-password" required />
              </label>
              <button className="btn danger" type="submit">Delete my account</button>
              {deleteMsg ? <p className="error">{deleteMsg}</p> : null}
            </form>
          </section>
        </div>
      </div>
    </main>
  );
}
