import type { PollResult, ProviderCredentials, ProviderMedia, StartInput, StartResult, VideoProvider } from "./types";

// META_API_BASE_URL is only for local testing against a mock. Production uses the official endpoint.
const BASE_URL = process.env.META_API_BASE_URL?.trim() || "https://api.meta.ai/v1";

export class ProviderError extends Error {
  rateLimited: boolean;
  retryable: boolean;
  retryAfterSeconds: number;
  status: number;
  code: string;
  stage: string;
  constructor(
    message: string,
    options: { rateLimited?: boolean; retryable?: boolean; retryAfterSeconds?: number; status?: number; code?: string; stage?: string },
  ) {
    super(message);
    this.rateLimited = options.rateLimited ?? false;
    this.retryable = options.retryable ?? false;
    this.retryAfterSeconds = options.retryAfterSeconds ?? 0;
    this.status = options.status ?? 0;
    this.code = options.code ?? "";
    this.stage = options.stage ?? "";
  }
}

type MetaError = { code?: string; message?: string; retryable?: boolean; type?: string; param?: string | null };

type MetaVideo = {
  id?: string;
  status?: string;
  error?: MetaError;
};

/** Removes the API key and anything that looks like a bearer token before text is logged or stored. */
export function redactSecrets(text: string, apiKey?: string): string {
  let out = String(text ?? "");
  if (apiKey && apiKey.length >= 6) out = out.split(apiKey).join("[redacted]");
  // Header errors quote the whole value, which can hold the key with odd characters in it.
  out = out.replace(/Bearer[^"\n]*/gi, "Bearer [redacted]");
  out = out.replace(/data:[a-z]+\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]+/gi, "[inline media]");
  return out.slice(0, 600);
}

/** Error class, message, and cause (code included), safe to log. */
export function describeError(error: unknown, apiKey?: string): { errorClass: string; message: string; cause: string; causeCode: string } {
  const err = error instanceof Error ? error : null;
  const cause = err ? (err as Error & { cause?: unknown }).cause : undefined;
  const causeObj = cause instanceof Error ? cause : null;
  const causeCode =
    cause && typeof cause === "object" && "code" in cause ? String((cause as { code?: unknown }).code ?? "") : "";
  return {
    errorClass: err ? (err instanceof ProviderError ? "ProviderError" : err.name || "Error") : typeof error,
    message: redactSecrets(err ? err.message : String(error), apiKey),
    cause: redactSecrets(causeObj ? causeObj.message : cause ? String(cause) : "", apiKey),
    causeCode,
  };
}

export function logProvider(event: string, details: Record<string, unknown>): void {
  try {
    console.error("[reel-generation] " + event + " " + JSON.stringify(details));
  } catch {
    console.error("[reel-generation] " + event);
  }
}

/** Short, plain reason shown on the Failed card. Never includes upstream text or secrets. */
export function userFacingReason(input: { status?: number; code?: string; message?: string; stage?: string }): string {
  const code = (input.code ?? "").toLowerCase();
  const message = (input.message ?? "").toLowerCase();
  const status = input.status ?? 0;
  const tail = " Your free reel was not used.";
  if (status === 401 || code === "invalid_api_key" || /unauthorized|invalid api key|authentication/.test(message)) {
    return "The video service did not accept the API key." + tail;
  }
  if (status === 402 || /billing|payment|credit|balance|quota|insufficient/.test(code + " " + message)) {
    return "The video service says the account needs billing or credits." + tail;
  }
  if (status === 404 || code === "model_not_found" || /model/.test(message)) {
    return "The Meta account for this API key does not have access to the Muse Video model." + tail;
  }
  if (status === 403 || code === "user_blocked" || /permission|not allowed|access/.test(message)) {
    return "The video service refused this request for this account." + tail;
  }
  if (code === "content_policy_violation" || /content policy|safety/.test(message)) {
    return "The video service safety check blocked this clip, photo, or result. Try a different clip or photo." + tail;
  }
  if (/invalid header|bytestring|invalid character/.test(message)) {
    return "The Meta API key saved on the server has extra characters, so the request could not be sent." + tail;
  }
  if (/missing file/.test(message)) {
    return "The uploaded clip or photos were no longer on the server. Please upload them again." + tail;
  }
  if (/fetch failed|network|econn|enotfound|etimedout|socket|dns/.test(code + " " + message)) {
    return "The server could not reach the video service. Please try again in a few minutes." + tail;
  }
  if (/download|robots|url/.test(message)) {
    return "The video service could not read the uploaded clip or photos." + tail;
  }
  if (status === 429 || code === "service_overloaded" || /rate limit|overloaded|busy/.test(message)) {
    return "The video service was busy. Please try again in a few minutes." + tail;
  }
  if (status === 400 || code === "invalid_request" || input.stage === "upload") {
    return "The video service could not use this clip or these photos." + tail;
  }
  if (status >= 500) {
    return "The video service had a problem. Please try again in a few minutes." + tail;
  }
  return "We could not finish that reel." + tail;
}

function retryAfter(response: Response): number {
  const raw = response.headers.get("retry-after");
  const parsed = raw ? Number(raw) : NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 2;
}

export function jitteredDelayMs(retryAfterSeconds: number, attempt: number): number {
  const base = Math.max(retryAfterSeconds, Math.min(30, 2 ** attempt)) * 1000;
  return base + Math.floor(Math.random() * 750);
}

async function metaFetch(url: string, init: RequestInit, attempt = 0): Promise<Response> {
  const response = await fetch(url, init);
  if (response.status !== 429 || attempt >= 4) return response;
  await new Promise((resolve) => setTimeout(resolve, jitteredDelayMs(retryAfter(response), attempt)));
  return metaFetch(url, init, attempt + 1);
}

function extensionFor(contentType: string): string {
  if (contentType === "image/png") return "png";
  if (contentType === "image/webp") return "webp";
  if (contentType.startsWith("image/")) return "jpg";
  return "mp4";
}

/**
 * Uploads one input to the Meta Files API and returns its file_id.
 * This way Meta never has to download our files from this server, which has no disk and can sleep or restart.
 */
async function uploadToMeta(media: ProviderMedia, label: string, apiKey: string): Promise<string> {
  const form = new FormData();
  form.set("purpose", "user_data");
  const name = label + "." + extensionFor(media.contentType);
  form.set("file", new Blob([new Uint8Array(media.bytes)], { type: media.contentType }), name);
  let response: Response;
  logProvider("calling Meta", { stage: "upload", label, endpoint: `${BASE_URL}/files` });
  try {
    response = await metaFetch(`${BASE_URL}/files`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
    });
  } catch (error) {
    const info = describeError(error, apiKey);
    logProvider("upload network error", { stage: "upload", label, ...info });
    throw new ProviderError("Could not reach the video service. " + info.message + " " + info.cause, { retryable: true, stage: "upload" });
  }
  const body = (await response.json().catch(() => ({}))) as { id?: string; error?: MetaError };
  if (!response.ok || !body.id) {
    const message = redactSecrets(body.error?.message ?? "", apiKey);
    logProvider("upload failed", {
      label,
      status: response.status,
      code: body.error?.code ?? "",
      type: body.error?.type ?? "",
      message,
      bytes: media.bytes.length,
      contentType: media.contentType,
    });
    throw new ProviderError(message || "Could not upload that file.", {
      status: response.status,
      code: body.error?.code ?? "",
      stage: "upload",
      rateLimited: response.status === 429,
      retryable: response.status === 429 || response.status >= 500,
      retryAfterSeconds: retryAfter(response),
    });
  }
  logProvider("upload ok", { label, bytes: media.bytes.length, contentType: media.contentType });
  return body.id;
}

function dataUrl(media: ProviderMedia): string {
  return `data:${media.contentType};base64,${media.bytes.toString("base64")}`;
}

export const metaProvider: VideoProvider = {
  name: "meta",
  async start(input: StartInput, credentials: ProviderCredentials): Promise<StartResult> {
    const apiKey = credentials.apiKey;
    let referenceVideo: Record<string, string> = { video_url: input.videoUrl };
    let dish: Record<string, string> = { image_url: input.dishImageUrl };
    let background: Record<string, string> = { image_url: input.backgroundImageUrl };
    let inputMode = "url";

    if (input.video && input.dish && input.background) {
      try {
        const videoId = await uploadToMeta(input.video, "reference-video", apiKey);
        const dishId = await uploadToMeta(input.dish, "dish-image", apiKey);
        const backgroundId = await uploadToMeta(input.background, "background-image", apiKey);
        referenceVideo = { file_id: videoId };
        dish = { file_id: dishId };
        background = { file_id: backgroundId };
        inputMode = "file_id";
      } catch (error) {
        const authProblem =
          error instanceof ProviderError && (error.status === 401 || error.status === 403 || error.status === 402 || error.rateLimited);
        if (authProblem || !(error instanceof ProviderError) || error.status === 0) throw error;
        // Files API refused the upload itself. Send the bytes inline instead, which also needs no public URL.
        logProvider("upload unavailable, sending inline data URLs", { status: error.status, code: error.code });
        referenceVideo = { video_url: dataUrl(input.video) };
        dish = { image_url: dataUrl(input.dish) };
        background = { image_url: dataUrl(input.background) };
        inputMode = "data_url";
      }
    }

    let response: Response;
    logProvider("calling Meta", { stage: "start", inputMode, endpoint: `${BASE_URL}/videos` });
    try {
      response = await metaFetch(`${BASE_URL}/videos`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "muse-video-2.0",
          prompt: input.prompt,
          reference_videos: [referenceVideo],
          reference_images: [dish, background],
          duration: input.durationSeconds,
          ratio: "9:16",
          resolution: "720p",
          safety_identifier: input.safetyId.slice(0, 64),
        }),
      });
    } catch (error) {
      const info = describeError(error, apiKey);
      logProvider("start network error", { stage: "start", inputMode, ...info });
      throw new ProviderError("Could not reach the video service. " + info.message + " " + info.cause, { retryable: true, stage: "start" });
    }
    const body = (await response.json().catch(() => ({}))) as MetaVideo & { error?: MetaError };
    if (!response.ok || !body.id) {
      const message = redactSecrets(body.error?.message ?? "", apiKey);
      logProvider("start failed", {
        inputMode,
        status: response.status,
        code: body.error?.code ?? "",
        type: body.error?.type ?? "",
        param: body.error?.param ?? "",
        message,
        duration: input.durationSeconds,
      });
      if (response.status === 429) {
        throw new ProviderError("The video service is busy.", {
          rateLimited: true,
          retryable: true,
          retryAfterSeconds: retryAfter(response),
          status: 429,
          code: body.error?.code ?? "",
          stage: "start",
        });
      }
      throw new ProviderError(message || "Could not start that reel.", {
        retryable: response.status >= 500,
        status: response.status,
        code: body.error?.code ?? "",
        stage: "start",
      });
    }
    logProvider("start ok", { inputMode, jobId: body.id, status: body.status ?? "", duration: input.durationSeconds });
    return { jobId: body.id };
  },
  async poll(jobId: string, credentials: ProviderCredentials): Promise<PollResult> {
    const apiKey = credentials.apiKey;
    const response = await metaFetch(`${BASE_URL}/videos/${encodeURIComponent(jobId)}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (response.status === 429) {
      return { status: "running" };
    }
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as MetaVideo;
      const message = redactSecrets(body.error?.message ?? "", apiKey);
      logProvider("poll http error", { jobId, status: response.status, code: body.error?.code ?? "", message });
      return {
        status: "failed",
        message: "Could not check that reel.",
        retryable: response.status >= 500 || response.status === 404,
        rateLimited: false,
        httpStatus: response.status,
        code: body.error?.code ?? "",
        upstreamMessage: message,
      };
    }
    const body = (await response.json()) as MetaVideo;
    if (body.status === "queued" || body.status === "in_progress") return { status: "running" };
    if (body.status === "completed") {
      logProvider("completed", { jobId });
      return {
        status: "completed",
        download: async () => {
          const content = await metaFetch(`${BASE_URL}/videos/${encodeURIComponent(jobId)}/content`, {
            headers: { Authorization: `Bearer ${apiKey}` },
          });
          if (!content.ok) {
            logProvider("download failed", { jobId, status: content.status });
            throw new Error("Could not save the finished reel.");
          }
          return Buffer.from(await content.arrayBuffer());
        },
      };
    }
    const message = redactSecrets(body.error?.message ?? "", apiKey);
    logProvider("job failed", {
      jobId,
      status: body.status ?? "",
      code: body.error?.code ?? "",
      retryable: body.error?.retryable ?? null,
      message,
    });
    return {
      status: "failed",
      message: message || "That reel could not be finished.",
      retryable: body.error?.retryable !== false,
      rateLimited: body.error?.code === "service_overloaded",
      httpStatus: 200,
      code: body.error?.code ?? "",
      upstreamMessage: message,
    };
  },
};
