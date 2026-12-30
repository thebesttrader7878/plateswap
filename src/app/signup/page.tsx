import Link from "next/link";
import { AuthForm } from "@/components/AuthForm";
import { Logo } from "@/components/AppHeader";

export default function SignupPage() {
  return (
    <>
      <header className="public-top">
        <div className="public-top-inner"><Logo /></div>
      </header>
      <main className="public-main narrow">
        <AuthForm mode="signup" />
        <p className="muted small" style={{ marginTop: 14 }}>Not available for businesses in Illinois or Texas.</p>
        <p className="t2" style={{ marginTop: 8 }}>Already have an account? <Link href="/login" style={{ color: "var(--accent)" }}>Sign in</Link></p>
      </main>
    </>
  );
}
