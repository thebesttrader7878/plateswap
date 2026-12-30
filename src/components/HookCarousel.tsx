"use client";

import { useRef, useState } from "react";
import { HOOK_EXAMPLES, HookPhoto, HookVideo } from "@/components/HookVideo";

/** Swipeable before/after pairs of Seven's real examples, with an iOS-style segmented control. */
export function HookCarousel() {
  const [index, setIndex] = useState(0);
  const track = useRef<HTMLDivElement>(null);

  function go(i: number) {
    const el = track.current;
    if (!el) return;
    el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
    setIndex(i);
  }

  return (
    <div className="ba-wrap">
      <div className="seg-ctl" role="tablist" aria-label="Examples">
        {HOOK_EXAMPLES.map((_, i) => (
          <button key={i} type="button" role="tab" aria-selected={index === i} className={index === i ? "on" : ""} onClick={() => go(i)}>
            Example {i + 1}
          </button>
        ))}
      </div>
      <p className="ba-credit">Made with PlateSwap. Real examples from the owner&apos;s own restaurant.</p>
      <div
        className="ba-track"
        ref={track}
        onScroll={(e) => {
          const el = e.currentTarget;
          const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
          if (i !== index) setIndex(i);
        }}
      >
        {HOOK_EXAMPLES.map((_, i) => (
          <div className="ba-slide" key={i} role="tabpanel" aria-hidden={index !== i}>
            <div className="ba">
              <figure>
                <HookPhoto example={i} />
                <figcaption>Before: a photo of your dish</figcaption>
              </figure>
              <figure>
                <HookVideo example={i} lazy={i > 0} active={index === i} />
                <figcaption>After: a reel</figcaption>
              </figure>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
