"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const response = await fetch(mode === "signup" ? "/api/auth/signup" : "/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = (await response.json().catch(() => ({}))) as { error?: string };
    setBusy(false);
    if (!response.ok) {
      setError(data.error || "Please try again.");
      return;
    }
    router.push("/make");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="panel">
      <h1>{mode === "signup" ? "Create your account" : "Sign in"}</h1>
      <p className="muted" style={{ margin: "6px 0 18px" }}>
        {mode === "signup" ? "Start free with 3 reels a month." : "Welcome back."}
      </p>
      <label className="field">
        Email
        <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" autoComplete="email" required />
      </label>
      <label className="field">
        Password
        <input
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          type="password"
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
          minLength={8}
          required
        />
      </label>
      {mode === "signup" ? <p className="muted small" style={{ marginTop: -8, marginBottom: 12 }}>At least 8 characters.</p> : null}
      {error ? <p className="msg error" style={{ marginBottom: 12 }}>{error}</p> : null}
      <button className="btn" disabled={busy} type="submit">
        {busy ? "Please wait..." : mode === "signup" ? "Start free" : "Sign in"}
      </button>
      {mode === "signup" ? (
        <ul className="auth-points">
          <li><Check size={16} /> 3 free reels every month</li>
          <li><Check size={16} /> No card needed</li>
          <li><Check size={16} /> Your reels stay private unless you share them</li>
        </ul>
      ) : null}
    </form>
  );
}
