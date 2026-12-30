import type { PollResult, ProviderCredentials, StartInput, StartResult, VideoProvider } from "./types";

const BASE_URL = "https://api.meta.ai/v1";

export class ProviderError extends Error {
  rateLimited: boolean;
  retryable: boolean;
  retryAfterSeconds: number;
  constructor(message: string, options: { rateLimited?: boolean; retryable?: boolean; retryAfterSeconds?: number }) {
    super(message);
    this.rateLimited = options.rateLimited ?? false;
    this.retryable = options.retryable ?? false;
    this.retryAfterSeconds = options.retryAfterSeconds ?? 0;
  }
}

type MetaVideo = {
  id?: string;
  status?: string;
  error?: { code?: string; message?: string; retryable?: boolean };
};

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

export const metaProvider: VideoProvider = {
  name: "meta",
  async start(input: StartInput, credentials: ProviderCredentials): Promise<StartResult> {
    const response = await metaFetch(`${BASE_URL}/videos`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${credentials.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "muse-video-2.0",
        prompt: input.prompt,
        reference_videos: [{ video_url: input.videoUrl }],
        reference_images: [{ image_url: input.dishImageUrl }, { image_url: input.backgroundImageUrl }],
        duration: input.durationSeconds,
        ratio: "9:16",
        resolution: "720p",
        safety_identifier: input.safetyId.slice(0, 64),
      }),
    });
    const body = (await response.json().catch(() => ({}))) as MetaVideo & { error?: { message?: string } };
    if (response.status === 429) {
      throw new ProviderError("The video service is busy.", {
        rateLimited: true,
        retryable: true,
        retryAfterSeconds: retryAfter(response),
      });
    }
    if (!response.ok || !body.id) {
      throw new ProviderError(body.error?.message || "Could not start that reel.", {
        retryable: response.status >= 500,
      });
    }
    return { jobId: body.id };
  },
  async poll(jobId: string, credentials: ProviderCredentials): Promise<PollResult> {
    const response = await metaFetch(`${BASE_URL}/videos/${encodeURIComponent(jobId)}`, {
      headers: { Authorization: `Bearer ${credentials.apiKey}` },
    });
    if (response.status === 429) {
      return { status: "running" };
    }
    if (!response.ok) {
      return { status: "failed", message: "Could not check that reel.", retryable: true, rateLimited: false };
    }
    const body = (await response.json()) as MetaVideo;
    if (body.status === "queued" || body.status === "in_progress") return { status: "running" };
    if (body.status === "completed") {
      return {
        status: "completed",
        download: async () => {
          const content = await metaFetch(`${BASE_URL}/videos/${encodeURIComponent(jobId)}/content`, {
            headers: { Authorization: `Bearer ${credentials.apiKey}` },
          });
          if (!content.ok) throw new Error("Could not save the finished reel.");
          return Buffer.from(await content.arrayBuffer());
        },
      };
    }
    return {
      status: "failed",
      message: body.error?.message || "That reel could not be finished.",
      retryable: body.error?.retryable !== false,
      rateLimited: body.error?.code === "service_overloaded",
    };
  },
};
