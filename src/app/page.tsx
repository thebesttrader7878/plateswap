import Link from "next/link";
import { PublicHeader } from "@/components/AppHeader";
import { LandingRedirect } from "@/components/LandingRedirect";
import { HookCarousel } from "@/components/HookCarousel";
import { LandingPricing } from "@/components/LandingPricing";
import { LandingFeed } from "@/components/LandingFeed";

export default function HomePage() {
  return (
    <>
      <LandingRedirect />
      <PublicHeader />
      <main className="public-main">
        <section className="lp-hero">
          <div>
            <h1>Upload your dish. Get a reel.</h1>
            <p className="lead">
              Give MenuReel AI a reel style you like, a photo of your dish, and a photo of your restaurant. It sends back a vertical 9:16 video ready to post.
            </p>
            <div className="lp-cta">
              <Link className="btn lg" href="/signup">Start free</Link>
              <Link className="btn secondary lg" href="/community">Browse templates</Link>
            </div>
            <p className="lp-note">1 free reel. No card needed.</p>
          </div>
          <HookCarousel />
        </section>

        <section className="lp-section">
          <h2>How it works</h2>
          <ol className="how">
            <li>
              <div className="th">
                <video src="/examples/how-step1-reel.mp4" poster="/examples/how-step1-poster.jpg" muted loop playsInline autoPlay preload="metadata" aria-label="Example reel used as the style" />
                <span className="reel-badge" aria-hidden="true">Reel</span>
              </div>
              <div>
                <div className="n">Step 1</div>
                <h3>Upload a reel you like</h3>
                <p>A vertical clip, 4 to 30 seconds. Free and Starter reels can be up to 15 seconds. Your reel copies its camera moves and pacing.</p>
              </div>
            </li>
            <li>
              <div className="th"><img src="/examples/how-step2-dish.jpg" alt="Photo of a whole sausage pizza on a counter" /></div>
              <div>
                <div className="n">Step 2</div>
                <h3>Upload your dish</h3>
                <p>One clear photo of the whole dish. This is the food that goes in the reel.</p>
              </div>
            </li>
            <li>
              <div className="th"><img src="/examples/example-background.jpg" alt="Example photo of a restaurant table" /></div>
              <div>
                <div className="n">Step 3</div>
                <h3>Upload your place</h3>
                <p>One photo of your table, counter, or dining room. This becomes the background.</p>
              </div>
            </li>
          </ol>
        </section>

        <LandingFeed />

        <LandingPricing />

        <section className="lp-section">
          <h2>Borrow a style from the community</h2>
          <p className="t2" style={{ maxWidth: 520, marginBottom: 16 }}>
            Owners can share finished reels as templates. Save the ones you like, or tap Use this template to start your own reel from the same clip.
          </p>
          <Link className="btn secondary auto" href="/community">See community templates</Link>
        </section>

        <footer className="lp-foot">
          <span>MenuReel AI</span>
          <span>Not available for businesses in Illinois or Texas.</span>
        </footer>
      </main>
    </>
  );
}
