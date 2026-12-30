"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CreditCard, LogOut, ChevronRight, Shield } from "lucide-react";
import { AppShell } from "@/components/AppHeader";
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
  const [admin, setAdmin] = useState(false);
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
    fetch("/api/me").then(async (r) => {
      if (r.ok) setAdmin(Boolean((await r.json()).admin));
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

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <AppShell title="Profile" largeTitle>
      {!settings ? (
        <div className="panel" aria-label="Loading">
          <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
            <div className="sk" style={{ width: 72, height: 72, borderRadius: "50%" }} />
            <div style={{ flex: 1 }}>
              <div className="sk" style={{ height: 16, width: "50%" }} />
              <div className="sk" style={{ height: 12, width: "70%", marginTop: 8 }} />
            </div>
          </div>
        </div>
      ) : (
        <div className="panel" style={{ display: "flex", gap: 14, alignItems: "center" }}>
          <Avatar name={displayName || settings.email} url={settings.avatarUrl} large />
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2 style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{displayName || "Your profile"}</h2>
            <p className="muted small" style={{ overflowWrap: "anywhere" }}>{settings.email}</p>
            <Link href={`/u/${settings.id}`} className="small" style={{ color: "var(--accent)" }}>View public profile</Link>
          </div>
        </div>
      )}

      <div className="settings-grid" style={{ marginTop: 12 }}>
        <section className="panel">
          <h2>Profile</h2>
          <div className="avatar-row" style={{ marginTop: 12 }}>
            <label className="btn secondary sm">
              Upload photo
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void uploadAvatar(file);
                }}
              />
            </label>
            {settings?.avatarUrl ? <button className="btn ghost sm" onClick={() => void removeAvatar()}>Remove</button> : null}
            {avatarMsg ? <span className="muted small">{avatarMsg}</span> : null}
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
            <p className="section-label">Defaults</p>
            <label className="field">
              Default note for new reels
              <input value={defaultNote} onChange={(e) => setDefaultNote(e.target.value)} maxLength={300} placeholder="wood table by a window" />
            </label>
            <p className="section-label">Notifications</p>
            <label className="toggle">
              <span>Email me when a reel is ready</span>
              <input type="checkbox" checked={notifyReelReady} onChange={(e) => setNotifyReelReady(e.target.checked)} />
            </label>
            <label className="toggle">
              <span>Email me about likes and saves on my templates</span>
              <input type="checkbox" checked={notifyCommunity} onChange={(e) => setNotifyCommunity(e.target.checked)} />
            </label>
            <p className="muted small" style={{ margin: "8px 0 12px" }}>Preferences are saved now. Email sending is not turned on yet.</p>
            <button className="btn" type="submit">Save changes</button>
            {profileMsg ? <p className="msg ok">{profileMsg}</p> : null}
          </form>
        </section>

        <div className="stack">
          <div className="list">
            <Link className="list-row" href="/plan"><CreditCard size={20} /><span className="grow">Plan and usage</span><span className="pill">Free</span><ChevronRight size={18} /></Link>
            {admin ? <Link className="list-row" href="/admin"><Shield size={20} /><span className="grow">Admin</span><ChevronRight size={18} /></Link> : null}
            <button className="list-row" onClick={() => void logout()}><LogOut size={20} /><span className="grow">Sign out</span></button>
          </div>

          <section className="panel">
            <h2>Password</h2>
            <form onSubmit={changePassword} style={{ marginTop: 12 }}>
              <label className="field">
                Current password
                <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" required />
              </label>
              <label className="field">
                New password
                <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" minLength={8} required />
              </label>
              <button className="btn secondary" type="submit">Change password</button>
              {passwordMsg ? <p className={`msg ${passwordMsg === "Password changed." ? "ok" : "error"}`}>{passwordMsg}</p> : null}
            </form>
          </section>

          <section className="panel">
            <h2>Delete account</h2>
            <p className="muted small" style={{ margin: "6px 0 12px" }}>This removes your account, reels, uploads, and shared templates.</p>
            <form onSubmit={deleteAccount}>
              <label className="field">
                Confirm your password
                <input type="password" value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} autoComplete="current-password" required />
              </label>
              <button className="btn danger" type="submit">Delete my account</button>
              {deleteMsg ? <p className="msg error">{deleteMsg}</p> : null}
            </form>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
