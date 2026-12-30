"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BRAND } from "../../config/brand";

export function BrandMark({ href = "/" }: { href?: string }) {
  return (
    <Link className="brand" href={href}>
      <span className="brand-mark" aria-hidden="true">▶</span>
      {BRAND.name}
    </Link>
  );
}

export function PublicHeader() {
  return (
    <div className="topbar">
      <BrandMark />
      <nav>
        <Link className="navlink" href="/community">Community</Link>
        <Link className="navlink" href="/login">Sign in</Link>
        <Link className="btn small" href="/signup">Start free</Link>
      </nav>
    </div>
  );
}

export function AppHeader({ demoMode }: { demoMode?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    fetch("/api/me")
      .then((response) => (response.ok ? response.json() : null))
      .then((me) => setAdmin(Boolean(me?.admin)))
      .catch(() => undefined);
  }, []);
  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }
  const link = (href: string, label: string) => (
    <Link className={`navlink${pathname === href || (href !== "/make" && pathname?.startsWith(href)) ? " active" : ""}`} href={href}>
      {label}
    </Link>
  );
  return (
    <div className="topbar">
      <BrandMark href="/reels" />
      <nav>
        {demoMode ? <span className="badge neutral">demo mode</span> : null}
        {link("/reels", "Dashboard")}
        {link("/make", "New reel")}
        {link("/community", "Community")}
        {link("/plan", "Plan")}
        {link("/settings", "Settings")}
        {admin ? link("/admin", "Admin") : null}
        <button className="btn secondary small" onClick={logout}>
          Sign out
        </button>
      </nav>
    </div>
  );
}
