"use client";

import { useTranslations } from "next-intl";

import type { ProcessSay } from "@/components/process/process-footer";
import type { MessageKey } from "@/i18n/messages";
import {
  canSign,
  countBy,
  processChannelLabel,
  type ProcessActKind,
  type ProcessSeat,
} from "@/lib/process/process";
import type { CourtProcess, ProcessSendResult, ProcessTypeId } from "@/lib/process/types";

/** "2 summonses", "1 warrant": each type counts in its own plural. */
const TYPE_COUNT: Record<ProcessTypeId, MessageKey> = {
  notice: "process_countNotice",
  summons: "process_countSummons",
  custom: "process_countCustom",
  warrant: "process_countWarrant",
  proclamation: "process_countProclamation",
  attachment: "process_countAttachment",
};

export type ActQuestion = { title: string; line: string; go: string };

/**
 * The plain confirmation's words for an act: the question, one line saying what it
 * covers or where the rows go, and the verb (owner, 2026-10-07: "straight to the point").
 */
export function useActQuestion(): (
  kind: Exclude<ProcessActKind, "record">,
  rows: CourtProcess[],
  seat: ProcessSeat,
) => ActQuestion {
  const t = useTranslations();
  const byChannel = (rows: CourtProcess[], by: boolean) =>
    countBy(rows, (process) => process.channel)
      .map(([channel, count]) =>
        t(by ? "processAct_countBy" : "processAct_countChannel", {
          count,
          channel: t(processChannelLabel(channel)),
        }),
      )
      .join(", ");

  return (kind, rows, seat) => {
    const count = rows.length;
    switch (kind) {
      case "sign":
        return {
          title: t("processAct_signTitle", { count }),
          line: [
            /* Bulk signing is DSC, batch signing or mobile OTP only (signing-methods
               `SGM-15`); in Kerala only DSC is switched on (§5). */
            count > 1 ? t("processAct_dscNote") : "",
            seat.dispatches
              ? t(count === 1 ? "processAct_signLineOne" : "processAct_signLineMany")
              : t(count === 1 ? "processAct_signLineWaitsOne" : "processAct_signLineWaitsMany"),
          ]
            .filter(Boolean)
            .join(" "),
          go: t("processAct_signGo"),
        };
      case "post":
        return {
          title: t("processAct_postTitle", { count }),
          line: `${byChannel(rows, false)}.`,
          go: t("processAct_postGo"),
        };
      case "hand":
        return {
          title: t("processAct_handTitle", { count }),
          line: `${countBy(rows, (process) => process.type)
            .map(([type, n]) => t(TYPE_COUNT[type], { count: n }))
            .join(", ")}.`,
          go: t("processAct_handGo"),
        };
      case "publish":
        return {
          title: t("processAct_publishTitle", { count }),
          line: t(count === 1 ? "processAct_publishLineOne" : "processAct_publishLineMany"),
          go: t("processAct_publishGo"),
        };
      case "send":
        return {
          title: t("processAct_sendTitle", { count }),
          line: `${byChannel(rows, true)}.`,
          go: t("processAct_sendGo"),
        };
      case "resend":
        return {
          title: t("processAct_resendTitle", { count }),
          line: t(count === 1 ? "processAct_resendLineOne" : "processAct_resendLineMany"),
          go: t("processAct_resendGo"),
        };
      case "receive": {
        const fee = rows.filter((process) => process.feeDue).length;
        return {
          title: t("processAct_receiveTitle", { count }),
          line: [
            `${byChannel(rows, false)}.`,
            fee > 0 ? t("processAct_receiveFee", { count: fee }) : "",
          ]
            .filter(Boolean)
            .join(" "),
          go: t("processAct_receiveGo"),
        };
      }
    }
  };
}

/** What the footer says once an act has gone through. */
export function useActResult(): {
  done: (kind: ProcessActKind, rows: CourtProcess[], seat: ProcessSeat) => ProcessSay;
  send: (result: ProcessSendResult) => ProcessSay;
  recorded: (count: number, caseNumber: string) => ProcessSay;
} {
  const t = useTranslations();
  return {
    done: (kind, rows, seat) => {
      const count = rows.length;
      switch (kind) {
        case "sign":
          return {
            tone: "success",
            text: seat.dispatches
              ? t("processResult_signed", { count })
              : t("processResult_signedWaits", { count }),
          };
        case "post":
          return { tone: "success", text: t("processResult_posted", { count }) };
        case "hand":
          return { tone: "success", text: t("processResult_handedOver", { count }) };
        case "publish":
          return { tone: "success", text: t("processResult_published", { count }) };
        case "receive": {
          /* Judged on the rows as they were: what each envelope unblocked. */
          const fee = rows.filter((process) => process.feeDue).length;
          const ready = rows.filter((process) => !process.feeDue);
          const mine = ready.filter((process) =>
            canSign(seat, { ...process, status: "to-sign" }),
          ).length;
          const others = ready.length - mine;
          return {
            tone: "success",
            text: [
              t("processResult_received", { count }),
              mine > 0 ? t("processResult_toReady", { count: mine }) : "",
              others > 0 ? t("processResult_magistrateSigns", { count: others }) : "",
              fee > 0 ? t("processResult_waitFee", { count: fee }) : "",
            ]
              .filter(Boolean)
              .join(" "),
          };
        }
        default:
          return { tone: "success", text: t("processResult_sent", { count }) };
      }
    },
    send: ({ sent, failed }) => ({
      tone: sent.length > 0 ? "success" : "error",
      text:
        sent.length > 0
          ? t("processResult_sent", { count: sent.length })
          : t("processResult_noneSent"),
      also: failed.length > 0 ? t("processResult_failed", { count: failed.length }) : undefined,
    }),
    recorded: (count, caseNumber) => ({
      tone: "success",
      text:
        count === 1
          ? t("processResult_recordedOne", { caseNumber })
          : t("processResult_recorded", { count }),
    }),
  };
}
