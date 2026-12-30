"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";

type Me = { demoMode: boolean; remaining: number; allowance: number; used: number };

export default function PlanPage() {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [soon, setSoon] = useState("");

  useEffect(() => {
    fetch("/api/me").then(async (response) => {
      if (response.status === 401) {
        router.push("/login");
        return;
      }
      setMe(await response.json());
    });
  }, [router]);

  const used = me?.used ?? 0;
  const allowance = me?.allowance ?? 0;
  const pct = allowance > 0 ? Math.min(100, Math.round((used / allowance) * 100)) : 0;

  return (
    <main className="shell">
      <AppHeader demoMode={me?.demoMode} />
      <div className="dash-head">
        <div>
          <h1>Your plan</h1>
          <p className="muted" style={{ margin: 0 }}>Manage your plan and see how many reels you have used this month.</p>
        </div>
      </div>

      <section className="card">
        <div className="flow-meta">
          <div>
            <span className="muted small">Current plan</span>
            <h2 style={{ margin: "4px 0 0" }}>Free</h2>
          </div>
          <span className="badge good">Active</span>
        </div>
        <div style={{ marginTop: 16 }}>
          <div className="flow-meta small">
            <span>{used} of {allowance} reels used this month</span>
            <span className="muted">{me?.remaining ?? 0} left</span>
          </div>
          <div className="meter" style={{ marginTop: 8 }}><i style={{ width: `${pct}%` }} /></div>
        </div>
      </section>

      <div className="plan-cards" style={{ marginTop: 16 }}>
        <div className="plan-card current">
          <span className="badge good" style={{ alignSelf: "flex-start" }}>Current plan</span>
          <h2 style={{ margin: 0 }}>Free</h2>
          <div className="price">$0</div>
          <ul>
            <li>{allowance || 3} reels per month</li>
            <li>Dashboard with categories</li>
            <li>Community templates</li>
          </ul>
          <button className="btn secondary" disabled>Your plan</button>
        </div>
        <div className="plan-card">
          <span className="badge neutral" style={{ alignSelf: "flex-start" }}>Coming soon</span>
          <h2 style={{ margin: 0 }}>Pro</h2>
          <div className="price muted">Coming soon</div>
          <ul>
            <li>More reels each month</li>
            <li>Details to be announced</li>
          </ul>
          <button className="btn" onClick={() => setSoon("Pro")}>Upgrade</button>
        </div>
        <div className="plan-card">
          <span className="badge neutral" style={{ alignSelf: "flex-start" }}>Coming soon</span>
          <h2 style={{ margin: 0 }}>Business</h2>
          <div className="price muted">Coming soon</div>
          <ul>
            <li>For teams and multiple locations</li>
            <li>Details to be announced</li>
          </ul>
          <button className="btn" onClick={() => setSoon("Business")}>Upgrade</button>
        </div>
      </div>
      {soon ? <p className="notice" style={{ marginTop: 16 }}>Paid plans are coming soon. {soon} is not available yet, and nothing was charged.</p> : null}
      <p className="muted small" style={{ marginTop: 16 }}>Need more reels right now? <Link href="/settings">Your account settings</Link> show your usage.</p>
    </main>
  );
}
