import Link from "next/link";
import { PublicHeader } from "@/components/AppHeader";
import { LandingRedirect } from "@/components/LandingRedirect";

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
              Give PlateSwap a reel style you like, a photo of your dish, and a photo of your restaurant. It sends back a vertical 9:16 video ready to post.
            </p>
            <div className="lp-cta">
              <Link className="btn lg" href="/signup">Start free</Link>
              <Link className="btn secondary lg" href="/community">Browse templates</Link>
            </div>
            <p className="lp-note">3 free reels a month. No card needed.</p>
          </div>
          <div className="ba">
            <figure>
              <img src="/examples/example-dish.jpg" alt="Example dish photo" />
              <figcaption>Your dish photo</figcaption>
            </figure>
            <figure>
              <video src="/sample-reel.mp4" poster="/examples/example-after-reel.jpg" muted loop playsInline autoPlay />
              <figcaption>The reel</figcaption>
            </figure>
          </div>
        </section>

        <section className="lp-section">
          <h2>How it works</h2>
          <ol className="how">
            <li>
              <div className="th"><video src="/sample-reel.mp4" poster="/examples/example-after-reel.jpg" muted loop playsInline autoPlay /></div>
              <div>
                <div className="n">Step 1</div>
                <h3>Upload a reel you like</h3>
                <p>A 4 to 30 second vertical clip. Its camera moves and pacing become your reel&apos;s style.</p>
              </div>
            </li>
            <li>
              <div className="th"><img src="/examples/example-dish.jpg" alt="Example dish photo" /></div>
              <div>
                <div className="n">Step 2</div>
                <h3>Upload your dish</h3>
                <p>One clear photo of the whole dish. This is the food that goes into the reel.</p>
              </div>
            </li>
            <li>
              <div className="th"><img src="/examples/example-background.jpg" alt="Example background photo" /></div>
              <div>
                <div className="n">Step 3</div>
                <h3>Upload your place</h3>
                <p>One photo of your table, counter, or dining room. This becomes the background.</p>
              </div>
            </li>
          </ol>
        </section>

        <section className="lp-section">
          <h2>Borrow a style from the community</h2>
          <p className="t2" style={{ maxWidth: 520, marginBottom: 16 }}>
            Owners can share finished reels as templates. Save the ones you like, or tap Use this template to start your own reel from the same clip.
          </p>
          <Link className="btn secondary auto" href="/community">See community templates</Link>
        </section>

        <footer className="lp-foot">
          <span>PlateSwap</span>
          <span>Not available for businesses in Illinois or Texas.</span>
        </footer>
      </main>
    </>
  );
}
