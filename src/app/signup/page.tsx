import Link from "next/link";
import { AuthForm } from "@/components/AuthForm";
import { BrandMark } from "@/components/AppHeader";

export default function SignupPage() {
  return (
    <main className="shell narrow">
      <div className="topbar"><BrandMark /></div>
      <AuthForm mode="signup" />
      <div className="card" style={{ marginTop: 14 }}>
        <div className="ticks" style={{ marginTop: 0 }}>
          <span>3 free reels every month</span>
          <span>No card needed</span>
          <span>Your projects stay private unless you share them</span>
        </div>
      </div>
      <p className="muted small">
        Reel making is not available for businesses in Illinois or Texas.
      </p>
      <p className="muted">Already have an account? <Link href="/login">Sign in</Link></p>
    </main>
  );
}
