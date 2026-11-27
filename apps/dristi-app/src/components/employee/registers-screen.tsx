"use client";

import Link from "next/link";

import { useCourtText } from "@/components/court/court-provider";
import { CourtDashboardFrame } from "@/components/employee/court-dashboard-frame";
import { useCourtDocket } from "@/components/employee/docket-table";
import { useCourtSession } from "@/components/employee/use-court-role";
import { PANEL_CLASS } from "@/components/shell/panel";
import { Badge } from "@/components/ui/badge";
import { formatCount, registerIndexCount } from "@/lib/employee/register-rows";
import {
  REGISTER_GROUPS,
  REGISTERS,
  registerHref,
  UNDATED_HEARINGS,
} from "@/lib/employee/registers";
import { SCHEDULING_QUEUE_COUNT } from "@/lib/employee/schedule";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { translateText } from "@/i18n/translate-text";

/**
 * `/employee/registers` — the eighteen registers of the owner's note (section B), in
 * its seven groups. Each card opens its register. Registers 1–10 are kept from the
 * generated court and show their entry count; 11–18 show the note's columns and say
 * their source is still to be confirmed, rather than a count of nothing.
 */
/** A register's card: a lifted panel that is one link. */
const CARD_CLASS = cn(
  "flex min-w-0 flex-1 flex-col gap-2 rounded-xl border bg-card p-6 text-left transition-colors outline-none hover:bg-accent focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
  PANEL_CLASS,
);

export function RegistersScreen() {
  const t = useTranslations();
  const docket = useCourtDocket();
  const courtText = useCourtText();
  const { court } = useCourtSession();
  const kept = REGISTERS.filter((r) => !r.sourceToConfirm).length;
  const toConfirm = REGISTERS.length - kept;

  return (
    <CourtDashboardFrame
      tab="registers"
      description={t("registersScreen_courtTextKeptRegistersWithEntries", {
        courtText: courtText(court),
        kept: String(kept),
        toConfirm: String(toConfirm),
      })}
    >
      <div className="flex min-w-0 flex-col gap-12">
        {REGISTER_GROUPS.map((group) => {
          const registers = REGISTERS.filter((r) => r.group === group);
          const headingId = `registers-${group.toLowerCase().replace(/[^a-z]+/g, "-")}`;
          return (
            <section
              key={group}
              aria-labelledby={headingId}
              className="flex min-w-0 flex-col gap-4"
            >
              <h2 id={headingId} className="text-title-s font-semibold">
                {group}
              </h2>
              <ul className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {/* Undated hearings leads the first group: the old Schedule hearing queue,
                  moved here off the rail (court rail cleanup, owner 2026-11-23). */}
                {group === REGISTER_GROUPS[0] ? (
                  <li className="flex min-w-0">
                    <Link href={UNDATED_HEARINGS.href} className={CARD_CLASS}>
                      <span className="flex min-h-6 flex-wrap items-center justify-between gap-x-3 gap-y-1">
                        <span className="text-caption text-muted-foreground tabular-nums">
                          {SCHEDULING_QUEUE_COUNT === 1
                            ? t("registersScreen_1Case")
                            : t("registersScreen_countCases", {
                                count: formatCount(SCHEDULING_QUEUE_COUNT),
                              })}
                        </span>
                        <Badge variant="outline">{t("registersScreen_new")}</Badge>
                      </span>
                      <span className="text-body font-semibold">
                        {t("registersScreen_undatedHearings")}
                      </span>
                      <span className="text-body-compact text-muted-foreground">
                        {t("registersScreen_casesWithNoNextHearingDate")}
                      </span>
                    </Link>
                  </li>
                ) : null}
                {registers.map((register) => {
                  const count = registerIndexCount(docket, register);
                  return (
                    <li key={register.id} className="flex min-w-0">
                      <Link href={registerHref(register.id)} className={CARD_CLASS}>
                        <span className="flex min-h-6 flex-wrap items-center justify-between gap-x-3 gap-y-1">
                          <span className="text-caption text-muted-foreground tabular-nums">
                            {t("registersScreen_registerNo", { no: String(register.no) })}
                          </span>
                          {count ? (
                            <span className="text-caption text-muted-foreground tabular-nums">
                              {formatCount(count.count)}{" "}
                              {count.count === 1 ? count.unit[0] : count.unit[1]}
                            </span>
                          ) : (
                            <Badge variant="outline">{t("registersScreen_sourceToConfirm")}</Badge>
                          )}
                        </span>
                        <span className="text-body font-semibold">{register.name}</span>
                        <span className="text-body-compact text-muted-foreground">
                          {translateText(t, register.description)}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </CourtDashboardFrame>
  );
}
