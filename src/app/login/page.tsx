import Link from "next/link";
import { AuthForm } from "@/components/AuthForm";
import { Logo } from "@/components/AppHeader";

export default function LoginPage() {
  return (
    <>
      <header className="public-top">
        <div className="public-top-inner"><Logo /></div>
      </header>
      <main className="public-main narrow">
        <AuthForm mode="login" />
        <p className="t2" style={{ marginTop: 14 }}>New here? <Link href="/signup" style={{ color: "var(--accent)" }}>Start free</Link></p>
      </main>
    </>
  );
}
