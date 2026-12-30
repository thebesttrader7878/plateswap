"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AppShell } from "@/components/AppHeader";
import { CLIP_SECONDS_BY_PLAN } from "../../../config/limits";

type Me = {
  demoMode: boolean;
  remaining: number;
  allowance: number;
  used: number;
  plan?: string;
  checkoutEnabled?: boolean;
};

const PLANS = [
  { id: "starter", name: "Starter", price: 19, reels: 10 },
  { id: "pro", name: "Pro", price: 39, reels: 25, popular: true },
  { id: "max", name: "Max", price: 79, reels: 60 },
];

const PLAN_NAMES: Record<string, string> = { free: "Free", starter: "Starter", pro: "Pro", max: "Max" };

function PlanContent() {
  const router = useRouter();
  const params = useSearchParams();
  const [me, setMe] = useState<Me | null>(null);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [inquirySent, setInquirySent] = useState(false);
  const [inquiryError, setInquiryError] = useState("");

  async function loadMe() {
    const response = await fetch("/api/me");
    if (response.status === 401) {
      router.push("/login");
      return;
    }
    setMe(await response.json());
  }

  useEffect(() => {
    const checkout = params.get("checkout");
    const sessionId = params.get("session_id");
    (async () => {
      if (checkout === "success" && sessionId) {
        const response = await fetch(`/api/billing/confirm?session_id=${encodeURIComponent(sessionId)}`);
        const data = (await response.json().catch(() => ({}))) as { plan?: string; error?: string };
        setNotice(response.ok ? `You're on ${PLAN_NAMES[data.plan ?? ""] ?? "your new plan"}. Thanks for subscribing.` : data.error || "We could not confirm that checkout yet.");
        router.replace("/plan");
      } else if (checkout === "cancel") {
        setNotice("Checkout was canceled. Nothing was charged.");
        router.replace("/plan");
      }
      await loadMe();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function buy(plan: string, name: string) {
    if (!me?.checkoutEnabled) {
      setNotice(`Checkout is coming soon. ${name} is not available yet, and nothing was charged.`);
      return;
    }
    setBusy(plan);
    const response = await fetch("/api/billing/checkout", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ plan }),
    });
    const data = (await response.json().catch(() => ({}))) as { url?: string; error?: string };
    setBusy("");
    if (response.ok && data.url) window.location.href = data.url;
    else setNotice(data.error || "Could not open checkout. Please try again.");
  }

  async function sendInquiry(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setInquiryError("");
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/inquiries", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: form.get("name"),
        business: form.get("business"),
        email: form.get("email"),
        reelsPerMonth: form.get("reels"),
        note: form.get("note"),
      }),
    });
    const data = (await response.json().catch(() => ({}))) as { error?: string };
    if (response.ok) setInquirySent(true);
    else setInquiryError(data.error || "Could not send that. Please try again.");
  }

  const plan = me?.plan ?? "free";
  const used = me?.used ?? 0;
  const allowance = me?.allowance ?? 1;
  const pct = allowance > 0 ? Math.min(100, Math.round((used / allowance) * 100)) : 0;
  const soon = me ? !me.checkoutEnabled : false;

  return (
    <AppShell title="Plan" back="/settings" demoMode={me?.demoMode}>
      <section className="panel">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <span className="muted small">Current plan</span>
            <h1 style={{ marginTop: 2 }}>{PLAN_NAMES[plan] ?? "Free"}</h1>
          </div>
          <span className="pill good">Active</span>
        </div>
        <div style={{ marginTop: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between" }} className="small">
            <span>
              {plan === "free"
                ? me && me.remaining <= 0
                  ? "Your free reel is used"
                  : "1 free reel included"
                : `${used} of ${allowance} reels used this month`}
            </span>
            <span className="muted">{me?.remaining ?? 0} left</span>
          </div>
          <div className="meter" style={{ marginTop: 8 }}><i style={{ width: `${pct}%` }} /></div>
        </div>
      </section>

      {notice ? <p className="msg warn" role="status">{notice}</p> : null}

      <p className="section-label">Plans</p>
      <div className="plan-grid">
        <div className={`plan-card${plan === "free" ? " current" : ""}`}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2>Free</h2>
            {plan === "free" ? <span className="pill accent">Current plan</span> : null}
          </div>
          <div style={{ fontSize: 26, fontWeight: 750 }}>$0</div>
          <ul>
            <li>1 free reel</li>
            <li>Reels up to {CLIP_SECONDS_BY_PLAN.free}s</li>
            <li>My Reels with categories</li>
            <li>Community templates</li>
          </ul>
        </div>
        {PLANS.map((p) => (
          <div key={p.id} className={`plan-card${plan === p.id ? " current" : ""}`}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2>{p.name}</h2>
              {plan === p.id ? <span className="pill accent">Current plan</span> : p.popular ? <span className="pill accent">Most popular</span> : null}
            </div>
            <div style={{ fontSize: 26, fontWeight: 750 }}>${p.price}<span className="muted small">/mo</span></div>
            <ul>
              <li>{p.reels} reels per month</li>
              <li>Reels up to {CLIP_SECONDS_BY_PLAN[p.id as "starter" | "pro" | "max"]}s</li>
              <li>Cancel anytime</li>
            </ul>
            {plan === p.id ? null : (
              <button className={`btn${p.popular ? "" : " secondary"}`} disabled={busy !== ""} onClick={() => void buy(p.id, p.name)}>
                {busy === p.id ? "Opening..." : soon ? "Coming soon" : `Choose ${p.name}`}
              </button>
            )}
          </div>
        ))}
        <div className="plan-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2>Business</h2>
            <span className="pill">Custom pricing</span>
          </div>
          <p className="muted small">For teams and multiple locations. Tell us what you need and we&apos;ll get back to you.</p>
          <ul><li>Reels up to {CLIP_SECONDS_BY_PLAN.business}s</li></ul>
          <button className="btn secondary" onClick={() => setInquiryOpen((v) => !v)}>Contact us</button>
        </div>
      </div>

      {inquiryOpen ? (
        <section className="panel" style={{ marginTop: 12 }} id="business-inquiry">
          {inquirySent ? (
            <p className="msg ok" style={{ margin: 0 }}>Thanks. We got your inquiry and will get back to you.</p>
          ) : (
            <form onSubmit={sendInquiry} className="inquiry-form">
              <h2>Business inquiry</h2>
              <label className="field">Name<input className="input" name="name" required maxLength={120} autoComplete="name" /></label>
              <label className="field">Business<input className="input" name="business" required maxLength={160} autoComplete="organization" /></label>
              <label className="field">Email<input className="input" name="email" type="email" required maxLength={200} autoComplete="email" /></label>
              <label className="field">How many reels a month?<input className="input" name="reels" maxLength={40} inputMode="numeric" /></label>
              <label className="field">Note<textarea className="input" name="note" rows={3} maxLength={2000} /></label>
              {inquiryError ? <p className="msg error">{inquiryError}</p> : null}
              <button className="btn" type="submit">Send inquiry</button>
            </form>
          )}
        </section>
      ) : null}
      {soon ? <p className="muted small" style={{ marginTop: 14 }}>Paid checkout is coming soon. Nothing can be charged yet.</p> : null}
    </AppShell>
  );
}

export default function PlanPage() {
  return (
    <Suspense fallback={null}>
      <PlanContent />
    </Suspense>
  );
}
