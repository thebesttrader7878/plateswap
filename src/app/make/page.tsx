"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";

type Me = { demoMode: boolean; remaining: number; allowance: number };

type TemplatePrefill = {
  videoFileId: string;
  dishFileId: string;
  backgroundFileId: string;
  durationSeconds: number | null;
  note: string;
  title: string;
};

function MakeFlow() {
  const router = useRouter();
  const params = useSearchParams();
  const fromTemplate = params.get("template") === "1";
  const [step, setStep] = useState(1);
  const [me, setMe] = useState<Me | null>(null);
  const [rights, setRights] = useState(false);
  const [videoId, setVideoId] = useState("");
  const [dishId, setDishId] = useState("");
  const [backgroundId, setBackgroundId] = useState("");
  const [duration, setDuration] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [templateTitle, setTemplateTitle] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/me").then(async (response) => {
      if (response.status === 401) {
        router.push("/login");
        return;
      }
      setMe(await response.json());
    });
    fetch("/api/settings").then(async (response) => {
      if (response.ok) {
        const settings = (await response.json()) as { defaultNote?: string };
        if (settings.defaultNote) setNote((current) => current || settings.defaultNote || "");
      }
    });
    if (fromTemplate) {
      try {
        const raw = sessionStorage.getItem("plateswap_template");
        if (raw) {
          const prefill = JSON.parse(raw) as TemplatePrefill;
          setVideoId(prefill.videoFileId);
          setDishId(prefill.dishFileId);
          setBackgroundId(prefill.backgroundFileId);
          setDuration(prefill.durationSeconds ?? null);
          if (prefill.note) setNote(prefill.note);
          setTemplateTitle(prefill.title || "Community template");
          sessionStorage.removeItem("plateswap_template");
        }
      } catch {
        // ignore a bad prefill
      }
    }
  }, [router, fromTemplate]);

  async function upload(kind: string, file: File) {
    setBusy(true);
    setError("");
    const form = new FormData();
    form.set("kind", kind);
    form.set("file", file);
    const response = await fetch("/api/uploads", { method: "POST", body: form });
    const data = (await response.json()) as { id?: string; durationSeconds?: number; error?: string };
    setBusy(false);
    if (!response.ok || !data.id) {
      setError(data.error || "Could not upload that file.");
      return;
    }
    if (kind === "video") {
      setVideoId(data.id);
      setDuration(data.durationSeconds ?? null);
    }
    if (kind === "dish") setDishId(data.id);
    if (kind === "background") setBackgroundId(data.id);
  }

  async function makeReel() {
    setBusy(true);
    setError("");
    const response = await fetch("/api/reels", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        videoFileId: videoId,
        dishFileId: dishId,
        backgroundFileId: backgroundId,
        note,
        rightsConfirmed: rights,
      }),
    });
    const data = (await response.json()) as { id?: string; error?: string };
    setBusy(false);
    if (!response.ok || !data.id) {
      setError(data.error || "Could not start that reel.");
      return;
    }
    router.push(`/reels/${data.id}`);
  }

  return (
    <main className="shell mid">
      <AppHeader demoMode={me?.demoMode} />
      <section className="card">
        <div className="flow-meta">
          <span className="badge">Step {step} of 3</span>
          <span className="muted small">{me ? `${me.remaining} free reels left this month` : "Loading"}</span>
        </div>
        <div className="progress" aria-hidden="true">
          <i className={step >= 1 ? "on" : ""} />
          <i className={step >= 2 ? "on" : ""} />
          <i className={step >= 3 ? "on" : ""} />
        </div>
        {templateTitle ? (
          <div className="template-banner">
            <strong>Template loaded: {templateTitle}</strong>
            <p className="muted small" style={{ margin: "4px 0 0" }}>
              We copied its clip and photos into your own files. Swap any of them below. Confirm you have the rights to use the clip.
            </p>
          </div>
        ) : null}
        {step === 1 ? (
          <>
            <h1>Add a reel you like</h1>
            <p className="muted">Use a 4 to 30 second clip, such as a pizza spin or a cheese pull. Good clips are steady, well lit, and show the food clearly.</p>
            <label className="check">
              <input type="checkbox" checked={rights} onChange={(event) => setRights(event.target.checked)} />
              <span>I own this clip or have the rights to use it</span>
            </label>
            <label className="upload">
              {videoId ? "Replace reference clip" : "Choose reference clip"}
              <input
                type="file"
                accept="video/mp4,video/quicktime,video/webm"
                disabled={!rights || busy}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void upload("video", file);
                }}
              />
            </label>
            {videoId ? <p className="ready">Clip ready{duration ? ` · ${duration} seconds` : ""}</p> : null}
            <div className="flow-actions">
              <button className="btn" disabled={!videoId || busy} onClick={() => setStep(2)}>{busy ? "Uploading..." : "Next"}</button>
            </div>
          </>
        ) : null}
        {step === 2 ? (
          <>
            <h1>Add a photo of your dish</h1>
            <p className="muted">A clear photo of the whole dish works best. Avoid heavy filters.</p>
            <div className="example-row">
              <img className="phone" src="/examples/example-dish.jpg" alt="Example dish photo" />
              <p className="muted small">Example of a good dish photo.</p>
            </div>
            <label className="upload">
              {dishId ? "Replace dish photo" : "Choose dish photo"}
              <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void upload("dish", file);
              }} />
            </label>
            {dishId ? <p className="ready">Dish photo ready</p> : null}
            <div className="flow-actions">
              <button className="btn secondary auto" onClick={() => setStep(1)}>Back</button>
              <button className="btn" disabled={!dishId || busy} onClick={() => setStep(3)}>{busy ? "Uploading..." : "Next"}</button>
            </div>
          </>
        ) : null}
        {step === 3 ? (
          <>
            <h1>Add your place</h1>
            <p className="muted">Upload a photo of your restaurant, counter, or table.</p>
            <div className="example-row">
              <img className="phone" src="/examples/example-background.jpg" alt="Example background photo" />
              <p className="muted small">Example of a good background photo.</p>
            </div>
            <label className="upload">
              {backgroundId ? "Replace background photo" : "Choose background photo"}
              <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void upload("background", file);
              }} />
            </label>
            {backgroundId ? <p className="ready">Background photo ready</p> : null}
            <label className="field">
              Optional note
              <textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="wood table by a window" />
            </label>
            {duration ? <p className="muted">Your reel will be about {duration} seconds.</p> : null}
            <div className="flow-actions">
              <button className="btn secondary auto" onClick={() => setStep(2)}>Back</button>
              <button className="btn" disabled={!backgroundId || busy} onClick={() => void makeReel()}>{busy ? "Starting..." : "Make my reel"}</button>
            </div>
          </>
        ) : null}
        {error ? <p className="error">{error}</p> : null}
      </section>
    </main>
  );
}

export default function MakePage() {
  return (
    <Suspense fallback={null}>
      <MakeFlow />
    </Suspense>
  );
}
