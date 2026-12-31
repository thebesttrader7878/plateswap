"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Clapperboard, Plus, Users, User, CreditCard, Shield, LogOut, ChevronLeft } from "lucide-react";
import { BRAND } from "../../config/brand";

type Me = { email: string; admin: boolean; demoMode: boolean } | null;

function useMe() {
  const [me, setMe] = useState<Me>(null);
  useEffect(() => {
    fetch("/api/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => setMe(data))
      .catch(() => undefined);
  }, []);
  return me;
}

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link className="logo" href={href}>
      <img src="/icons/icon-192.png" alt="" />
      {BRAND.name}
    </Link>
  );
}

export function PublicHeader() {
  return (
    <header className="public-top">
      <div className="public-top-inner">
        <Logo />
        <nav className="public-nav">
          <Link className="btn ghost sm nav-pricing" href="/#pricing">Pricing</Link>
          <Link className="btn ghost sm nav-community" href="/community">Community</Link>
          <Link className="btn ghost sm" href="/login">Sign in</Link>
          <Link className="btn sm" href="/signup">Start free</Link>
        </nav>
      </div>
    </header>
  );
}

const TABS = [
  { href: "/make", label: "Create", icon: Plus, create: true },
  { href: "/reels", label: "My Reels", icon: Clapperboard },
  { href: "/community", label: "Community", icon: Users },
  { href: "/settings", label: "Profile", icon: User },
];

function isActive(pathname: string | null, href: string) {
  if (!pathname) return false;
  if (href === "/reels") return pathname === "/reels" || pathname.startsWith("/reels/");
  if (href === "/settings") return pathname.startsWith("/settings") || pathname.startsWith("/plan");
  return pathname === href || pathname.startsWith(href + "/");
}

export function AppShell({
  title,
  back,
  actions,
  demoMode,
  wide,
  largeTitle,
  children,
}: {
  title: string;
  back?: string;
  actions?: React.ReactNode;
  demoMode?: boolean;
  wide?: boolean;
  largeTitle?: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const me = useMe();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    if (!largeTitle) return;
    const onScroll = () => setScrolled(window.scrollY > 28);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [largeTitle]);

  function tap() {
    try {
      navigator.vibrate?.(10);
    } catch {
      // haptics are optional
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <Logo href="/make" />
        {TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <Link key={tab.href} href={tab.href} className={`side-link${isActive(pathname, tab.href) ? " active" : ""}`}>
              <Icon size={20} />
              {tab.label}
            </Link>
          );
        })}
        <div className="side-spacer" />
        <Link href="/plan" className={`side-link${pathname === "/plan" ? " active" : ""}`}>
          <CreditCard size={20} />
          Plan
        </Link>
        {me?.admin ? (
          <Link href="/admin" className={`side-link${pathname === "/admin" ? " active" : ""}`}>
            <Shield size={20} />
            Admin
          </Link>
        ) : null}
        <button className="side-link" onClick={logout}>
          <LogOut size={20} />
          Sign out
        </button>
      </aside>

      <div>
        <header className="app-top">
          <div className="app-top-inner">
            <div className={`app-title${largeTitle && !scrolled ? " quiet" : ""}`}>
              {back ? (
                <Link className="icon-btn back" href={back} aria-label="Back">
                  <ChevronLeft size={24} />
                </Link>
              ) : null}
              <span>{title}</span>
              {demoMode ? <span className="pill">Demo</span> : null}
            </div>
            <div className="app-actions">{actions}</div>
          </div>
        </header>
        <main className={`app-main${wide ? " wide" : ""}`}>
          {largeTitle ? <h1 className="large-title">{title}</h1> : null}
          {children}
        </main>
      </div>

      <nav className="tabbar" aria-label="Main">
        <div className="tabbar-inner">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = isActive(pathname, tab.href);
            return (
              <Link key={tab.href} href={tab.href} className={`tab-link${tab.create ? " create" : ""}${active ? " active" : ""}`} onClick={tap} aria-current={active ? "page" : undefined}>
                {tab.create ? (
                  <span className="tab-create"><Icon size={20} strokeWidth={2.5} /></span>
                ) : (
                  <Icon size={22} />
                )}
                {tab.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

/** Kept so existing imports keep working. Renders nothing visible on its own now. */
export function AppHeader({ demoMode }: { demoMode?: boolean }) {
  void demoMode;
  return null;
}
