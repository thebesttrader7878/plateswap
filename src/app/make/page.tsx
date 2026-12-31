"use client";

import { HookVideo } from "@/components/HookVideo";
import { CLIP_SECONDS_BY_PLAN, MAX_CLIP_SECONDS, MIN_CLIP_SECONDS, clipLimitForPlan } from "../../../config/limits";
import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, X, Upload, Film, Image as ImageIcon, CircleHelp, Loader2 } from "lucide-react";
import { AppShell } from "@/components/AppHeader";
import { Sheet } from "@/components/Sheet";
import { DraftCard } from "@/components/DraftCard";
import { Onboarding } from "@/components/Onboarding";
import { InspireRow } from "@/components/InspireRow";

type Me = { demoMode: boolean; remaining: number; allowance: number; used?: number; freeReelUsed?: boolean; blockedBy?: string | null; plan?: string; maxClipSeconds?: number };

type DraftSlot = { id: string; url: string; durationSeconds: number | null } | null;

type Slot = "video" | "dish" | "background";

type Picked = {
  id: string;
  url: string;
  name: string;
  duration?: number | null;
  width?: number;
  height?: number;
};

type TemplatePrefill = {
  videoFileId: string;
  dishFileId: string;
  backgroundFileId: string;
  durationSeconds: number | null;
  note: string;
  title: string;
};

const MAX_VIDEO_MB = 40;
const MAX_IMAGE_MB = 12;
const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm"];
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

function readVideoMeta(file: File, timeoutMs = 8000): Promise<{ duration: number; width: number; height: number }> {
  // iOS Safari sometimes never fires loadedmetadata or error for HEVC .mov files,
  // so give up after a few seconds and let the server read the length instead.
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    let done = false;
    const finish = (value: { duration: number; width: number; height: number }) => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      video.removeAttribute("src");
      video.load();
      URL.revokeObjectURL(url);
      resolve(value);
    };
    const timer = window.setTimeout(() => finish({ duration: NaN, width: 0, height: 0 }), timeoutMs);
    video.preload = "metadata";
    video.muted = true;
    video.playsInline = true;
    video.onloadedmetadata = () => finish({ duration: video.duration, width: video.videoWidth, height: video.videoHeight });
    video.onerror = () => finish({ duration: NaN, width: 0, height: 0 });
    video.src = url;
  });
}

type UploadResult = { ok: true; id: string; durationSeconds?: number } | { ok: false; error: string };

function postUpload(form: FormData, onProgress: (pct: number) => void, timeoutMs: number): Promise<UploadResult> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/uploads");
    xhr.timeout = timeoutMs;
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.upload.onload = () => onProgress(100);
    xhr.onload = () => {
      let data: { id?: string; durationSeconds?: number; error?: string } = {};
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        data = {};
      }
      if (xhr.status >= 200 && xhr.status < 300 && data.id) resolve({ ok: true, id: data.id, durationSeconds: data.durationSeconds });
      else if (xhr.status === 401) resolve({ ok: false, error: "Please sign in again, then retry the upload." });
      else resolve({ ok: false, error: data.error || "Could not upload that file. Tap Retry to try again." });
    };
    xhr.ontimeout = () => resolve({ ok: false, error: "The upload took too long and was stopped. Check your connection and tap Retry." });
    xhr.onerror = () => resolve({ ok: false, error: "The upload failed. Check your connection and tap Retry." });
    xhr.onabort = () => resolve({ ok: false, error: "The upload was cancelled. Tap Retry to try again." });
    xhr.send(form);
  });
}

function readImageMeta(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      resolve({ width: 0, height: 0 });
      URL.revokeObjectURL(url);
    };
    img.src = url;
  });
}

function orientationLabel(width?: number, height?: number) {
  if (!width || !height) return "";
  if (height > width * 1.1) return "Vertical";
  if (width > height * 1.1) return "Horizontal";
  return "Square";
}

function MakeFlow() {
  const router = useRouter();
  const params = useSearchParams();
  const fromTemplate = params.get("template") === "1";
  const resume = params.get("resume") === "1";
  const [step, setStep] = useState(1);
  const [me, setMe] = useState<Me | null>(null);
  const [rights, setRights] = useState(false);
  const [picked, setPicked] = useState<Record<Slot, Picked | null>>({ video: null, dish: null, background: null });
  const [slotError, setSlotError] = useState<Record<Slot, string>>({ video: "", dish: "", background: "" });
  const [slotWarn, setSlotWarn] = useState<Record<Slot, string>>({ video: "", dish: "", background: "" });
  const [uploading, setUploading] = useState<Slot | null>(null);
  const [uploadPct, setUploadPct] = useState(0);
  const [uploadPhase, setUploadPhase] = useState<"reading" | "uploading" | "processing">("uploading");
  const [retryFiles, setRetryFiles] = useState<Record<Slot, File | null>>({ video: null, dish: null, background: null });
  const [note, setNote] = useState("");
  const [templateTitle, setTemplateTitle] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [lengthUpsell, setLengthUpsell] = useState("");
  const [draftReady, setDraftReady] = useState(false);
  const [hasDraft, setHasDraft] = useState(false);
  const [resumed, setResumed] = useState(false);
  const inputRefs = {
    video: useRef<HTMLInputElement>(null),
    dish: useRef<HTMLInputElement>(null),
    background: useRef<HTMLInputElement>(null),
  };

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
          setPicked({
            video: { id: prefill.videoFileId, url: "", name: "Clip from template", duration: prefill.durationSeconds },
            dish: { id: prefill.dishFileId, url: "", name: "Dish photo from template" },
            background: { id: prefill.backgroundFileId, url: "", name: "Place photo from template" },
          });
          if (prefill.note) setNote(prefill.note);
          setTemplateTitle(prefill.title || "Community template");
          sessionStorage.removeItem("plateswap_template");
        }
      } catch {
        // ignore a bad prefill
      }
    }
  }, [router, fromTemplate]);

  useEffect(() => {
    if (fromTemplate) {
      setDraftReady(true);
      return;
    }
    fetch("/api/draft")
      .then(async (response) => (response.ok ? ((await response.json()) as { draft: null | { step: number; video: DraftSlot; dish: DraftSlot; background: DraftSlot; rightsConfirmed: boolean; note: string } }) : { draft: null }))
      .then(({ draft }) => {
        if (!draft) return;
        setHasDraft(true);
        if (!resume) return;
        const toPicked = (slot: DraftSlot, name: string): Picked | null =>
          slot ? { id: slot.id, url: slot.url, name, duration: slot.durationSeconds } : null;
        setPicked({
          video: toPicked(draft.video, "Saved clip"),
          dish: toPicked(draft.dish, "Saved dish photo"),
          background: toPicked(draft.background, "Saved place photo"),
        });
        setRights(draft.rightsConfirmed);
        if (draft.note) setNote(draft.note);
        let target = draft.step;
        if (!draft.video) target = 1;
        else if (!draft.dish && target > 2) target = 2;
        setStep(target);
        setResumed(true);
      })
      .catch(() => undefined)
      .finally(() => setDraftReady(true));
  }, [fromTemplate, resume]);

  useEffect(() => {
    if (!draftReady) return;
    if (!resume && hasDraft && !fromTemplate && !(picked.video || picked.dish || picked.background)) return;
    const any = picked.video || picked.dish || picked.background;
    const timer = window.setTimeout(() => {
      if (!any) {
        if (resumed) void fetch("/api/draft", { method: "DELETE" });
        return;
      }
      void fetch("/api/draft", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          step,
          videoFileId: picked.video?.id ?? null,
          dishFileId: picked.dish?.id ?? null,
          backgroundFileId: picked.background?.id ?? null,
          rightsConfirmed: rights,
          note,
        }),
      })
        .then(() => setHasDraft(true))
        .catch(() => undefined);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [draftReady, step, picked, rights, note, resume, hasDraft, fromTemplate, resumed]);

  function setSlot(slot: Slot, value: Picked | null) {
    setPicked((current) => ({ ...current, [slot]: value }));
  }

  async function upload(slot: Slot, file: File) {
    setSlotError((c) => ({ ...c, [slot]: "" }));
    setSlotWarn((c) => ({ ...c, [slot]: "" }));
    setRetryFiles((c) => ({ ...c, [slot]: null }));
    const isVideo = slot === "video";
    const sizeMb = file.size / (1024 * 1024);
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";

    if (isVideo) {
      const okType = VIDEO_TYPES.includes(file.type) || ["mp4", "mov", "webm", "m4v"].includes(ext);
      if (!okType) {
        setSlotError((c) => ({ ...c, video: "That file type won't work. Use an MP4, MOV, or WebM clip." }));
        return;
      }
      if (sizeMb > MAX_VIDEO_MB) {
        setSlotError((c) => ({ ...c, video: `That clip is ${sizeMb.toFixed(0)} MB. The limit is ${MAX_VIDEO_MB} MB. Try a shorter clip or export it at a lower quality.` }));
        return;
      }
      setUploading("video");
      setUploadPhase("reading");
      const meta = await readVideoMeta(file);
      setUploading(null);
      if (Number.isFinite(meta.duration) && meta.duration < 3.95) {
        setSlotError((c) => ({ ...c, video: `That clip is ${meta.duration.toFixed(1)} seconds. Clips need to be at least 4 seconds.` }));
        return;
      }
      setLengthUpsell("");
      const planLimit = me?.maxClipSeconds ?? clipLimitForPlan(me?.plan);
      if (Number.isFinite(meta.duration) && meta.duration > MAX_CLIP_SECONDS + 0.5) {
        setSlotWarn((c) => ({ ...c, video: `That clip is ${Math.round(meta.duration)} seconds. Only the first ${MAX_CLIP_SECONDS} seconds will be used.` }));
      }
      if (Number.isFinite(meta.duration) && planLimit < MAX_CLIP_SECONDS && meta.duration > planLimit + 0.5) {
        setLengthUpsell(
          `That clip is ${Math.round(meta.duration)} seconds. Your plan makes reels up to ${planLimit} seconds, so your reel will be ${planLimit} seconds. Pro unlocks ${MAX_CLIP_SECONDS}s reels.`,
        );
      }
      if (meta.width && meta.height && meta.width > meta.height) {
        setSlotWarn((c) => ({ ...c, video: (c.video ? c.video + " " : "") + "This clip is horizontal. It will be cropped to vertical 9:16, so the sides get cut off." }));
      }
      await send(slot, file, { duration: meta.duration, width: meta.width, height: meta.height });
      return;
    }

    const okType = IMAGE_TYPES.includes(file.type) || ["jpg", "jpeg", "png", "webp"].includes(ext);
    if (!okType) {
      setSlotError((c) => ({ ...c, [slot]: "That file type won't work. Use a JPG, PNG, or WebP photo." }));
      return;
    }
    if (sizeMb > MAX_IMAGE_MB) {
      setSlotError((c) => ({ ...c, [slot]: `That photo is ${sizeMb.toFixed(1)} MB. The limit is ${MAX_IMAGE_MB} MB.` }));
      return;
    }
    const meta = await readImageMeta(file);
    if (meta.width && meta.height && Math.max(meta.width, meta.height) < 720) {
      setSlotWarn((c) => ({ ...c, [slot]: "This photo is small. A sharper photo gives a sharper reel." }));
    }
    await send(slot, file, { width: meta.width, height: meta.height });
  }

  async function send(slot: Slot, file: File, meta: { duration?: number; width?: number; height?: number }) {
    setUploading(slot);
    setUploadPct(0);
    setUploadPhase("uploading");
    setRetryFiles((c) => ({ ...c, [slot]: null }));
    const form = new FormData();
    form.set("kind", slot);
    form.set("file", file);
    // Allow slow phone connections, but never wait forever: 3 minutes plus time per MB.
    const timeoutMs = 180000 + Math.ceil(file.size / (1024 * 1024)) * 5000;
    const result = await postUpload(
      form,
      (pct) => {
        setUploadPct(pct);
        if (pct >= 100) setUploadPhase("processing");
      },
      timeoutMs,
    );
    setUploading(null);
    if (!result.ok) {
      setSlotError((c) => ({ ...c, [slot]: result.error }));
      setRetryFiles((c) => ({ ...c, [slot]: file }));
      return;
    }
    setSlot(slot, {
      id: result.id,
      url: URL.createObjectURL(file),
      name: file.name,
      duration: slot === "video" ? (result.durationSeconds ?? null) : null,
      width: meta.width,
      height: meta.height,
    });
  }

  function remove(slot: Slot) {
    setSlot(slot, null);
    setSlotWarn((c) => ({ ...c, [slot]: "" }));
    setSlotError((c) => ({ ...c, [slot]: "" }));
    const input = inputRefs[slot].current;
    if (input) input.value = "";
  }

  async function makeReel() {
    if (me && me.remaining <= 0) {
      setPaywallOpen(true);
      return;
    }
    setBusy(true);
    setError("");
    const response = await fetch("/api/reels", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        videoFileId: picked.video?.id,
        dishFileId: picked.dish?.id,
        backgroundFileId: picked.background?.id,
        note,
        rightsConfirmed: rights,
      }),
    });
    const data = (await response.json().catch(() => ({}))) as { id?: string; error?: string; paywall?: boolean };
    setBusy(false);
    if (response.status === 402 || data.paywall) {
      setMe((current) => (current ? { ...current, remaining: 0, freeReelUsed: true } : current));
      setPaywallOpen(true);
      return;
    }
    if (!response.ok || !data.id) {
      setError(data.error || "Could not start that reel.");
      return;
    }
    router.push(`/reels/${data.id}`);
  }

  const planClipLimit = me?.maxClipSeconds ?? clipLimitForPlan(me?.plan);
  const video = picked.video;
  const dish = picked.dish;
  const background = picked.background;
  const titles = ["Pick a reel style", "Add your dish", "Add your place"];

  function fileInput(slot: Slot, accept: string, disabled = false) {
    return (
      <input
        ref={inputRefs[slot]}
        type="file"
        accept={accept}
        disabled={disabled}
        aria-label={slot === "video" ? "Choose reference clip" : slot === "dish" ? "Choose dish photo" : "Choose background photo"}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void upload(slot, file);
          event.target.value = "";
        }}
      />
    );
  }

  function dropZone(slot: Slot, label: string, hint: string, disabled = false) {
    const isVideo = slot === "video";
    const accept = isVideo ? "video/mp4,video/quicktime,video/webm,.mov" : "image/jpeg,image/png,image/webp";
    const loading = uploading === slot;
    return (
      <label className={`drop${disabled ? " disabled" : ""}${loading ? " busy" : ""}`}>
        <span className="drop-icon">
          {loading ? <Loader2 size={24} className="spin" /> : isVideo ? <Film size={24} /> : <Upload size={24} />}
        </span>
        <strong>
          {loading
            ? uploadPhase === "reading"
              ? "Reading your clip..."
              : uploadPhase === "processing"
                ? "Preparing your clip..."
                : "Uploading... " + uploadPct + "%"
            : label}
        </strong>
        {loading && uploadPhase !== "reading" ? (
          <span className="upload-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={uploadPct}>
            <span className={uploadPhase === "processing" ? "upload-bar-fill indeterminate" : "upload-bar-fill"} style={{ width: uploadPct + "%" }} />
          </span>
        ) : null}
        <span className="muted small">{loading ? "Keep this page open" : disabled ? "Check the box above first" : hint}</span>
        {fileInput(slot, accept, disabled || loading)}
      </label>
    );
  }

  function previewCard(slot: Slot) {
    const item = picked[slot];
    if (!item) return null;
    const isVideo = slot === "video";
    const accept = isVideo ? "video/mp4,video/quicktime,video/webm,.mov" : "image/jpeg,image/png,image/webp";
    const orient = orientationLabel(item.width, item.height);
    return (
      <div className="preview">
        <div className="media">
          {item.url ? (
            isVideo ? <video src={item.url} muted playsInline loop autoPlay /> : <img src={item.url} alt="" />
          ) : (
            <div style={{ width: "100%", height: "100%", display: "grid", placeItems: "center", color: "var(--muted)" }}>
              {isVideo ? <Film size={24} /> : <ImageIcon size={24} />}
            </div>
          )}
        </div>
        <div className="info">
          <span className="pill good" style={{ alignSelf: "flex-start" }}><Check size={13} /> {isVideo ? "Clip ready" : "Photo ready"}</span>
          <span className="name">{item.name}</span>
          <span className="muted small">
            {isVideo && item.duration ? `${Math.round(item.duration)} seconds` : ""}
            {isVideo && item.duration && orient ? " · " : ""}
            {orient}
            {item.width && item.height ? ` · ${item.width}x${item.height}` : ""}
          </span>
          {slotWarn[slot] ? <span className="msg warn" style={{ marginTop: 0 }}>{slotWarn[slot]}</span> : null}
          <div className="actions">
            <label className="btn secondary sm">
              Replace
              {fileInput(slot, accept, uploading === slot)}
            </label>
            <button className="btn ghost sm" type="button" onClick={() => remove(slot)}>
              <X size={16} /> Remove
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <AppShell
      title={titles[step - 1]}
      demoMode={me?.demoMode}
      actions={
        <button className="icon-btn" onClick={() => setGuideOpen(true)} aria-label="How to get the best reel">
          <CircleHelp size={22} />
        </button>
      }
    >
      <div className="step-meta">
        <span>Step {step} of 3</span>
        <span>
          {me ? (me.remaining > 0 ? "1 free reel" : "Your free reel is used") : ""}
        </span>
      </div>
      <div className="steps" aria-hidden="true">
        {[1, 2, 3].map((n) => (
          <span key={n} className={`seg${step > n ? " done" : step === n ? " on" : ""}`}><i /></span>
        ))}
      </div>

      <Onboarding />
      {step === 1 && !resume && !fromTemplate ? <DraftCard /> : null}
      {resumed ? <p className="msg ok" style={{ marginTop: 0, marginBottom: 12 }}>Draft restored. Pick up where you left off.</p> : null}

      {templateTitle ? (
        <div className="msg warn" style={{ marginTop: 0, marginBottom: 12 }}>
          Template loaded: {templateTitle}. Its clip and photos were copied into your files. Replace any of them below, and check the rights box.
        </div>
      ) : null}

      {step === 1 ? (
        <section className="step-body">
          <h1>Upload a reel you like</h1>
          <p className="t2" style={{ marginTop: 6 }}>This clip sets the style. Your reel copies its camera moves, timing, and pacing, with your dish and your place swapped in.</p>


          <label className="check" style={{ marginTop: 16 }}>
            <input type="checkbox" checked={rights} onChange={(event) => setRights(event.target.checked)} />
            <span>I own this clip or have the rights to use it</span>
          </label>

          {video ? previewCard("video") : dropZone("video", "Choose reference clip", `MP4, MOV, or WebM · ${MIN_CLIP_SECONDS} to ${planClipLimit} seconds on your plan · up to 40 MB`, !rights)}
          {slotError.video ? (
            <p className="msg error">
              {slotError.video}
              {retryFiles.video && !uploading ? (
                <button type="button" className="btn small retry-btn" onClick={() => void upload("video", retryFiles.video!)}>
                  Retry
                </button>
              ) : null}
            </p>
          ) : null}
          {lengthUpsell ? <p className="msg warn length-upsell">{lengthUpsell} <Link href="/plan">See Pro</Link></p> : null}

          <div className="guide">
            <p className="guide-title">What a good clip looks like</p>
            <div className="guide-grid">
              <div className="guide-card">
                <video src="/sample-reel.mp4" poster="/examples/example-after-reel.jpg" muted loop playsInline autoPlay />
                <span className="guide-tag good"><Check size={13} /> Good</span>
                <span className="guide-example">Example</span>
                <span className="guide-cap">Vertical, steady, food stays in frame</span>
              </div>
              <div className="guide-card avoid">
                <img src="/examples/example-cheese-pull.jpg" alt="Example frame from a clip" style={{ filter: "blur(3px) saturate(0.7) brightness(0.8)" }} />
                <span className="guide-tag bad"><X size={13} /> Avoid</span>
                <span className="guide-example">Example</span>
                <span className="guide-cap">Shaky, blurry, or cuts between shots</span>
              </div>
            </div>
          </div>

          <ul className="checklist">
            <li><Check size={16} /> One continuous shot, {MIN_CLIP_SECONDS} to {planClipLimit} seconds on your plan</li>
            <li><Check size={16} /> Vertical 9:16, filmed on a phone held upright</li>
            <li><Check size={16} /> Steady camera and bright, even light</li>
            <li><Check size={16} /> The food stays visible the whole time</li>
          </ul>
          <ul className="checklist avoid">
            <li><X size={16} /> Fast cuts, heavy filters, text, or watermarks</li>
            <li><X size={16} /> Clips under 4 seconds</li>
          </ul>

          <dl className="specs">
            <dt>File types</dt><dd>MP4, MOV, or WebM</dd>
            <dt>Length</dt><dd>{MIN_CLIP_SECONDS} to {planClipLimit} seconds on your plan. Up to {MAX_CLIP_SECONDS} seconds on Pro, Max, and Business. Longer clips are trimmed.</dd>
            <dt>Size</dt><dd>Up to 40 MB</dd>
            <dt>Shape</dt><dd>Vertical 9:16 recommended. Other shapes are cropped to 9:16.</dd>
            <dt>Output</dt><dd>Your reel matches this clip&apos;s length, up to {planClipLimit} seconds on your plan.</dd>
          </dl>

        </section>
      ) : null}

      {step === 2 ? (
        <section className="step-body">
          <h1>Add a photo of your dish</h1>
          <p className="t2" style={{ marginTop: 6 }}>The food in your clip is replaced with this dish. It should look exactly like what you want people to see.</p>


          {dish ? previewCard("dish") : dropZone("dish", "Choose dish photo", "JPG, PNG, or WebP · up to 12 MB")}
          {slotError.dish ? (
            <p className="msg error">
              {slotError.dish}
              {retryFiles.dish && !uploading ? (
                <button type="button" className="btn small retry-btn" onClick={() => void upload("dish", retryFiles.dish!)}>
                  Retry
                </button>
              ) : null}
            </p>
          ) : null}

          <div className="guide">
            <p className="guide-title">What a good dish photo looks like</p>
            <div className="guide-grid">
              <div className="guide-card">
                <img src="/examples/example-dish.jpg" alt="Example dish photo" />
                <span className="guide-tag good"><Check size={13} /> Good</span>
                <span className="guide-example">Example</span>
                <span className="guide-cap">Whole dish, sharp, fills the frame</span>
              </div>
              <div className="guide-card avoid">
                <img src="/examples/example-background.jpg" alt="Example photo where the dish is small in the frame" />
                <span className="guide-tag bad"><X size={13} /> Avoid</span>
                <span className="guide-example">Example</span>
                <span className="guide-cap">No dish in the photo, just an empty table</span>
              </div>
            </div>
          </div>

          <ul className="checklist">
            <li><Check size={16} /> Bright light, dish fills the frame</li>
            <li><Check size={16} /> The whole dish is visible, including the plate</li>
            <li><Check size={16} /> Sharp focus, no heavy filters</li>
            <li><Check size={16} /> No hands or faces needed</li>
          </ul>

          <dl className="specs">
            <dt>How many</dt><dd>1 photo</dd>
            <dt>File types</dt><dd>JPG, PNG, or WebP</dd>
            <dt>Size</dt><dd>Up to 12 MB</dd>
            <dt>Angle</dt><dd>Match the angle of your reference clip if you can</dd>
          </dl>

        </section>
      ) : null}

      {step === 3 ? (
        <section className="step-body">
          <h1>Add your place</h1>
          <p className="t2" style={{ marginTop: 6 }}>This photo becomes the background behind your dish. Use your table, counter, or dining room.</p>


          {background ? previewCard("background") : dropZone("background", "Choose background photo", "JPG, PNG, or WebP · up to 12 MB")}
          {slotError.background ? (
            <p className="msg error">
              {slotError.background}
              {retryFiles.background && !uploading ? (
                <button type="button" className="btn small retry-btn" onClick={() => void upload("background", retryFiles.background!)}>
                  Retry
                </button>
              ) : null}
            </p>
          ) : null}

          <div className="guide">
            <p className="guide-title">What a good place photo looks like</p>
            <div className="guide-grid">
              <div className="guide-card">
                <img src="/examples/example-background.jpg" alt="Example background photo" />
                <span className="guide-tag good"><Check size={13} /> Good</span>
                <span className="guide-example">Example</span>
                <span className="guide-cap">Your real table or room, well lit</span>
              </div>
              <div className="guide-card avoid">
                <img src="/examples/example-burger.jpg" alt="Example close-up food photo" />
                <span className="guide-tag bad"><X size={13} /> Avoid</span>
                <span className="guide-example">Example</span>
                <span className="guide-cap">A close-up of food. Save that for the dish photo.</span>
              </div>
            </div>
          </div>


          <ul className="checklist">
            <li><Check size={16} /> Show the spot where the dish would sit</li>
            <li><Check size={16} /> Bright, natural light</li>
            <li><Check size={16} /> No customers&apos; faces</li>
          </ul>

          <dl className="specs">
            <dt>How many</dt><dd>1 photo</dd>
            <dt>File types</dt><dd>JPG, PNG, or WebP</dd>
            <dt>Size</dt><dd>Up to 12 MB</dd>
          </dl>

          <label className="field" style={{ marginTop: 16 }}>
            Optional note
            <textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="wood table by a window" />
          </label>

          <div className="panel" style={{ marginTop: 4 }}>
            <h2>What you&apos;ll get</h2>
            <p className="t2 small" style={{ marginTop: 4 }}>
              A vertical 9:16 MP4{video?.duration ? `, about ${Math.round(video.duration)} seconds long` : ""}. It keeps the camera moves and pacing of your clip, shows your dish, and uses your place as the background. No text or captions.
            </p>
            <div className="result-preview">
              <figure>
                <div className="m">{video?.url ? <video src={video.url} muted playsInline loop autoPlay /> : <video src="/sample-reel.mp4" muted playsInline preload="metadata" />}</div>
                <figcaption>Style: your clip</figcaption>
              </figure>
              <figure>
                <div className="m">{dish?.url ? <img src={dish.url} alt="" /> : <ImageIcon size={20} />}</div>
                <figcaption>Food: your dish</figcaption>
              </figure>
              <figure>
                <div className="m">{background?.url ? <img src={background.url} alt="" /> : null}</div>
                <figcaption>Scene: your place</figcaption>
              </figure>
            </div>
            <div className="result-out">
              <div className="m">
                <HookVideo />
              </div>
              <div>
                <span className="pill">Example result</span>
                <p className="small t2" style={{ marginTop: 6 }}>Real reel made with MenuReel AI, from a photo of this sausage pizza. Your result uses your own clip, dish, and place.</p>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {step === 1 ? <InspireRow /> : null}

      {error ? <p className="msg error">{error}</p> : null}

      <div className="flow-bar">
        {step > 1 ? (
          <button className="btn secondary back" onClick={() => setStep(step - 1)}>Back</button>
        ) : null}
        {step === 1 ? (
          <button className="btn" disabled={!video || uploading !== null} onClick={() => setStep(2)}>Next: add your dish</button>
        ) : null}
        {step === 2 ? (
          <button className="btn" disabled={!dish || uploading !== null} onClick={() => setStep(3)}>Next: add your place</button>
        ) : null}
        {step === 3 ? (
          <button className="btn" disabled={!background || !video || !dish || busy || uploading !== null} onClick={() => void makeReel()}>
            {busy ? "Starting..." : "Make my reel"}
          </button>
        ) : null}
      </div>

      <Sheet open={paywallOpen} title="Your free reel is used" onClose={() => setPaywallOpen(false)}>
        <div className="paywall">
          <p className="t2">Every account includes 1 free reel. To make more reels, choose a plan.</p>
          <div className="paywall-plans">
          {[
            { name: "Starter", price: "$19/mo", reels: "10 reels a month", secs: CLIP_SECONDS_BY_PLAN.starter },
            { name: "Pro", price: "$39/mo", reels: "25 reels a month", secs: CLIP_SECONDS_BY_PLAN.pro, popular: true },
            { name: "Max", price: "$79/mo", reels: "60 reels a month", secs: CLIP_SECONDS_BY_PLAN.max },
          ].map((p) => (
            <div className="paywall-plan" key={p.name}>
              <div>
                <strong>{p.name}</strong>{p.popular ? <span className="pill accent" style={{ marginLeft: 8 }}>Most popular</span> : null}
                <div className="muted small">{p.price} · {p.reels} · up to {p.secs}s</div>
              </div>
              <Link className={`btn sm${p.popular ? "" : " secondary"}`} href="/plan">See {p.name}</Link>
            </div>
          ))}
          <div className="paywall-plan">
            <div>
              <strong>Business</strong>
              <div className="muted small">Custom pricing for teams and multiple locations · up to {CLIP_SECONDS_BY_PLAN.business}s</div>
            </div>
            <Link className="btn secondary sm" href="/plan">Contact us</Link>
          </div>
        </div>
        <p className="muted small paywall-note">Pick a plan to keep making reels.</p>
          <button className="btn secondary" onClick={() => setPaywallOpen(false)}>Not now</button>
        </div>
      </Sheet>

      <Sheet open={guideOpen} title="How to get the best reel" onClose={() => setGuideOpen(false)}>
        <p className="t2 small">MenuReel AI takes three files. Each one controls a different part of the result.</p>
        <div className="list" style={{ marginTop: 12 }}>
          <div className="list-row">
            <Film size={20} />
            <div className="grow">
              <strong>1. Reference clip = the style</strong>
              <div className="muted small">MP4, MOV, or WebM · {MIN_CLIP_SECONDS} to {MAX_CLIP_SECONDS} seconds · up to 40 MB · vertical 9:16 best. Steady, one shot, food visible.</div>
            </div>
          </div>
          <div className="list-row">
            <ImageIcon size={20} />
            <div className="grow">
              <strong>2. Dish photo = the food</strong>
              <div className="muted small">1 photo · JPG, PNG, or WebP · up to 12 MB. Whole dish, fills the frame, bright and sharp.</div>
            </div>
          </div>
          <div className="list-row">
            <ImageIcon size={20} />
            <div className="grow">
              <strong>3. Place photo = the background</strong>
              <div className="muted small">1 photo · JPG, PNG, or WebP · up to 12 MB. Your table, counter, or dining room.</div>
            </div>
          </div>
        </div>
        <p className="section-label">You get</p>
        <p className="t2 small">A vertical 9:16 MP4 at 720p, the same length as your clip (up to {planClipLimit} seconds on your plan), with no text or captions.</p>
        <p className="section-label">Tips</p>
        <ul className="checklist" style={{ marginTop: 0 }}>
          <li><Check size={16} /> Use a clip with one continuous camera move, like a slow push-in or a cheese pull.</li>
          <li><Check size={16} /> Photograph the dish from a similar angle to the clip.</li>
          <li><Check size={16} /> Skip heavy filters. They carry into the result.</li>
        </ul>
        <button className="btn" style={{ marginTop: 16 }} onClick={() => setGuideOpen(false)}>Got it</button>
      </Sheet>
    </AppShell>
  );
}

export default function MakePage() {
  return (
    <Suspense fallback={null}>
      <MakeFlow />
    </Suspense>
  );
}
