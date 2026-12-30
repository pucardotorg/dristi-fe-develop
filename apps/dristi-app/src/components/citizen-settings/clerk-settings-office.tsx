"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronRightIcon, SearchIcon, UnplugIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import {
  TABLE_BODY_GAP,
  TABLE_CELL,
  TABLE_HEAD,
  TABLE_HEAD_ROW,
  tableBodyClass,
  tableRowClass,
} from "@/components/chrome/table-plate";
import { StatusLine } from "@/components/feedback";
import { SettingsCard } from "@/components/settings/settings-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCaseDate } from "@/lib/cases/types";
import { useOfficeMemberships } from "@/lib/citizen-settings/use-office-memberships";
import { cn } from "@/lib/utils";

/* Search appears only once the list is long enough to need it. */
const SEARCH_FROM = 6;

/**
 * The advocates' offices a clerk works in: one row each, with the access that advocate gave
 * and a way into those cases (Abhiram and owner, 2026-12-01). A clerk can be in many
 * offices with different access (OFC-09, OFC-24), so it is a list, not one “Clerk to” row.
 * Only the advocate adds or removes people, on their People page (OFC-10): shown, not
 * changed. “View cases” opens Your cases filtered to that advocate.
 */
export function ClerkSettingsOffice() {
  const t = useTranslations();
  const { load, list, reload } = useOfficeMemberships();
  const [query, setQuery] = React.useState("");
  const wanted = query.trim().toLowerCase();
  const rows = wanted
    ? list.filter((office) => office.advocateName.toLowerCase().includes(wanted))
    : list;
  const searchable = list.length >= SEARCH_FROM;

  return (
    <SettingsCard
      sectionTitle
      headerAction={
        searchable ? (
          <InputGroup className="w-full sm:w-64">
            <InputGroupAddon>
              <SearchIcon aria-hidden />
            </InputGroupAddon>
            <InputGroupInput
              type="search"
              value={query}
              placeholder={t("clerkSettingsOffice_searchAdvocates")}
              aria-label={t("clerkSettingsOffice_searchAdvocates")}
              onChange={(event) => setQuery(event.target.value)}
            />
          </InputGroup>
        ) : undefined
      }
    >
      {load === "loading" ? (
        <div className="flex flex-col gap-3" aria-busy>
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : load === "not-connected" ? (
        <StatusLine tone="neutral" icon={UnplugIcon}>
          {t("clerkSettingsOffice_notConnectedYet")}
        </StatusLine>
      ) : load === "load-failed" ? (
        <StatusLine
          tone="error"
          action={
            <Button variant="outline" onClick={reload}>
              {t("clerkSettingsOffice_tryAgain")}
            </Button>
          }
        >
          {t("clerkSettingsOffice_didntLoad")}
        </StatusLine>
      ) : list.length === 0 ? (
        <p className="text-body-compact text-muted-foreground">
          {t("clerkSettingsOffice_notInAnyOffice")}
        </p>
      ) : rows.length === 0 ? (
        <p className="text-body-compact text-muted-foreground">
          {t("clerkSettingsOffice_noMatch", { query: query.trim() })}
        </p>
      ) : (
        <div className="relative w-full overflow-x-auto">
          <Table className="w-full border-separate border-spacing-0 text-body-compact">
            <TableHeader>
              <TableRow className={TABLE_HEAD_ROW}>
                <TableHead className={TABLE_HEAD}>{t("clerkSettingsOffice_advocate")}</TableHead>
                <TableHead className={cn(TABLE_HEAD, "w-40")}>
                  {t("clerkSettingsOffice_access")}
                </TableHead>
                <TableHead className={cn(TABLE_HEAD, "w-40")}>
                  {t("clerkSettingsOffice_since")}
                </TableHead>
                <TableHead className={cn(TABLE_HEAD, "w-px")}>
                  <span className="sr-only">{t("clerkSettingsOffice_cases")}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className={cn(tableBodyClass(), TABLE_BODY_GAP)}>
              {rows.map((office) => (
                <TableRow key={office.advocateName} className={tableRowClass()}>
                  <TableCell className={cn(TABLE_CELL, "font-medium")}>
                    {office.advocateName}
                  </TableCell>
                  <TableCell className={TABLE_CELL}>
                    {office.access === "all" ? (
                      <Badge variant="info">{t("clerkSettingsOffice_allCases")}</Badge>
                    ) : (
                      <span className="tabular-nums">
                        {t("clerkSettingsOffice_countCases", { count: office.caseCount ?? 0 })}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className={cn(TABLE_CELL, "whitespace-nowrap")}>
                    {formatCaseDate(office.since)}
                  </TableCell>
                  <TableCell className={TABLE_CELL}>
                    <Button asChild variant="link" className="h-auto p-0">
                      <Link
                        href={`/cases?adv=${encodeURIComponent(office.advocateName)}`}
                        aria-label={t("clerkSettingsOffice_viewCasesOf", {
                          name: office.advocateName,
                        })}
                      >
                        {t("clerkSettingsOffice_viewCases")}
                        <ChevronRightIcon aria-hidden data-icon="inline-end" />
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </SettingsCard>
  );
}
