"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { PAID_PLANS } from "@/lib/plans";
import { CLIP_SECONDS_BY_PLAN } from "../../config/limits";

type Card = {
  id: string;
  name: string;
  price: string;
  per: string;
  lines: string[];
  popular?: boolean;
  business?: boolean;
};

const CARDS: Card[] = [
  { id: "free", name: "Free", price: "$0", per: "", lines: ["1 reel", "Up to " + CLIP_SECONDS_BY_PLAN.free + "s per reel", "No card needed"] },
  ...PAID_PLANS.map((p) => ({
    id: p.id,
    name: p.name,
    price: "$" + p.priceUsd,
    per: "/mo",
    lines: [p.reels + " reels a month", "Up to " + CLIP_SECONDS_BY_PLAN[p.id] + "s per reel"],
    popular: p.popular,
  })),
  { id: "business", name: "Business", price: "Custom", per: "", lines: ["Custom reel volume", "Up to " + CLIP_SECONDS_BY_PLAN.business + "s per reel", "For teams and multiple locations"], business: true },
];

export function LandingPricing() {
  const [signedIn, setSignedIn] = useState(false);
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [inquirySent, setInquirySent] = useState(false);
  const [inquiryError, setInquiryError] = useState("");

  useEffect(() => {
    fetch("/api/session")
      .then(async (r) => (r.ok ? ((await r.json()) as { signedIn?: boolean }) : null))
      .then((d) => setSignedIn(Boolean(d?.signedIn)))
      .catch(() => undefined);
  }, []);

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

  const planHref = signedIn ? "/plan" : "/signup";

  return (
    <section className="lp-section lp-pricing" id="pricing">
      <h2>Pricing</h2>
      <p className="t2 lp-sub">Start with 1 free reel. Upgrade any time, cancel any time.</p>
      <div className="lp-price-row">
        {CARDS.map((card) => (
          <div key={card.id} className={"lp-price-card" + (card.popular ? " popular" : "")}>
            {card.popular ? <span className="lp-popular">Most popular</span> : null}
            <h3>{card.name}</h3>
            <p className="lp-price">
              {card.price}
              {card.per ? <small>{card.per}</small> : null}
            </p>
            <ul>
              {card.lines.map((line) => (
                <li key={line}>
                  <Check size={16} aria-hidden="true" /> {line}
                </li>
              ))}
            </ul>
            {card.business ? (
              <button type="button" className="btn secondary" onClick={() => setInquiryOpen((v) => !v)}>
                Contact us
              </button>
            ) : (
              <Link className={"btn" + (card.popular ? "" : " secondary")} href={planHref}>
                {card.id === "free" ? "Start free" : signedIn ? "Choose " + card.name : "Get " + card.name}
              </Link>
            )}
          </div>
        ))}
      </div>

      {inquiryOpen ? (
        <div className="panel lp-inquiry" id="business-inquiry">
          {inquirySent ? (
            <p className="msg ok" style={{ margin: 0 }}>Thanks. We got your inquiry and will get back to you.</p>
          ) : (
            <form onSubmit={sendInquiry} className="inquiry-form">
              <h3>Business inquiry</h3>
              <label className="field">Name<input className="input" name="name" required maxLength={120} autoComplete="name" /></label>
              <label className="field">Business<input className="input" name="business" required maxLength={160} autoComplete="organization" /></label>
              <label className="field">Email<input className="input" name="email" type="email" required maxLength={200} autoComplete="email" /></label>
              <label className="field">How many reels a month?<input className="input" name="reels" maxLength={40} inputMode="numeric" /></label>
              <label className="field">Note<textarea className="input" name="note" rows={3} maxLength={2000} /></label>
              {inquiryError ? <p className="msg error">{inquiryError}</p> : null}
              <button className="btn" type="submit">Send inquiry</button>
            </form>
          )}
        </div>
      ) : null}
    </section>
  );
}
