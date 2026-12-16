"use client";

import { Breadcrumbs } from "@/components/shell/chrome";
import { useOrigin } from "@/components/shell/origin";
import { areaOf } from "@/lib/nav/origin";

/**
 * People's breadcrumb when it was opened from another area with the door recorded
 * (`?from=`), such as Settings › Office & access: "Settings › People", the first crumb
 * leading back to the exact view left (owner, 9 Dec 2026). Opened from the rail, nothing
 * is recorded and the trail stays "People".
 */
export function PeopleBreadcrumbs() {
  const origin = useOrigin();
  if (!origin) return null;
  return <Breadcrumbs root={origin} crumbs={[{ label: areaOf("/people").label }]} />;
}
