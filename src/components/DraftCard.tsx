"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Slot = { id: string; url: string; durationSeconds: number | null } | null;
export type Draft = {
  step: number;
  video: Slot;
  dish: Slot;
  background: Slot;
  rightsConfirmed: boolean;
  note: string;
  updatedAt: string;
};

const STEP_NAMES = ["", "the style clip", "your dish photo", "your place photo"];

export function DraftCard() {
  const [draft, setDraft] = useState<Draft | null>(null);

  useEffect(() => {
    fetch("/api/draft")
      .then(async (r) => (r.ok ? ((await r.json()) as { draft: Draft | null }) : { draft: null }))
      .then((data) => setDraft(data.draft))
      .catch(() => undefined);
  }, []);

  if (!draft) return null;
  const slots = [draft.video, draft.dish, draft.background].filter(Boolean);
  const count = slots.filter(Boolean).length;

  async function discard() {
    await fetch("/api/draft", { method: "DELETE" });
    setDraft(null);
  }

  return (
    <div className="draft-card" data-testid="draft-card">
      <div className="thumbs" aria-hidden="true">
        {slots.map((slot, i) => (
          <span key={i}>
            {slot ? (i === 0 ? <video src={slot.url} muted playsInline preload="metadata" /> : <img src={slot.url} alt="" />) : null}
          </span>
        ))}
      </div>
      <div className="grow">
        <strong>Continue your draft</strong>
        <div className="muted small">Step {draft.step} of 3 · {count} of 3 files</div>
      </div>
      <Link className="btn" href="/make?resume=1">Continue</Link>
      <button className="icon-btn" aria-label="Discard draft" onClick={() => void discard()} style={{ width: 36, height: 36 }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
      </button>
    </div>
  );
}
