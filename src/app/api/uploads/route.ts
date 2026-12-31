import { requireUser } from "@/lib/auth";
import { saveFileFromPath } from "@/lib/files";
import { assertSameOriginMutation, friendlyError, json } from "@/lib/http";
import { streamMultipartToDisk } from "@/lib/multipart";
import { prepareReferenceVideoFile, clampDuration } from "@/lib/video";
import { MAX_IMAGE_BYTES, MAX_VIDEO_BYTES } from "../../../../config/limits";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function sniffImage(head: Buffer): string | null {
  if (head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return "image/jpeg";
  if (head.length >= 8 && head.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (head.length >= 12 && head.subarray(0, 4).toString("ascii") === "RIFF" && head.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  return null;
}

export async function POST(request: Request) {
  const blocked = assertSameOriginMutation(request);
  if (blocked) return blocked;
  const user = await requireUser(request);
  if (user instanceof Response) return user;

  // Reject oversized bodies before reading anything (multipart overhead allowance of 1 MB).
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_VIDEO_BYTES + 1024 * 1024) return friendlyError("That file is too large. Please use a video under 40 MB.", 413);

  let upload;
  try {
    upload = await streamMultipartToDisk(request, MAX_VIDEO_BYTES);
  } catch {
    return friendlyError("The upload didn't finish. Please try again.");
  }

  try {
    const kind = String(upload.fields.kind ?? "");
    if (!upload.filePath || upload.size === 0) return friendlyError("Please choose a file.");

    if (kind === "video") {
      if (upload.tooLarge) return friendlyError("That clip is too large. Please use a video under 40 MB.", 413);
      try {
        const prepared = await prepareReferenceVideoFile(upload.filePath);
        try {
          const saved = await saveFileFromPath({
            userId: user.id,
            kind: "video",
            contentType: "video/mp4",
            filePath: prepared.path,
            durationSeconds: prepared.durationSeconds,
          });
          return json({ id: saved.id, durationSeconds: clampDuration(prepared.durationSeconds) });
        } finally {
          await prepared.cleanup();
        }
      } catch (error) {
        return friendlyError(error instanceof Error ? error.message : "Could not read that clip.");
      }
    }

    if (kind !== "dish" && kind !== "background") return friendlyError("Please choose what this photo is for.");
    if (upload.tooLarge || upload.size > MAX_IMAGE_BYTES) return friendlyError("That photo is too large.");
    const head = Buffer.alloc(16);
    const fh = await (await import("node:fs/promises")).open(upload.filePath, "r");
    try {
      await fh.read(head, 0, 16, 0);
    } finally {
      await fh.close();
    }
    const sniffed = sniffImage(head);
    const type = sniffed && (IMAGE_TYPES.has(upload.mimeType) || !upload.mimeType || upload.mimeType === "application/octet-stream") ? sniffed : null;
    if (!type || !IMAGE_TYPES.has(type)) return friendlyError("Please upload a JPG, PNG, or WebP photo.");
    const saved = await saveFileFromPath({ userId: user.id, kind, contentType: type, filePath: upload.filePath });
    return json({ id: saved.id });
  } finally {
    await upload.cleanup();
  }
}
