"use client";

import * as React from "react";

import { CaseTypeInline } from "@/components/cases/case-type-inline";
import { currentPage, startJoinHandoff } from "@/lib/join/handoff";
import { useJoinResume } from "@/lib/join/use-join-resume";
import { useRouter } from "next/navigation";
import { ArrowRightIcon, FilePlus2Icon, ScaleIcon } from "lucide-react";

import { Identifier } from "@/components/chrome/identifier";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  AdvocateJoinCaseDialog,
  type AdvocateJoinResult,
} from "@/components/advocate/join-case-dialog";
import { useProfile } from "@/components/shell/profile";
import { useFlag } from "@/components/flags/flags-provider";
import { advShellHome } from "@/lib/advocate/content";
import { joinDemoCaseId } from "@/lib/cases/party-cases";
import { fill } from "@/lib/join/content";
import { pick, type Locale } from "@/lib/onboarding/content";
import { useTranslations } from "next-intl";

/**
 * The home of an advocate who has just registered (owner, 2026-10-14): nothing listed,
 * no hearings. It is the litigant shell's shape (`HomeScreen`) — a welcome, Your cases,
 * and the two ways in — because a day view with nothing in it is a page of empty
 * furniture, and the one thing a new account can do is join or file a case.
 *
 * A case joined here appears under Your cases at once, and opens.
 */
export function AdvocateShellHome({ locale }: { locale: Locale }) {
  const t = useTranslations();
  const router = useRouter();
  const { displayName, switchProfile } = useProfile();
  const name = displayName.replace(/^Adv\.\s*/, "");
  /* Back from the litigant side reopens the pop-up where it left off (row 164). */
  const { resume, endResume } = useJoinResume("manual");
  const [joinOpen, setJoinOpen] = React.useState(Boolean(resume));
  const [joined, setJoined] = React.useState<AdvocateJoinResult[]>([]);
  // Hidden from the release build (`lib/flags/flags.ts`): only the welcome and the File a
  // case card are left.
  const showCases = useFlag("FF_HOME_CASES");
  const showJoin = useFlag("FF_JOIN_CASE");

  return (
    <>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-4 py-8 md:px-6 md:py-10">
        <h1 className="text-title text-balance font-semibold sm:text-title-l">
          {fill(advShellHome.welcome, locale, { name })}
        </h1>

        {showCases ? (
          <section
            className="flex flex-col gap-5"
            aria-label={pick(advShellHome.casesHeading, locale)}
          >
            <h2 className="text-title-s font-semibold">
              {pick(advShellHome.casesHeading, locale)}
            </h2>
            {joined.length ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {joined.map((entry) => (
                  <Card key={entry.joinCase.cnr} size="sm" className="h-full max-w-sm">
                    <CardContent className="flex h-full flex-col gap-5">
                      <div className="flex flex-col items-start gap-3">
                        <Badge variant={entry.joined ? "success" : "warning"}>
                          {pick(
                            entry.joined ? advShellHome.statusJoined : advShellHome.statusUnpaid,
                            locale,
                          )}
                        </Badge>
                        <p className="text-body font-semibold text-pretty">
                          {entry.joinCase.title}
                        </p>
                      </div>
                      <div className="flex flex-col gap-2 text-caption text-muted-foreground">
                        <p>
                          <span className="font-medium text-foreground">
                            {pick(advShellHome.caseNumberLabel, locale)}
                          </span>
                          <br />
                          <CaseTypeInline record={entry.joinCase}>
                            <Identifier
                              value={entry.joinCase.caseNumber}
                              label={t("advocateShellHome_caseNumber")}
                            />
                          </CaseTypeInline>
                        </p>
                        <p>
                          <span className="font-medium text-foreground">
                            {pick(advShellHome.hearingLabel, locale)}
                          </span>
                          <br />
                          {entry.joinCase.hearingDate}
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        className="mt-auto w-full"
                        onClick={() => router.push(`/cases/${joinDemoCaseId(entry.joinCase)}`)}
                      >
                        {pick(advShellHome.viewCase, locale)}
                        <ArrowRightIcon data-icon="inline-end" aria-hidden />
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <p className="text-body-compact text-muted-foreground">
                {pick(advShellHome.casesEmpty, locale)}
              </p>
            )}
          </section>
        ) : null}

        <div className="flex flex-col gap-8">
          {/* It rules the cards off from Your cases; with that hidden there is nothing to rule off. */}
          {showCases ? <Separator /> : null}
          <div className="grid grid-cols-1 gap-4 pb-4 md:grid-cols-2">
            {showJoin ? (
              <Card size="sm">
                <CardContent className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-muted text-brand-muted-foreground">
                    <ScaleIcon className="size-5" aria-hidden />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <p className="text-body-compact font-semibold">
                      {pick(advShellHome.joinTitle, locale)}
                    </p>
                    <p className="text-caption text-muted-foreground">
                      {pick(advShellHome.joinBody, locale)}
                    </p>
                  </div>
                  <Button className="shrink-0" onClick={() => setJoinOpen(true)}>
                    {pick(advShellHome.joinAction, locale)}
                    <ArrowRightIcon data-icon="inline-end" aria-hidden />
                  </Button>
                </CardContent>
              </Card>
            ) : null}
            <Card size="sm">
              <CardContent className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                  <FilePlus2Icon className="size-5" aria-hidden />
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <p className="text-body-compact font-semibold">
                    {pick(advShellHome.fileTitle, locale)}
                  </p>
                  <p className="text-caption text-muted-foreground">
                    {pick(advShellHome.fileBody, locale)}
                  </p>
                </div>
                <Button
                  variant="outline"
                  className="shrink-0"
                  onClick={() => router.push("/filings")}
                >
                  {pick(advShellHome.fileAction, locale)}
                  <ArrowRightIcon data-icon="inline-end" aria-hidden />
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>

      {showJoin ? (
        <AdvocateJoinCaseDialog
          key={resume ? "resume" : "fresh"}
          open={joinOpen}
          onOpenChange={(open) => {
            setJoinOpen(open);
            if (!open) endResume();
          }}
          mode="manual"
          resume={resume}
          locale={locale}
          onJoined={(result) =>
            setJoined((current) => [
              result,
              ...current.filter((entry) => entry.joinCase.cnr !== result.joinCase.cnr),
            ])
          }
          onJoinAsLitigant={(kind, code) => {
            startJoinHandoff({ kind, mode: "manual", code, from: currentPage() });
            setJoinOpen(false);
            switchProfile();
            router.push(`/home?join=handoff&as=${kind}`);
          }}
        />
      ) : null}
    </>
  );
}
