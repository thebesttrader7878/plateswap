"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Logged-in users go straight to Create instead of the marketing page. */
export function LandingRedirect() {
  const router = useRouter();
  useEffect(() => {
    fetch("/api/session")
      .then(async (response) => {
        const data = response.ok ? ((await response.json()) as { signedIn?: boolean }) : null;
        if (data?.signedIn) router.replace("/make");
      })
      .catch(() => undefined);
  }, [router]);
  return null;
}
