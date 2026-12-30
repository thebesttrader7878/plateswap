"use client";

import { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";

export type HookExample = {
  photo: string;
  photoWebp: string;
  photoAlt: string;
  video: string;
  poster: string;
  videoLabel: string;
};

export const HOOK_EXAMPLES: HookExample[] = [
  {
    photo: "/examples/seven-pizza.jpg",
    photoWebp: "/examples/seven-pizza.webp",
    photoAlt: "Photo of a sliced sausage pizza on a pizza peel in a restaurant kitchen",
    video: "/examples/seven-reel.mp4",
    poster: "/examples/seven-reel-poster.jpg",
    videoLabel: "Reel of a sausage pizza slice being lifted with a cheese pull",
  },
  {
    photo: "/examples/seven-supreme.jpg",
    photoWebp: "/examples/seven-supreme.webp",
    photoAlt: "Photo of a cut supreme pizza in a cardboard box",
    video: "/examples/seven-supreme-reel.mp4",
    poster: "/examples/seven-supreme-reel-poster.jpg",
    videoLabel: "Reel of a supreme pizza slice being lifted to show the toppings and crust",
  },
];

export const HOOK_PHOTO = HOOK_EXAMPLES[0].photo;
export const HOOK_VIDEO = HOOK_EXAMPLES[0].video;
export const HOOK_POSTER = HOOK_EXAMPLES[0].poster;

/** One of Seven's own reels. Autoplays muted and loops. Tap the button to hear the sound. */
export function HookVideo({ example = 0, lazy = false, active = true, className }: { example?: number; lazy?: boolean; active?: boolean; className?: string }) {
  const ex = HOOK_EXAMPLES[example] ?? HOOK_EXAMPLES[0];
  const ref = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const [load, setLoad] = useState(!lazy);

  useEffect(() => {
    if (active && !load) setLoad(true);
  }, [active, load]);

  useEffect(() => {
    const v = ref.current;
    if (!v || !load) return;
    if (active) void v.play().catch(() => {});
    else v.pause();
  }, [active, load]);

  return (
    <>
      <video
        ref={ref}
        className={className}
        src={load ? ex.video : undefined}
        poster={ex.poster}
        muted
        loop
        playsInline
        autoPlay={active}
        preload={lazy ? "none" : "metadata"}
        aria-label={ex.videoLabel}
      />
      <button
        type="button"
        className="sound-btn"
        aria-label={muted ? "Unmute video" : "Mute video"}
        aria-pressed={!muted}
        onClick={() => {
          const v = ref.current;
          if (!v) return;
          v.muted = !v.muted;
          if (!v.muted) void v.play().catch(() => {});
          setMuted(v.muted);
        }}
      >
        {muted ? <VolumeX size={16} strokeWidth={2} /> : <Volume2 size={16} strokeWidth={2} />}
      </button>
    </>
  );
}

export function HookPhoto({ example = 0, alt, className }: { example?: number; alt?: string; className?: string }) {
  const ex = HOOK_EXAMPLES[example] ?? HOOK_EXAMPLES[0];
  return (
    <picture>
      <source srcSet={ex.photoWebp} type="image/webp" />
      <img className={className} src={ex.photo} alt={alt ?? ex.photoAlt} width={900} height={1200} loading={example === 0 ? "eager" : "lazy"} />
    </picture>
  );
}
