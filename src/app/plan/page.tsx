"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppHeader";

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
    <AppShell title="Plan" back="/settings" demoMode={me?.demoMode}>
      <section className="panel">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <span className="muted small">Current plan</span>
            <h1 style={{ marginTop: 2 }}>Free</h1>
          </div>
          <span className="pill good">Active</span>
        </div>
        <div style={{ marginTop: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between" }} className="small">
            <span>{used} of {allowance} reels used this month</span>
            <span className="muted">{me?.remaining ?? 0} left</span>
          </div>
          <div className="meter" style={{ marginTop: 8 }}><i style={{ width: `${pct}%` }} /></div>
        </div>
      </section>

      <p className="section-label">Plans</p>
      <div className="plan-grid">
        <div className="plan-card current">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2>Free</h2>
            <span className="pill accent">Current plan</span>
          </div>
          <div style={{ fontSize: 26, fontWeight: 750 }}>$0</div>
          <ul>
            <li>{allowance || 3} reels per month</li>
            <li>My Reels with categories</li>
            <li>Community templates</li>
          </ul>
        </div>
        <div className="plan-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2>Pro</h2>
            <span className="pill">Coming soon</span>
          </div>
          <p className="muted small">More reels each month. Details to be announced.</p>
          <button className="btn secondary" onClick={() => setSoon("Pro")}>Upgrade</button>
        </div>
        <div className="plan-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2>Business</h2>
            <span className="pill">Coming soon</span>
          </div>
          <p className="muted small">For teams and multiple locations. Details to be announced.</p>
          <button className="btn secondary" onClick={() => setSoon("Business")}>Upgrade</button>
        </div>
      </div>
      {soon ? <p className="msg warn">Paid plans are coming soon. {soon} is not available yet, and nothing was charged.</p> : null}
    </AppShell>
  );
}
