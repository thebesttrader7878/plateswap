"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Item = { id: string; title: string; videoUrl?: string | null; posterUrl?: string | null };

/** Live community feed row for the landing page. Renders nothing when the feed is empty. */
export function LandingFeed() {
  const [items, setItems] = useState<Item[]>([]);

  useEffect(() => {
    fetch("/api/community?sort=likes")
      .then(async (r) => (r.ok ? ((await r.json()) as { templates?: Item[] }) : { templates: [] }))
      .then((data) => setItems((data.templates ?? []).filter((t) => t.videoUrl).slice(0, 10)))
      .catch(() => undefined);
  }, []);

  if (items.length === 0) return null;

  return (
    <section className="lp-section lp-feed" aria-label="From the community">
      <div className="inspire-head">
        <h2>From the community</h2>
        <Link href="/community">See all</Link>
      </div>
      <div className="lp-feed-row">
        {items.map((item) => (
          <Link key={item.id} href={"/community/" + item.id} className="lp-feed-card">
            <video src={item.videoUrl ?? undefined} poster={item.posterUrl ?? undefined} muted playsInline preload="metadata" />
            <span>{item.title}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

/*
 * TESTIMONIALS SLOT (empty on purpose).
 * Add real, permission-given customer quotes here later, then render <LandingTestimonials /> on the landing page.
 * Do not add made-up reviews, names, ratings, or counts.
 */
export const TESTIMONIALS: { quote: string; name: string; business: string }[] = [];

export function LandingTestimonials() {
  if (TESTIMONIALS.length === 0) return null;
  return (
    <section className="lp-section" aria-label="Testimonials">
      {TESTIMONIALS.map((t) => (
        <blockquote key={t.quote}>
          <p>{t.quote}</p>
          <footer>{t.name}, {t.business}</footer>
        </blockquote>
      ))}
    </section>
  );
}
