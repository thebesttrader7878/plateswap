import { spawn } from "node:child_process";
import { mkdtemp, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import ffmpegPath from "ffmpeg-static";
import { MAX_CLIP_SECONDS, MIN_CLIP_SECONDS } from "../../config/limits";

function ffmpegBin(): string {
  return ffmpegPath || "ffmpeg";
}

let chain: Promise<unknown> = Promise.resolve();
/** Runs ffmpeg jobs one at a time so two uploads cannot double the memory use on a small server. */
export function withFfmpegLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(fn, fn);
  chain = run.catch(() => undefined);
  return run;
}

const LOW_MEMORY = ["-threads", "1", "-filter_threads", "1"];

export async function probeDurationSeconds(input: Buffer | string): Promise<number> {
  let dir: string | null = null;
  let file: string;
  if (typeof input === "string") {
    file = input;
  } else {
    dir = await mkdtemp(path.join(os.tmpdir(), "plateswap-"));
    file = path.join(dir, "clip.bin");
    await writeFile(file, input);
  }
  try {
    const output = await run(ffmpegBin(), [...LOW_MEMORY, "-i", file], true);
    const match = output.match(/Duration: (\d+):(\d+):(\d+(?:\.\d+)?)/);
    if (!match) throw new Error("Could not read that clip. Try an MP4 or MOV video.");
    return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
  } finally {
    if (dir) await rm(dir, { recursive: true, force: true });
  }
}

export function clampDuration(seconds: number, maxSeconds: number = MAX_CLIP_SECONDS): number {
  return Math.min(Math.min(MAX_CLIP_SECONDS, maxSeconds), Math.max(MIN_CLIP_SECONDS, Math.round(seconds)));
}

/** Convert every reference clip to the exact Muse Video 2 input shape. The API does not convert clips. Reads and writes files on disk. */
export async function prepareReferenceVideoFile(inputPath: string): Promise<{ path: string; durationSeconds: number; cleanup: () => Promise<void> }> {
  return withFfmpegLock(async () => {
    const original = await probeDurationSeconds(inputPath);
    if (original < MIN_CLIP_SECONDS - 0.05) {
      throw new Error("Please use a clip that is at least 4 seconds long.");
    }
    const dir = await mkdtemp(path.join(os.tmpdir(), "plateswap-ready-"));
    const output = path.join(dir, "ready.mp4");
    const cleanup = () => rm(dir, { recursive: true, force: true }).catch(() => undefined);
    try {
      await run(ffmpegBin(), [
        "-y",
        ...LOW_MEMORY,
        "-i",
        inputPath,
        "-t",
        String(MAX_CLIP_SECONDS),
        "-vf",
        "scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,fps=24,setsar=1",
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-pix_fmt",
        "yuv420p",
        "-r",
        "24",
        "-c:a",
        "aac",
        "-ac",
        "2",
        "-ar",
        "44100",
        "-movflags",
        "+faststart",
        "-map_metadata",
        "-1",
        "-metadata:s:v:0",
        "rotate=0",
        output,
      ]);
      const durationSeconds = await probeDurationSeconds(output);
      if (durationSeconds < MIN_CLIP_SECONDS - 0.25) {
        throw new Error("Please use a clip that is at least 4 seconds long.");
      }
      return { path: output, durationSeconds: Math.min(durationSeconds, MAX_CLIP_SECONDS), cleanup };
    } catch (error) {
      await cleanup();
      if (error instanceof Error && /at least 4 seconds/.test(error.message)) throw error;
      throw new Error("Could not read that clip. Try an MP4 or MOV video.");
    }
  });
}

export async function fileSize(file: string): Promise<number> {
  return (await stat(file)).size;
}

function run(bin: string, args: string[], allowFail = false): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args);
    let stderr = "";
    child.stderr.on("data", (chunk) => {
      stderr = (stderr + String(chunk)).slice(-20000);
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0 || allowFail) resolve(stderr);
      else reject(new Error("Could not prepare that clip."));
    });
  });
}
