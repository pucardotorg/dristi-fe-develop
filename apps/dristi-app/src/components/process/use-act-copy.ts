"use client";

import { useTranslations } from "next-intl";

import type { MessageKey } from "@/i18n/messages";
import {
  canSign,
  countBy,
  processChannelLabel,
  processTypeInline,
  type ProcessActKind,
  type ProcessSeat,
} from "@/lib/process/process";
import type { CourtProcess, ProcessSendResult, ProcessTypeId } from "@/lib/process/types";

/**
 * What an act did, for the dialog it was confirmed in to settle into. `partial` is some
 * through and some not: a neutral checklist mark, never the success tick.
 */
export type ProcessSay = {
  tone: "success" | "error" | "partial";
  text: string;
  also?: string;
};

/** "2 summonses", "1 warrant": each type counts in its own plural. */
const TYPE_COUNT: Record<ProcessTypeId, MessageKey> = {
  notice: "process_countNotice",
  summons: "process_countSummons",
  custom: "process_countCustom",
  warrant: "process_countWarrant",
  proclamation: "process_countProclamation",
  attachment: "process_countAttachment",
};

const ONE_TITLE: Record<Exclude<ProcessActKind, "record">, MessageKey> = {
  sign: "processAct_signTitleOne",
  post: "processAct_postTitleOne",
  hand: "processAct_handTitleOne",
  publish: "processAct_publishTitleOne",
  send: "processAct_sendTitleOne",
  resend: "processAct_resendTitleOne",
  receive: "processAct_receiveTitleOne",
};

const MANY_TITLE: Record<Exclude<ProcessActKind, "record">, MessageKey> = {
  sign: "processAct_signTitle",
  post: "processAct_postTitle",
  hand: "processAct_handTitle",
  publish: "processAct_publishTitle",
  send: "processAct_sendTitle",
  resend: "processAct_resendTitle",
  receive: "processAct_receiveTitle",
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
  const byChannel = (rows: CourtProcess[]) =>
    countBy(rows, (process) => process.channel)
      .map(([channel, count]) =>
        t("processAct_countBy", {
          count,
          channel: t(processChannelLabel(channel)),
        }),
      )
      .join(", ");

  /* One process is named, so the question says which paper it is about. */
  const titleOf = (kind: Exclude<ProcessActKind, "record">, rows: CourtProcess[]) => {
    const count = rows.length;
    if (count === 1) {
      const one = rows[0];
      const values = { type: t(processTypeInline(one.type)), caseNumber: one.caseNumber };
      return t(ONE_TITLE[kind], values);
    }
    return t(MANY_TITLE[kind], { count });
  };

  return (kind, rows, seat) => {
    const count = rows.length;
    switch (kind) {
      case "sign":
        return {
          title: titleOf(kind, rows),
          line: [
            /* Signing several at once is DSC only in Kerala: Aadhaar e-sign signs one
               file at a time (signing-methods `SGM-15`, §5). */
            count > 1 ? t("processAct_signDsc") : "",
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
          title: titleOf(kind, rows),
          line: `${byChannel(rows)}.`,
          go: t("processAct_postGo"),
        };
      case "hand":
        return {
          title: titleOf(kind, rows),
          line: `${countBy(rows, (process) => process.type)
            .map(([type, n]) => t(TYPE_COUNT[type], { count: n }))
            .join(", ")}.`,
          go: t("processAct_handGo"),
        };
      case "publish":
        return {
          title: titleOf(kind, rows),
          line: t(count === 1 ? "processAct_publishLineOne" : "processAct_publishLineMany"),
          go: t("processAct_publishGo"),
        };
      case "send":
        return {
          title: titleOf(kind, rows),
          line: `${byChannel(rows)}.`,
          go: t("processAct_sendGo"),
        };
      case "resend":
        return {
          title: titleOf(kind, rows),
          line: t(count === 1 ? "processAct_resendLineOne" : "processAct_resendLineMany"),
          go: t("processAct_resendGo"),
        };
      case "receive": {
        /* Where each envelope takes its process, not which post it came by: the fee
           decides whether it can be signed yet. */
        const fee = rows.filter((process) => process.feeDue).length;
        const ready = count - fee;
        return {
          title: titleOf(kind, rows),
          line:
            fee === 0
              ? t(count === 1 ? "processAct_receiveLineOne" : "processAct_receiveLineMany")
              : [
                  ready > 0 ? t("processAct_receiveReady", { count: ready }) : "",
                  t("processAct_receiveFee", { count: fee }),
                ]
                  .filter(Boolean)
                  .join(" "),
          go: t("processAct_receiveGo"),
        };
      }
    }
  };
}

/**
 * What an act did, for its dialog to settle into: a short title saying what happened,
 * and one line saying where the processes went.
 */
export function useActResult(): {
  done: (kind: ProcessActKind, rows: CourtProcess[], seat: ProcessSeat) => ProcessSay;
  send: (result: ProcessSendResult) => ProcessSay;
  recorded: (count: number, caseNumber: string) => ProcessSay;
} {
  const t = useTranslations();
  return {
    done: (kind, rows, seat) => {
      const count = rows.length;
      const one = count === 1;
      switch (kind) {
        case "sign":
          return {
            tone: "success",
            text: t("processResult_signedTitle", { count }),
            also: seat.dispatches
              ? t(one ? "processResult_inToSendOne" : "processResult_inToSendMany")
              : t(one ? "processAct_signLineWaitsOne" : "processAct_signLineWaitsMany"),
          };
        case "post":
        case "hand":
          return {
            tone: "success",
            text: t(
              kind === "post" ? "processResult_postedTitle" : "processResult_handedOverTitle",
              {
                count,
              },
            ),
            also: t(one ? "processResult_inReturnsOne" : "processResult_inReturnsMany"),
          };
        case "publish":
          return {
            tone: "success",
            text: t("processResult_publishedTitle", { count }),
            also: t("processResult_publishedBody"),
          };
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
            text: t("processResult_receivedTitle", { count }),
            also: [
              mine > 0 ? t("processResult_readyForYou", { count: mine }) : "",
              others > 0 ? t("processResult_toMagistrate", { count: others }) : "",
              fee > 0 ? t("processResult_waitFee", { count: fee }) : "",
            ]
              .filter(Boolean)
              .join(" "),
          };
        }
        default:
          return { tone: "success", text: t("processResult_sentTitle", { count }) };
      }
    },
    send: ({ sent, failed }) => {
      const failedLine =
        failed.length > 0 ? t("processResult_failedBody", { count: failed.length }) : undefined;
      if (sent.length === 0)
        return { tone: "error", text: t("processResult_noneSentTitle"), also: failedLine };
      if (failed.length > 0)
        return {
          tone: "partial",
          text: t("processResult_partialTitle", {
            sent: sent.length,
            total: sent.length + failed.length,
          }),
          also: failedLine,
        };
      return { tone: "success", text: t("processResult_sentTitle", { count: sent.length }) };
    },
    recorded: (count, caseNumber) =>
      count === 1
        ? {
            tone: "success",
            text: t("processResult_recordedOneTitle"),
            also: t("processResult_recordedOneBody", { caseNumber }),
          }
        : { tone: "success", text: t("processResult_recordedTitle", { count }) },
  };
}
