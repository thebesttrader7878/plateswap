import Link from "next/link";
import { AuthForm } from "@/components/AuthForm";
import { BrandMark } from "@/components/AppHeader";

export default function LoginPage() {
  return (
    <main className="shell narrow">
      <div className="topbar"><BrandMark /></div>
      <AuthForm mode="login" />
      <p className="muted">New here? <Link href="/signup">Start free</Link></p>
    </main>
  );
}
