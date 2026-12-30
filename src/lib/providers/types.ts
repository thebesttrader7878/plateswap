export type ProviderName = "demo" | "meta";

export type ProviderCredentials = {
  apiKey: string;
  source: "platform";
};

export type StartInput = {
  prompt: string;
  durationSeconds: number;
  videoUrl: string;
  dishImageUrl: string;
  backgroundImageUrl: string;
  safetyId: string;
};

export type StartResult = {
  jobId: string;
};

export type PollResult =
  | { status: "running" }
  | { status: "completed"; download: () => Promise<Buffer> }
  | { status: "failed"; message: string; retryable: boolean; rateLimited: boolean };

export interface VideoProvider {
  name: ProviderName;
  start(input: StartInput, credentials: ProviderCredentials): Promise<StartResult>;
  poll(jobId: string, credentials: ProviderCredentials): Promise<PollResult>;
}
