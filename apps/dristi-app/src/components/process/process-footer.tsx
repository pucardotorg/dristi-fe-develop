"use client";

import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import type { MessageKey } from "@/i18n/messages";
import type { ProcessActKind } from "@/lib/process/process";

/** Each act's idle line, selection line and button: one pill, one act. */
const COPY: Record<
  ProcessActKind,
  { idle: MessageKey; selected: MessageKey; button: MessageKey; buttonIdle: MessageKey }
> = {
  receive: {
    idle: "processFooter_receiveIdle",
    selected: "processFooter_envelopesPicked",
    button: "processFooter_receive",
    buttonIdle: "processFooter_receiveIdleButton",
  },
  sign: {
    idle: "processFooter_signIdle",
    selected: "processFooter_processesSelected",
    button: "processFooter_sign",
    buttonIdle: "processFooter_signIdleButton",
  },
  post: {
    idle: "processFooter_postIdle",
    selected: "processFooter_processesSelected",
    button: "processFooter_post",
    buttonIdle: "processFooter_postIdleButton",
  },
  hand: {
    idle: "processFooter_handIdle",
    selected: "processFooter_processesSelected",
    button: "processFooter_hand",
    buttonIdle: "processFooter_handIdleButton",
  },
  publish: {
    idle: "processFooter_publishIdle",
    selected: "processFooter_processesSelected",
    button: "processFooter_publish",
    buttonIdle: "processFooter_publishIdleButton",
  },
  send: {
    idle: "processFooter_sendIdle",
    selected: "processFooter_processesSelected",
    button: "processFooter_send",
    buttonIdle: "processFooter_sendIdleButton",
  },
  resend: {
    idle: "processFooter_resendIdle",
    selected: "processFooter_processesSelected",
    button: "processFooter_resend",
    buttonIdle: "processFooter_resendIdleButton",
  },
  record: {
    idle: "processFooter_recordIdle",
    selected: "processFooter_returnsSelected",
    button: "processFooter_record",
    buttonIdle: "processFooter_recordIdleButton",
  },
};

/**
 * What is selected, and the one thing to do with it.
 *
 * Sticky, because the list it commits is longer than a screen; seated on the column's
 * floor (`mt-auto`) when the list is short. The line beside the buttons is live, so the
 * selection changing is heard; what an act did settles in its dialog, not here. Download
 * stands beside the act only where the act is paper that gets printed and carried.
 */
export function ProcessFooter({
  act,
  count,
  rowCount,
  download,
  onAct,
  onDownload,
}: {
  act: ProcessActKind;
  count: number;
  /** Rows ticked, when one row stands for several processes (a summons by RPAD and SMS). */
  rowCount: number;
  download: boolean;
  onAct: (button: HTMLButtonElement) => void;
  onDownload: () => void;
}) {
  const t = useTranslations();
  const copy = COPY[act];
  return (
    <div className="sticky bottom-0 z-30 -mx-6 -mb-6 mt-auto border-t border-hairline bg-card px-6 py-3 md:-mx-8 md:-mb-8 md:px-8 md:py-4">
      <div className="flex flex-wrap items-center justify-end gap-3">
        <p
          role="status"
          className="mr-auto min-w-0 text-body-compact text-muted-foreground tabular-nums"
        >
          {count === 0
            ? t(copy.idle)
            : rowCount !== count
              ? t("processFooter_rowsSelected", { rows: rowCount, count })
              : t(copy.selected, { count })}
        </p>
        {download ? (
          <Button
            type="button"
            variant="outline"
            disabled={count === 0}
            className="w-full sm:w-fit"
            onClick={onDownload}
          >
            {count > 0 ? t("processFooter_download", { count }) : t("processFooter_downloadIdle")}
          </Button>
        ) : null}
        <Button
          type="button"
          disabled={count === 0}
          className="w-full sm:w-fit"
          onClick={(event) => onAct(event.currentTarget)}
        >
          {count > 0 ? t(copy.button, { count }) : t(copy.buttonIdle)}
        </Button>
      </div>
    </div>
  );
}
