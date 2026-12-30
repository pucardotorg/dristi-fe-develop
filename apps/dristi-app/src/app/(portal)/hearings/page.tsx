"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";

import { AdvocateHome } from "@/components/advocate/advocate-home";
import { useLocale } from "@/components/shell/locale";
import { homeConfigFor } from "@/lib/advocate/config";

/**
 * `/hearings`: the advocate's hearings, a day at a time. The same board Home shows today,
 * without Home's greeting: this page is a place to work, not a landing. It stands in for
 * the calendar until one is built (owner, 2026-12-07). Same demo params as Home:
 * `slots=2|3` splits the day into sittings, `filter=a` shows the scope switch.
 */
function HearingsPage() {
  const { locale } = useLocale();
  const searchParams = useSearchParams();
  return (
    <AdvocateHome
      locale={locale}
      config={homeConfigFor(searchParams.get("slots"))}
      filterVariant={searchParams.get("filter") === "a" ? "switch" : "menu"}
    />
  );
}

export default function Page() {
  return (
    <React.Suspense>
      <HearingsPage />
    </React.Suspense>
  );
}
