"use client";

import { useEffect, useRef, useState } from "react";

const CARDS = [
  {
    title: "Upload your dish. Get a reel.",
    text: "PlateSwap takes a reel style you like, your dish, and your place, and sends back a vertical video ready to post.",
  },
  {
    title: "Three files, that's it",
    text: "A 4 to 30 second clip for the style, one clear photo of your dish, and one photo of your table or dining room.",
  },
  {
    title: "Make your first reel",
    text: "Each step shows a good and a bad example, so you know exactly what to upload.",
  },
];

export function Onboarding() {
  const [show, setShow] = useState(false);
  const [index, setIndex] = useState(0);
  const track = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/onboarding")
      .then(async (r) => (r.ok ? ((await r.json()) as { show: boolean }) : { show: false }))
      .then((data) => setShow(Boolean(data.show)))
      .catch(() => undefined);
  }, []);

  async function finish() {
    setShow(false);
    await fetch("/api/onboarding", { method: "POST" }).catch(() => undefined);
  }

  function go(next: number) {
    const el = track.current;
    if (!el) return;
    el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
    setIndex(next);
  }

  if (!show) return null;
  const last = index === CARDS.length - 1;

  return (
    <div className="onboard" role="dialog" aria-modal="true" aria-label="Welcome to PlateSwap">
      <div className="onboard-top">
        <button className="btn ghost auto" onClick={() => void finish()}>Skip</button>
      </div>
      <div
        className="onboard-track"
        ref={track}
        onScroll={(e) => {
          const el = e.currentTarget;
          setIndex(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
        }}
      >
        <div className="onboard-card">
          <div className="onboard-art pair">
            <div className="m"><img src="/examples/example-dish.jpg" alt="Example dish photo" /><span className="lbl">Your dish</span></div>
            <div className="m"><video src="/sample-reel.mp4" poster="/examples/example-after-reel.jpg" muted loop playsInline autoPlay /><span className="lbl">The reel</span></div>
          </div>
          <h2>{CARDS[0].title}</h2>
          <p>{CARDS[0].text}</p>
        </div>
        <div className="onboard-card">
          <div className="onboard-art trio">
            <div className="m"><video src="/sample-reel.mp4" poster="/examples/example-after-reel.jpg" muted loop playsInline autoPlay /><span className="lbl">Clip</span></div>
            <div className="m"><img src="/examples/example-dish.jpg" alt="Example dish photo" /><span className="lbl">Dish</span></div>
            <div className="m"><img src="/examples/example-background.jpg" alt="Example place photo" /><span className="lbl">Place</span></div>
          </div>
          <h2>{CARDS[1].title}</h2>
          <p>{CARDS[1].text}</p>
        </div>
        <div className="onboard-card">
          <div className="onboard-art pair">
            <div className="m"><img src="/examples/example-background.jpg" alt="Example place photo" /><span className="lbl">Place</span></div>
            <div className="m"><video src="/sample-reel.mp4" poster="/examples/example-after-reel.jpg" muted loop playsInline autoPlay /><span className="lbl">Result</span></div>
          </div>
          <h2>{CARDS[2].title}</h2>
          <p>{CARDS[2].text}</p>
        </div>
      </div>
      <div className="onboard-dots" aria-hidden="true">
        {CARDS.map((_, i) => <i key={i} className={i === index ? "on" : ""} />)}
      </div>
      <button className="btn" onClick={() => (last ? void finish() : go(index + 1))}>{last ? "Make my first reel" : "Next"}</button>
    </div>
  );
}
