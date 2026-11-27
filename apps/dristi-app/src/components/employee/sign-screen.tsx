"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

import { PILL_COUNT, PILL_ITEM, PILL_ROW } from "@/components/chrome/pill-plate";
import { SignBailBondsScreen } from "@/components/employee/sign-bail-bonds-screen";
import { SignEvidenceScreen } from "@/components/employee/sign-evidence-screen";
import { SignFormsScreen } from "@/components/employee/sign-forms-screen";
import { SignWitnessDepositionScreen } from "@/components/employee/sign-witness-deposition-screen";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { translateText } from "@/i18n/translate-text";
import {
  isSignKind,
  SIGN_KINDS,
  signKindHref,
  signQueueTotal,
  type SignKind,
} from "@/lib/employee/sign";

type SignScreenProps = {
  kind: SignKind;
};

/** Each kind's own queue screen. They keep their data, filters, dialogs and acts. */
const QUEUE_SCREENS: Record<SignKind, typeof SignFormsScreen> = {
  forms: SignFormsScreen,
  "bail-bonds": SignBailBondsScreen,
  deposition: SignWitnessDepositionScreen,
  evidence: SignEvidenceScreen,
};

/**
 * `/employee/sign` — the one Sign row's screen (court rail cleanup v1, owner 2026-11-23):
 * forms, bail bonds, witness depositions and evidence, a pill per kind, each pill opening
 * that kind's own queue below. The kind is in the URL (`?kind=`), so a pill survives a
 * reload and the rail's count, the heading's total and the pills add up the same way
 * (`sign.ts`). The open kind's pill follows its queue as items are signed.
 */
export function SignScreen({ kind }: SignScreenProps) {
  const t = useTranslations();
  const router = useRouter();
  const Queue = QUEUE_SCREENS[kind];

  function header(waiting: number) {
    const kinds = SIGN_KINDS.map((entry) =>
      entry.id === kind ? { ...entry, count: waiting } : entry,
    );
    const total = signQueueTotal(kinds);
    return (
      <header className="flex min-w-0 flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-title text-balance font-semibold">{t("signScreen_sign")}</h1>
          <p className="text-body text-muted-foreground tabular-nums">
            {total === 1
              ? t("signScreen_1Waiting")
              : t("signScreen_totalWaiting", { total: String(total) })}
          </p>
        </div>
        <ToggleGroup
          type="single"
          size="lg"
          variant="ghost"
          value={kind}
          onValueChange={(next) => {
            if (isSignKind(next)) router.replace(signKindHref(next), { scroll: false });
          }}
          aria-label={t("signScreen_kind")}
          className={PILL_ROW}
        >
          {kinds.map((entry) => (
            <ToggleGroupItem
              key={entry.id}
              value={entry.id}
              aria-label={`${translateText(t, entry.label)}, ${entry.count}`}
              className={PILL_ITEM}
            >
              <span>{translateText(t, entry.label)}</span>
              {entry.count ? (
                <span aria-hidden className={PILL_COUNT}>
                  {entry.count}
                </span>
              ) : null}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </header>
    );
  }

  /* Keyed by kind: another kind is another queue, so its filters and selection start
     fresh rather than carrying over. */
  return <Queue key={kind} header={header} />;
}
