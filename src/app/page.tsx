import Link from "next/link";
import { PublicHeader } from "@/components/AppHeader";
import { BRAND } from "../../config/brand";

export default function HomePage() {
  return (
    <main className="shell">
      <PublicHeader />

      <section className="hero">
        <div>
          <span className="badge">For restaurants and food shops</span>
          <h1>
            Turn your dish photos into <span className="grad">scroll-stopping reels</span>
          </h1>
          <p className="lead">
            Pick a reel style you like, add a photo of your dish and a photo of your place, and download a vertical video ready to post. No filming, no editing.
          </p>
          <div className="hero-cta">
            <Link className="btn" href="/signup">Start free</Link>
            <Link className="btn secondary" href="/community">See community templates</Link>
          </div>
          <div className="ticks">
            <span>3 free reels every month</span>
            <span>No card needed</span>
            <span>Ready in 9:16</span>
          </div>
        </div>
        <div className="hero-visual">
          <figure>
            <img className="phone" src="/examples/example-before-kitchen.jpg" alt="Sample dish photo before" />
            <figcaption>Before: your photo</figcaption>
          </figure>
          <span className="arrow" aria-hidden="true">→</span>
          <figure className="after">
            <img className="phone" src="/examples/example-after-reel.jpg" alt="Sample finished reel look" />
            <figcaption>After: your reel</figcaption>
          </figure>
        </div>
      </section>

      <section className="section" id="example">
        <div className="section-head">
          <span className="badge neutral">Sample from the app</span>
          <h2 style={{ marginTop: 12 }}>Before and after, step by step</h2>
          <p>These are the sample images that ship with PlateSwap. Your own reel uses your clip, your dish, and your place.</p>
        </div>
        <div className="ba-grid">
          <div className="ba-card">
            <img src="/examples/example-dish.jpg" alt="Sample dish photo" />
            <div className="label"><span>1. Your dish photo</span><span className="step-num">Input</span></div>
          </div>
          <div className="ba-card">
            <img src="/examples/example-background.jpg" alt="Sample background photo" />
            <div className="label"><span>2. Your place</span><span className="step-num">Input</span></div>
          </div>
          <div className="ba-card">
            <video src="/sample-reel.mp4" poster="/examples/example-after-reel.jpg" muted loop playsInline autoPlay />
            <div className="label"><span>3. Your finished reel</span><span className="step-num">Output</span></div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Three steps. That is it.</h2>
          <p>Built for phones, so you can make a reel between rushes.</p>
        </div>
        <div className="grid-3 steps">
          <div className="step-card"><div className="n">1</div><h3>Add a reel you like</h3><p>Upload a 4 to 30 second clip whose style you want, like a cheese pull or a pizza spin.</p></div>
          <div className="step-card"><div className="n">2</div><h3>Add your dish</h3><p>A clear photo of the whole dish works best.</p></div>
          <div className="step-card"><div className="n">3</div><h3>Add your place</h3><p>Upload your counter, table, or dining room, then download your MP4.</p></div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <span className="badge placeholder">Placeholder: real reviews coming soon</span>
          <h2 style={{ marginTop: 12 }}>What restaurant owners say</h2>
          <p>This spot is reserved for real customer reviews once they come in. Nothing here is a review yet.</p>
        </div>
        <div className="proof-grid">
          {[1, 2, 3].map((n) => (
            <div className="proof-card" key={n} aria-label="Review placeholder">
              <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                <div className="ph-avatar" />
                <div style={{ flex: 1 }}>
                  <div className="ph-line" style={{ width: "50%" }} />
                </div>
              </div>
              <div className="ph-line" />
              <div className="ph-line" style={{ width: "85%" }} />
              <div className="ph-line" style={{ width: "60%" }} />
              <span className="badge placeholder" style={{ alignSelf: "flex-start" }}>Placeholder</span>
            </div>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Share your style with other owners</h2>
          <p>Share a finished reel as a template. Other owners can like it, save it, and use it as the starting point for their own reel.</p>
        </div>
        <Link className="btn secondary auto" href="/community">Browse the community</Link>
      </section>

      <section className="cta-band">
        <h2>Make your first reel today</h2>
        <p className="muted">Start free with 3 reels a month. {BRAND.supportLine}</p>
        <Link className="btn" href="/signup">Start free</Link>
      </section>

      <footer className="footer">
        <span>{BRAND.name}</span>
        <span>Reel making is not available for businesses in Illinois or Texas.</span>
      </footer>
    </main>
  );
}
