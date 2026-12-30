/**
 * Hidden instruction sent to the video maker. Tune this file later.
 * @Video1 is the owner's reference clip, @Image1 is their dish, @Image2 is the background.
 */
export const GENERATION_PROMPT_TEMPLATE = `Edit @Video1. Do not continue it and do not invent a new camera move.

Keep the exact camera motion, timing, framing, pacing, and visual style of @Video1.

Replace the food in @Video1 with the dish shown in @Image1. Match that dish exactly: shape, toppings, colors, texture, portion, and plating. The food must look like the same dish a guest would be served.

Replace the setting with the background shown in @Image2. Keep the dish as the clear subject.

Make the result realistic and appetizing, like a phone reel filmed in a real restaurant. Vertical 9:16. No text, captions, logos, watermarks, or overlays of any kind. No speech.`;

export function buildGenerationPrompt(note?: string | null): string {
  const trimmed = note?.trim() ?? "";
  if (!trimmed) return GENERATION_PROMPT_TEMPLATE;
  return `${GENERATION_PROMPT_TEMPLATE}\n\nOwner note: ${trimmed}`;
}
