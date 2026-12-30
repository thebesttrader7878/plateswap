import { requireUser } from "@/lib/auth";
import { saveFile } from "@/lib/files";
import { assertSameOriginMutation, friendlyError, json } from "@/lib/http";
import { prepareReferenceVideo, clampDuration } from "@/lib/video";
import { MAX_IMAGE_BYTES, MAX_VIDEO_BYTES } from "../../../../config/limits";

export const dynamic = "force-dynamic";

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function POST(request: Request) {
  const blocked = assertSameOriginMutation(request);
  if (blocked) return blocked;
  const user = await requireUser(request);
  if (user instanceof Response) return user;

  const form = await request.formData();
  const kind = String(form.get("kind") ?? "");
  const file = form.get("file");
  if (!(file instanceof File)) return friendlyError("Please choose a file.");
  const bytes = Buffer.from(await file.arrayBuffer());

  if (kind === "video") {
    if (bytes.length > MAX_VIDEO_BYTES) return friendlyError("That clip is too large. Please use a shorter video.");
    try {
      const prepared = await prepareReferenceVideo(bytes);
      const saved = await saveFile({
        userId: user.id,
        kind: "video",
        contentType: "video/mp4",
        bytes: prepared.bytes,
        durationSeconds: prepared.durationSeconds,
      });
      return json({ id: saved.id, durationSeconds: clampDuration(prepared.durationSeconds) });
    } catch (error) {
      return friendlyError(error instanceof Error ? error.message : "Could not read that clip.");
    }
  }

  if (kind !== "dish" && kind !== "background") return friendlyError("Please choose what this photo is for.");
  if (!IMAGE_TYPES.has(file.type)) return friendlyError("Please upload a JPG, PNG, or WebP photo.");
  if (bytes.length > MAX_IMAGE_BYTES) return friendlyError("That photo is too large.");
  const saved = await saveFile({
    userId: user.id,
    kind,
    contentType: file.type,
    bytes,
  });
  return json({ id: saved.id });
}
