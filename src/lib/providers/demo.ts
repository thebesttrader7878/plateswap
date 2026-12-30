import { readFile } from "node:fs/promises";
import path from "node:path";
import { DEMO_WAIT_MS } from "../../../config/limits";
import type { PollResult, StartInput, StartResult, VideoProvider } from "./types";

const started = new Map<string, number>();

export const demoProvider: VideoProvider = {
  name: "demo",
  async start(_input: StartInput): Promise<StartResult> {
    const jobId = `demo_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    started.set(jobId, Date.now());
    return { jobId };
  },
  async poll(jobId: string): Promise<PollResult> {
    const began = started.get(jobId) ?? Date.now() - DEMO_WAIT_MS;
    if (Date.now() - began < DEMO_WAIT_MS) return { status: "running" };
    return {
      status: "completed",
      download: async () => readFile(path.join(process.cwd(), "assets/sample-reel.mp4")),
    };
  },
};
