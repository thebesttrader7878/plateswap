import Busboy from "busboy";
import { createWriteStream } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

export type StreamedUpload = {
  dir: string;
  filePath: string | null;
  fileName: string;
  mimeType: string;
  size: number;
  tooLarge: boolean;
  fields: Record<string, string>;
  cleanup: () => Promise<void>;
};

/**
 * Streams a multipart/form-data upload straight to a temp file on disk,
 * so large phone videos are never held in memory.
 */
export async function streamMultipartToDisk(request: Request, maxBytes: number): Promise<StreamedUpload> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("multipart/form-data") || !request.body) {
    throw new Error("Please choose a file.");
  }
  const dir = await mkdtemp(path.join(os.tmpdir(), "plateswap-upload-"));
  const cleanup = () => rm(dir, { recursive: true, force: true }).catch(() => undefined);
  const fields: Record<string, string> = {};
  let filePath: string | null = null;
  let fileName = "";
  let mimeType = "";
  let size = 0;
  let tooLarge = false;

  const bb = Busboy({ headers: { "content-type": contentType }, limits: { files: 1, fields: 10, fileSize: maxBytes + 1 } });
  const writes: Promise<void>[] = [];

  bb.on("field", (name, value) => {
    fields[name] = String(value);
  });
  bb.on("file", (name, stream, info) => {
    if (name !== "file" || filePath) {
      stream.resume();
      return;
    }
    filePath = path.join(dir, "upload.bin");
    fileName = info.filename ?? "";
    mimeType = info.mimeType ?? "";
    stream.on("data", (chunk: Buffer) => {
      size += chunk.length;
    });
    stream.on("limit", () => {
      tooLarge = true;
    });
    writes.push(pipeline(stream, createWriteStream(filePath)));
  });

  try {
    await pipeline(Readable.fromWeb(request.body as import("node:stream/web").ReadableStream), bb);
    await Promise.all(writes);
  } catch (error) {
    await cleanup();
    throw error;
  }
  if (size > maxBytes) tooLarge = true;
  return { dir, filePath, fileName, mimeType, size, tooLarge, fields, cleanup };
}
