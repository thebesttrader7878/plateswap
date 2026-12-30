import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import ffmpegPath from "ffmpeg-static";
import { MAX_CLIP_SECONDS, MIN_CLIP_SECONDS } from "../../config/limits";

function ffmpegBin(): string {
  return ffmpegPath || "ffmpeg";
}

export async function probeDurationSeconds(bytes: Buffer): Promise<number> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "plateswap-"));
  const input = path.join(dir, "clip.bin");
  try {
    await writeFile(input, bytes);
    const output = await run(ffmpegBin(), ["-i", input], true);
    const match = output.match(/Duration: (\d+):(\d+):(\d+(?:\.\d+)?)/);
    if (!match) throw new Error("Could not read that clip.");
    return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export function clampDuration(seconds: number, maxSeconds: number = MAX_CLIP_SECONDS): number {
  return Math.min(Math.min(MAX_CLIP_SECONDS, maxSeconds), Math.max(MIN_CLIP_SECONDS, Math.round(seconds)));
}

/** Convert every reference clip to the exact Muse Video 2 input shape. The API does not convert clips. */
export async function prepareReferenceVideo(bytes: Buffer): Promise<{ bytes: Buffer; durationSeconds: number }> {
  const original = await probeDurationSeconds(bytes);
  if (original < MIN_CLIP_SECONDS - 0.05) {
    throw new Error("Please use a clip that is at least 4 seconds long.");
  }
  const dir = await mkdtemp(path.join(os.tmpdir(), "plateswap-"));
  const input = path.join(dir, "input.bin");
  const output = path.join(dir, "ready.mp4");
  try {
    await writeFile(input, bytes);
    await run(ffmpegBin(), [
      "-y",
      "-i",
      input,
      "-t",
      String(MAX_CLIP_SECONDS),
      "-vf",
      "scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,fps=24,setsar=1",
      "-c:v",
      "libx264",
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
    const ready = await readFile(output);
    const durationSeconds = await probeDurationSeconds(ready);
    if (durationSeconds < MIN_CLIP_SECONDS - 0.25) {
      throw new Error("Please use a clip that is at least 4 seconds long.");
    }
    return { bytes: ready, durationSeconds: Math.min(durationSeconds, MAX_CLIP_SECONDS) };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

function run(bin: string, args: string[], allowFail = false): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args);
    let stderr = "";
    child.stderr.on("data", (chunk) => {
      stderr += String(chunk);
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0 || allowFail) resolve(stderr);
      else reject(new Error("Could not prepare that clip."));
    });
  });
}
