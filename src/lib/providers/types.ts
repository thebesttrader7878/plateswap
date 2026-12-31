export type ProviderName = "demo" | "meta";

export type ProviderCredentials = {
  apiKey: string;
  source: "platform";
};

export type ProviderMedia = {
  bytes: Buffer;
  contentType: string;
};

export type StartInput = {
  prompt: string;
  durationSeconds: number;
  videoUrl: string;
  dishImageUrl: string;
  backgroundImageUrl: string;
  safetyId: string;
  /** Raw inputs. When present, the Meta provider uploads them instead of handing Meta a URL to fetch. */
  video?: ProviderMedia;
  dish?: ProviderMedia;
  background?: ProviderMedia;
};

export type StartResult = {
  jobId: string;
};

export type PollResult =
  | { status: "running" }
  | { status: "completed"; download: () => Promise<Buffer> }
  | {
      status: "failed";
      message: string;
      retryable: boolean;
      rateLimited: boolean;
      httpStatus?: number;
      code?: string;
      upstreamMessage?: string;
    };

export interface VideoProvider {
  name: ProviderName;
  start(input: StartInput, credentials: ProviderCredentials): Promise<StartResult>;
  poll(jobId: string, credentials: ProviderCredentials): Promise<PollResult>;
}
