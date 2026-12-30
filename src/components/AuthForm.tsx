"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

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
    <form onSubmit={submit} className="card">
      <h1>{mode === "signup" ? "Start free" : "Welcome back"}</h1>
      <p className="muted" style={{ marginTop: 0 }}>
        {mode === "signup" ? "Create your account and get 3 free reels every month." : "Sign in to your PlateSwap dashboard."}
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
      {mode === "signup" ? <p className="muted small">At least 8 characters.</p> : null}
      {error ? <p className="error">{error}</p> : null}
      <button className="btn" disabled={busy} type="submit">
        {busy ? "Please wait..." : mode === "signup" ? "Create free account" : "Sign in"}
      </button>
    </form>
  );
}
