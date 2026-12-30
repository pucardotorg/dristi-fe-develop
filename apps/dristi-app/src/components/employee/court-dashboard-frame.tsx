"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { useCourt } from "@/components/court/court-provider";
import { useCourtRole } from "@/components/employee/use-court-role";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { COURT_DASHBOARD, seatHasRegistersTab } from "@/lib/employee/navigation";
import { REGISTERS_PAGE } from "@/lib/employee/registers";

export type CourtDashboardTab = "dashboard" | "registers";

type CourtDashboardFrameProps = {
  tab: CourtDashboardTab;
  /** The line under the heading — the court and the day, or what the registers hold. */
  description?: React.ReactNode;
  children: React.ReactNode;
};

/**
 * The Dashboard row's page: one heading over two tabs, Dashboard and Registers — the
 * Navigation PRD's one item **Dashboard and Registers** (`NAV-51`). It comes after launch:
 * the row carries a flag (`navigation.ts`).
 *
 * Each tab is its own route (`/employee`, `/employee/registers`), so a tab is a link and
 * survives a reload or a shared URL; the tablist is the DS `Tabs`, with manual activation
 * so arrowing along the tabs moves focus without navigating. A seat that does not hold
 * both Dashboard viewer and Register viewer gets the heading and its page, no tablist.
 */
export function CourtDashboardFrame({ tab, description, children }: CourtDashboardFrameProps) {
  const t = useTranslations();
  const seat = useCourtRole();
  const { court } = useCourt();
  const tabs = seatHasRegistersTab(seat, court);
  const title =
    tabs || tab === "dashboard"
      ? t("courtDashboardScreen_dashboard")
      : t("registersScreen_registers");

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-6 p-6 md:p-8">
      <header className="flex min-w-0 flex-col gap-1">
        <h1 className="text-title text-balance font-semibold">{title}</h1>
        {description ? (
          <p className="text-body-compact text-muted-foreground tabular-nums">{description}</p>
        ) : null}
      </header>

      {tabs ? (
        <Tabs value={tab} activationMode="manual" className="flex min-w-0 flex-col gap-8">
          {/* Line TabsList: the mark sits on the gutter's own rule (`after:-bottom-px`). */}
          <div className="overflow-x-auto border-b border-hairline [scrollbar-width:none]">
            <TabsList
              variant="line"
              aria-label={t("courtDashboardScreen_dashboard")}
              className="h-10 w-max min-w-full justify-start rounded-none"
            >
              <TabsTrigger value="dashboard" asChild className="h-10 flex-none text-body-compact">
                <Link href={COURT_DASHBOARD.href}>{t("courtDashboardScreen_dashboard")}</Link>
              </TabsTrigger>
              <TabsTrigger value="registers" asChild className="h-10 flex-none text-body-compact">
                <Link href={REGISTERS_PAGE.href}>{t("registersScreen_registers")}</Link>
              </TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value={tab} className="flex min-w-0 flex-col gap-8 outline-none">
            {children}
          </TabsContent>
        </Tabs>
      ) : (
        <div className="flex min-w-0 flex-col gap-8">{children}</div>
      )}
    </div>
  );
}
