/**
 * Process management, as rules: which tab and pill a process sits under, who may act on
 * it, how rows group, what expires, and what each act does to a record.
 *
 * **Tabs by the act, pills by the kind of work** (iteration 6, owner 26 Nov). To sign has
 * Envelope due, Fee due and Ready to sign; To send has one pill per way paper leaves the
 * court (Post, Hand over, Publish, Send electronically), then Errored and Expired; Record
 * returns holds what the court records; All is every process, newest activity first.
 * Each pill has one act, so the footer carries one button.
 *
 * **Signing never sends** (A3). A signed process waits under To send until someone posts,
 * hands over, publishes or sends it. **Recall is not in V1** (A1).
 *
 * **Who acts comes from the seat's roles** (`lib/employee/seat-roles.ts`, court-roles §3):
 * the envelope receiver marks envelopes received, the process signer signs, the
 * dispatcher sends and the reporter records returns. Which process types a signer covers
 * (`RLE-09`) is not in that table: the Magistrate signs warrants only, and every other
 * signer the rest (court-roles §3; Anshumanth, 1 Dec).
 *
 * The act functions at the end are pure and run by the sandbox; the backend runs its own.
 */

import type { MessageKey } from "@/i18n/messages";
import type { CourtId } from "@/lib/court/profiles";
import type { CourtRole } from "@/lib/employee/content";
import { parseIsoDay, shiftDay } from "@/lib/employee/hearings";
import { seatHolds } from "@/lib/employee/seat-roles";

import type {
  CourtProcess,
  NoticeKind,
  ProcessChannelId,
  ProcessReturn,
  ProcessReturnReasons,
  ProcessStatus,
  ProcessTypeId,
} from "./types";

/* ───────────────────────────── types and channels ───────────────────────────── */

type ProcessTypeEntry = {
  id: ProcessTypeId;
  label: MessageKey;
  /** How it is written mid-sentence: "View summons". */
  inline: MessageKey;
  /** Executed by the police rather than delivered: the word its outcome is written in. */
  executed: boolean;
  /** Signed by the Magistrate (`RLE-09`); every other type by the bench. */
  magistrateSigns: boolean;
};

export const PROCESS_TYPES: readonly ProcessTypeEntry[] = [
  {
    id: "notice",
    label: "process_typeNotice",
    inline: "process_typeInlineNotice",
    executed: false,
    magistrateSigns: false,
  },
  {
    id: "summons",
    label: "process_typeSummons",
    inline: "process_typeInlineSummons",
    executed: false,
    magistrateSigns: false,
  },
  {
    id: "warrant",
    label: "process_typeWarrant",
    inline: "process_typeInlineWarrant",
    executed: true,
    magistrateSigns: true,
  },
  {
    id: "proclamation",
    label: "process_typeProclamation",
    inline: "process_typeInlineProclamation",
    executed: true,
    magistrateSigns: false,
  },
  {
    id: "attachment",
    label: "process_typeAttachment",
    inline: "process_typeInlineAttachment",
    executed: true,
    magistrateSigns: false,
  },
  {
    id: "custom",
    label: "process_typeCustom",
    inline: "process_typeInlineCustom",
    executed: false,
    magistrateSigns: false,
  },
];

function typeEntry(id: ProcessTypeId): ProcessTypeEntry {
  const entry = PROCESS_TYPES.find((type) => type.id === id);
  if (!entry) throw new Error(`Unknown process type: ${id}`);
  return entry;
}

export function processTypeLabel(id: ProcessTypeId): MessageKey {
  return typeEntry(id).label;
}

export function processTypeInline(id: ProcessTypeId): MessageKey {
  return typeEntry(id).inline;
}

const NOTICE_KIND_LABEL: Record<NoticeKind, MessageKey> = {
  "section-223": "process_noticeKindSection223",
  dca: "process_noticeKindDca",
};

/** A notice's kind, shown beside its type ("Notice · Section 223"), or null. */
export function noticeKindLabel(process: Pick<CourtProcess, "noticeKind">): MessageKey | null {
  return process.noticeKind ? NOTICE_KIND_LABEL[process.noticeKind] : null;
}

/** The viewer's title: a notice by its kind ("DCA notice"), every other type by its name. */
export function processTitle(process: Pick<CourtProcess, "type" | "noticeKind">): MessageKey {
  if (process.noticeKind === "dca") return "process_titleDcaNotice";
  if (process.noticeKind === "section-223") return "process_titleSection223Notice";
  return processTypeLabel(process.type);
}

/** Whether the process is executed (warrant, proclamation, attachment) rather than delivered. */
export function isExecuted(process: Pick<CourtProcess, "type">): boolean {
  return typeEntry(process.type).executed;
}

/** How a channel's paper leaves: as a cover to post, by hand, or by the system. */
export type ChannelDispatch = "post" | "hand" | "electronic";

type ChannelEntry = {
  id: ProcessChannelId;
  label: MessageKey;
  dispatch: ChannelDispatch;
};

/** In the order a merged row lists its channels: paper first. */
export const PROCESS_CHANNELS: readonly ChannelEntry[] = [
  { id: "rpad", label: "process_channelRpad", dispatch: "post" },
  { id: "police-rpad", label: "process_channelPoliceRpad", dispatch: "post" },
  { id: "by-hand", label: "process_channelByHand", dispatch: "hand" },
  { id: "sms", label: "process_channelSms", dispatch: "electronic" },
  { id: "police-icops", label: "process_channelPoliceIcops", dispatch: "electronic" },
];

function channelEntry(id: ProcessChannelId): ChannelEntry {
  const entry = PROCESS_CHANNELS.find((channel) => channel.id === id);
  if (!entry) throw new Error(`Unknown process channel: ${id}`);
  return entry;
}

export function processChannelLabel(id: ProcessChannelId): MessageKey {
  return channelEntry(id).label;
}

export function channelDispatch(id: ProcessChannelId): ChannelDispatch {
  return channelEntry(id).dispatch;
}

/**
 * Which channels each type may take (process.md §6.3), cut to the channels this court
 * offers (§13.1, Kerala). By hand is for warrant, proclamation and custom process only;
 * a notice takes no police channel; a proclamation goes By hand only.
 */
const ALLOWED_CHANNELS: Record<ProcessTypeId, readonly ProcessChannelId[]> = {
  notice: ["sms", "rpad"],
  summons: ["sms", "rpad", "police-rpad", "police-icops"],
  warrant: ["police-rpad", "police-icops", "by-hand"],
  proclamation: ["by-hand"],
  attachment: ["police-rpad", "police-icops"],
  custom: ["sms", "rpad", "police-rpad", "police-icops", "by-hand"],
};

export function channelAllowed(type: ProcessTypeId, channel: ProcessChannelId): boolean {
  return ALLOWED_CHANNELS[type].includes(channel);
}

/** RPAD and Police (RPAD) need an envelope from the party before signing (`STP-02`). */
export function needsEnvelope(process: Pick<CourtProcess, "channel">): boolean {
  return channelDispatch(process.channel) === "post";
}

/** Paper the court records the return of; the system channels report their own. */
export function recordedByCourt(process: Pick<CourtProcess, "channel">): boolean {
  return channelDispatch(process.channel) !== "electronic";
}

/**
 * Why a process came back negative (`DSP-09`): the warrant list for a warrant, the other
 * list for every other type (process.md §13.2). The lists are master data, read through
 * the repository.
 */
export function reasonsFor(
  process: Pick<CourtProcess, "type">,
  lists: ProcessReturnReasons,
): readonly string[] {
  return process.type === "warrant" ? lists.warrant : lists.other;
}

/** The outcome word: Delivered / Not delivered, or Executed / Not executed. */
export function outcomeLabel(process: Pick<CourtProcess, "type">, delivered: boolean): MessageKey {
  if (isExecuted(process)) {
    return delivered ? "process_outcomeExecuted" : "process_outcomeNotExecuted";
  }
  return delivered ? "process_outcomeDelivered" : "process_outcomeNotDelivered";
}

/* ───────────────────────────── the seat ───────────────────────────── */

export type ProcessTabId = "to-sign" | "to-send" | "returns" | "all";

export const PROCESS_TAB_LABEL: Record<ProcessTabId, MessageKey> = {
  "to-sign": "process_tabToSign",
  "to-send": "process_tabToSend",
  returns: "process_tabRecordReturns",
  all: "process_tabAll",
};

/** What the person at this seat may do here. */
export type ProcessSeat = {
  receivesEnvelopes: boolean;
  /** Signs process, of the types below. */
  signs: boolean;
  /** Signs warrants, proclamations and attachments rather than everything else. */
  signsMagistrateTypes: boolean;
  dispatches: boolean;
  records: boolean;
  /** The channels the seat's process roles cover; null for every channel (`RLE-09`). */
  channels: readonly ProcessChannelId[] | null;
  /** The tabs shown, in order. */
  tabs: ProcessTabId[];
};

/**
 * Seats whose process roles are scoped to some channels (court-roles §3, `RLE-09`): the
 * Post officer dispatches and reports e-Post only, which is post-launch (§13.1), so it
 * covers no channel here.
 */
const SEAT_CHANNELS: Partial<Record<CourtRole, readonly ProcessChannelId[]>> = {
  "post-officer": [],
};

export function processSeatFor(seat: CourtRole, court: CourtId): ProcessSeat {
  const channels = SEAT_CHANNELS[seat] ?? null;
  /* A seat whose roles cover no channel this court offers holds nothing here. */
  const covered = channels === null || channels.length > 0;
  const receivesEnvelopes = covered && seatHolds(seat, court, "envelope-receiver");
  const signs = covered && seatHolds(seat, court, "process-signer");
  const dispatches = covered && seatHolds(seat, court, "process-dispatcher");
  const records = covered && seatHolds(seat, court, "process-reporter");
  const tabs: ProcessTabId[] = [];
  if (signs || receivesEnvelopes) tabs.push("to-sign");
  if (dispatches) tabs.push("to-send");
  if (records) tabs.push("returns");
  tabs.push("all");
  return {
    receivesEnvelopes,
    signs,
    signsMagistrateTypes: seat === "magistrate",
    dispatches,
    records,
    channels,
    tabs,
  };
}

/** Whether the seat holds any process role here. */
export function seatActs(seat: ProcessSeat): boolean {
  return seat.receivesEnvelopes || seat.signs || seat.dispatches || seat.records;
}

/**
 * The processes a seat sees at all. A seat that only signs sees the types it signs; any
 * seat that receives, sends or records sees every process.
 */
export function inScope(seat: ProcessSeat, process: CourtProcess): boolean {
  if (seat.channels && !seat.channels.includes(process.channel)) return false;
  if (seat.receivesEnvelopes || seat.dispatches || seat.records) return true;
  return seat.signs && signsType(seat, process.type);
}

function signsType(seat: ProcessSeat, type: ProcessTypeId): boolean {
  return seat.signs && typeEntry(type).magistrateSigns === seat.signsMagistrateTypes;
}

export function canSign(seat: ProcessSeat, process: CourtProcess): boolean {
  return process.status === "to-sign" && signsType(seat, process.type);
}

/* ───────────────────────────── tabs and pills ───────────────────────────── */

/** How a signed process leaves the court — its To send pill. */
export type DispatchGroup = "post" | "hand" | "publish" | "send";

export function dispatchGroupOf(process: Pick<CourtProcess, "channel" | "type">): DispatchGroup {
  const dispatch = channelDispatch(process.channel);
  if (dispatch === "hand") return process.type === "proclamation" ? "publish" : "hand";
  if (dispatch === "electronic") return "send";
  return "post";
}

export type ProcessPillId = "envelope" | "fee" | "ready" | DispatchGroup | "errored" | "expired";

export const PROCESS_PILL_LABEL: Record<ProcessPillId, MessageKey> = {
  envelope: "process_pillEnvelopeDue",
  fee: "process_pillFeeDue",
  ready: "process_pillReadyToSign",
  post: "process_pillPost",
  hand: "process_pillHandOver",
  publish: "process_pillPublish",
  send: "process_pillSendElectronically",
  errored: "process_pillErrored",
  expired: "process_pillExpired",
};

/** Each tab's pills, in the order the work happens. Record returns and All have none. */
export const PROCESS_PILLS: Partial<Record<ProcessTabId, readonly ProcessPillId[]>> = {
  "to-sign": ["envelope", "fee", "ready"],
  "to-send": ["post", "hand", "publish", "send", "errored", "expired"],
};

/** Not yet out of the court. Only these expire. */
export function isUnsent(process: CourtProcess): boolean {
  return (
    process.status === "waiting" ||
    process.status === "to-sign" ||
    process.status === "signed" ||
    process.status === "errored"
  );
}

export function inTab(seat: ProcessSeat, tab: ProcessTabId, process: CourtProcess): boolean {
  if (!inScope(seat, process)) return false;
  switch (tab) {
    case "to-sign":
      if (process.status === "to-sign") return signsType(seat, process.type);
      /* Every process still waiting on a step, envelope or fee, in either order (§10.1).
         The court acts only on the envelope; an unpaid fee shows so the clerk can tell
         the party. */
      return process.status === "waiting" && seat.receivesEnvelopes;
    case "to-send":
      /* Only what was signed reaches To send; Expired here is view-only, and only for a
         process that was signed before it expired. */
      return (
        seat.dispatches &&
        (process.status === "signed" ||
          process.status === "errored" ||
          (process.status === "expired" && Boolean(process.signedOn)))
      );
    case "returns":
      return seat.records && process.status === "sent" && recordedByCourt(process);
    case "all":
      return true;
  }
}

/** The pill a row sits under in its tab, or null where the tab has no pills. */
export function pillOf(tab: ProcessTabId, process: CourtProcess): ProcessPillId | null {
  /* A process owing both sits under Envelope due: the envelope is the court's act, and
     the fee shows on the row (owner, 1 Dec: the two apart). */
  if (tab === "to-sign") {
    if (process.status !== "waiting") return "ready";
    return process.envelopeDue ? "envelope" : "fee";
  }
  if (tab === "to-send") {
    if (process.status === "expired") return "expired";
    if (process.status === "errored") return "errored";
    return dispatchGroupOf(process);
  }
  return null;
}

/** Whether a row can be ticked here: whether this tab's act can take it. */
export function isSelectable(seat: ProcessSeat, tab: ProcessTabId, process: CourtProcess): boolean {
  switch (tab) {
    case "to-sign":
      /* Only rows with an envelope due can be picked: an unpaid fee needs nothing from
         the court. */
      if (process.status === "waiting") {
        return seat.receivesEnvelopes && Boolean(process.envelopeDue);
      }
      return canSign(seat, process);
    case "to-send":
      return seat.dispatches && process.status !== "expired";
    case "returns":
      return seat.records && recordedByCourt(process);
    case "all":
      return false;
  }
}

export function tabRows(
  rows: readonly CourtProcess[],
  seat: ProcessSeat,
  tab: ProcessTabId,
): CourtProcess[] {
  return rows.filter((process) => inTab(seat, tab, process));
}

export function pillRows(
  rows: readonly CourtProcess[],
  seat: ProcessSeat,
  tab: ProcessTabId,
  pill: ProcessPillId,
): CourtProcess[] {
  return tabRows(rows, seat, tab).filter((process) => pillOf(tab, process) === pill);
}

/** A tab's count is work: what its acts can take. All carries none. */
export function tabCount(
  rows: readonly CourtProcess[],
  seat: ProcessSeat,
  tab: ProcessTabId,
): number | null {
  if (tab === "all") return null;
  /* Not Expired, and not Fee due: an unpaid fee asks nothing of the court. */
  return tabRows(rows, seat, tab).filter(
    (process) =>
      process.status !== "expired" && !(process.status === "waiting" && !process.envelopeDue),
  ).length;
}

/** The pills worth drawing: those holding something, and the one standing chosen. */
export function visiblePills(
  rows: readonly CourtProcess[],
  seat: ProcessSeat,
  tab: ProcessTabId,
  chosen: ProcessPillId | null,
): ProcessPillId[] {
  const pills = PROCESS_PILLS[tab] ?? [];
  return pills.filter(
    (pill) =>
      pill === chosen ||
      /* Ready to sign stays for a signer: it is where signing lands. */
      (pill === "ready" && seat.signs) ||
      pillRows(rows, seat, tab, pill).length > 0,
  );
}

/**
 * The pill a tab opens on. To sign opens on Envelope due while any envelope is due,
 * since receiving comes before signing; Fee due asks nothing of the court. To send opens on the pill holding the process
 * whose hearing is nearest — the act that cannot wait — paper first on a tie.
 */
export function defaultPill(
  rows: readonly CourtProcess[],
  seat: ProcessSeat,
  tab: ProcessTabId,
): ProcessPillId | null {
  if (tab === "to-sign") {
    if (!seat.receivesEnvelopes) return "ready";
    return pillRows(rows, seat, tab, "envelope").length > 0 ? "envelope" : "ready";
  }
  if (tab === "to-send") {
    const order = PROCESS_PILLS["to-send"] ?? [];
    const live = tabRows(rows, seat, tab)
      .filter((process) => process.status !== "expired")
      .sort(
        (a, b) =>
          a.hearingDate.localeCompare(b.hearingDate) ||
          order.indexOf(pillOf(tab, a) ?? "post") - order.indexOf(pillOf(tab, b) ?? "post"),
      );
    return live.length > 0 ? pillOf(tab, live[0]) : "post";
  }
  return null;
}

/* ───────────────────────────── acts ───────────────────────────── */

/** What the footer or the viewer can do. Each pill has exactly one. */
export type ProcessActKind =
  "receive" | "sign" | "post" | "hand" | "publish" | "send" | "resend" | "record";

/** The one act a tab and pill offer, or null where they offer none (Fee due, Expired, All). */
export function actFor(tab: ProcessTabId, pill: ProcessPillId | null): ProcessActKind | null {
  if (tab === "returns") return "record";
  if (tab === "to-sign") {
    if (pill === "fee") return null;
    return pill === "envelope" ? "receive" : "sign";
  }
  if (tab === "to-send") {
    if (pill === "errored") return "resend";
    if (pill === "post" || pill === "hand" || pill === "publish" || pill === "send") return pill;
  }
  return null;
}

/** The act this seat can take on one process from the viewer, or null. */
export function actOn(seat: ProcessSeat, process: CourtProcess): ProcessActKind | null {
  if (canSign(seat, process)) return "sign";
  if (seat.dispatches && process.status === "signed") return dispatchGroupOf(process);
  if (seat.dispatches && process.status === "errored") return "resend";
  if (seat.records && process.status === "sent" && recordedByCourt(process)) return "record";
  return null;
}

/** Paper the footer offers to download beside its act: what is printed and carried. */
export function actDownloads(kind: ProcessActKind | null): boolean {
  return kind === "post" || kind === "hand" || kind === "publish";
}

/* ───────────────────────────── rows ───────────────────────────── */

/**
 * To sign: processes sharing case, type, recipient and readiness are one row, its channels
 * together ("RPAD, SMS") — a summons is signed once (process.md PRC-02, SGN-01/03).
 */
export function signGroups(rows: readonly CourtProcess[]): CourtProcess[][] {
  const groups = new Map<string, CourtProcess[]>();
  for (const process of rows) {
    const key = [
      process.caseNumber,
      process.type,
      process.recipient,
      process.status,
      Boolean(process.envelopeDue),
      Boolean(process.feeDue),
    ].join("|");
    const group = groups.get(key);
    if (group) group.push(process);
    else groups.set(key, [process]);
  }
  const order = PROCESS_CHANNELS.map((channel) => channel.id);
  return [...groups.values()].map((group) =>
    group.sort((a, b) => order.indexOf(a.channel) - order.indexOf(b.channel)),
  );
}

/** The last day an unsent process can still go out: the day before its hearing. */
export function expiryDay(process: Pick<CourtProcess, "hearingDate">): string {
  return shiftDay(process.hearingDate, -1);
}

export function expiresTonight(process: CourtProcess, today: string): boolean {
  return isUnsent(process) && expiryDay(process) === today;
}

/** The status as a word, with its detail and tone. Colour is never the only signal. */
export type ProcessStatusWord = {
  label: MessageKey;
  /** A day (ISO) or a reason shown under the word. */
  day?: string;
  detail?: string;
  tone?: "error";
};

export function statusWord(process: CourtProcess): ProcessStatusWord {
  switch (process.status) {
    case "waiting":
      return {
        label:
          process.envelopeDue && process.feeDue
            ? "process_statusEnvelopeAndFeeDue"
            : process.envelopeDue
              ? "process_statusEnvelopeDue"
              : "process_statusFeeDue",
      };
    case "to-sign":
      return { label: "process_statusToSign" };
    case "signed":
      return { label: "process_statusSigned", day: process.signedOn };
    case "errored":
      return { label: "process_statusErrored", detail: process.sendError?.reason, tone: "error" };
    case "sent":
      return { label: "process_statusSent", day: process.sentOn };
    case "closed": {
      const outcome = process.outcome;
      if (!outcome) return { label: "process_statusClosed" };
      return {
        label: outcomeLabel(process, outcome.delivered),
        day: outcome.delivered ? outcome.on : undefined,
        detail: outcome.delivered ? undefined : outcome.reason,
        tone: outcome.delivered ? undefined : "error",
      };
    }
    case "expired":
      return { label: "process_statusExpired", day: process.expiredOn };
  }
}

/** The latest dated thing that happened to a process: what All sorts by. */
export function lastActivityDay(process: CourtProcess): string {
  return [
    process.issuedOn,
    process.feePaidOn,
    process.signedOn,
    process.sentOn,
    process.sendError?.on,
    process.expiredOn,
    process.outcome?.on,
  ]
    .filter((day): day is string => Boolean(day))
    .sort()
    .at(-1) as string; // issuedOn is always set, so the list is never empty.
}

/** One line of a process's history, oldest first. */
export type ProcessActivity = {
  label: MessageKey;
  on: string;
  /** A reason or a name, written after the label. */
  detail?: string;
  tone?: "error";
};

export function activityOf(process: CourtProcess): ProcessActivity[] {
  const lines: ProcessActivity[] = [{ label: "process_activityIssued", on: process.issuedOn }];
  if (process.feePaidOn) lines.push({ label: "process_activityFeePaid", on: process.feePaidOn });
  if (process.signedOn) lines.push({ label: "process_activitySigned", on: process.signedOn });
  if (process.sendError) {
    lines.push({
      label: "process_activityCouldNotBeSent",
      on: process.sendError.on,
      detail: process.sendError.reason,
      tone: "error",
    });
  }
  if (process.sentOn) {
    lines.push({
      label: process.type === "proclamation" ? "process_activityPublished" : "process_activitySent",
      on: process.sentOn,
    });
  }
  if (process.outcome) {
    lines.push({
      label: outcomeLabel(process, process.outcome.delivered),
      on: process.outcome.on,
      detail: process.outcome.recordedBy,
      tone: process.outcome.delivered ? undefined : "error",
    });
  }
  if (process.expiredOn) lines.push({ label: "process_activityExpired", on: process.expiredOn });
  return lines.sort((a, b) => a.on.localeCompare(b.on));
}

/* ───────────────────────────── search, filters, order──────────────────────────── */

export type ProcessFilters = {
  query: string;
  type: ProcessTypeId | "all";
  channel: ProcessChannelId | "all";
  /** All tab only. */
  status: ProcessStatusFilter | "all";
};

/**
 * What the All tab's status filter offers: the statuses of process.md §10.1, with a
 * closed process filtered by its outcome rather than one "closed".
 */
export type ProcessStatusFilter = Exclude<ProcessStatus, "closed"> | "delivered" | "not-delivered";

export const PROCESS_STATUS_FILTERS: readonly ProcessStatusFilter[] = [
  "waiting",
  "to-sign",
  "signed",
  "errored",
  "sent",
  "delivered",
  "not-delivered",
  "expired",
];

function matchesStatus(process: CourtProcess, status: ProcessStatusFilter | "all"): boolean {
  if (status === "all") return true;
  if (status === "delivered")
    return process.status === "closed" && process.outcome?.delivered === true;
  if (status === "not-delivered") {
    return process.status === "closed" && process.outcome?.delivered === false;
  }
  return process.status === status;
}

export const NO_PROCESS_FILTERS: ProcessFilters = {
  query: "",
  type: "all",
  channel: "all",
  status: "all",
};

export function matchesQuery(process: CourtProcess, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return process.caseNumber.toLowerCase().includes(q) || process.caseName.toLowerCase().includes(q);
}

export function matchesFilters(process: CourtProcess, filters: ProcessFilters): boolean {
  return (
    matchesQuery(process, filters.query) &&
    (filters.type === "all" || process.type === filters.type) &&
    (filters.channel === "all" || process.channel === filters.channel) &&
    matchesStatus(process, filters.status)
  );
}

/** How many filters (not the search) are set. */
export function activeFilterCount(filters: ProcessFilters): number {
  return (
    Number(filters.type !== "all") +
    Number(filters.channel !== "all") +
    Number(filters.status !== "all")
  );
}

/**
 * A tab's fixed order; there is no sort to choose. The work tabs run by hearing date,
 * soonest first, which is also the order processes expire in, so the list is ranked by
 * what cannot wait. All runs by latest activity: it is where people ask what just
 * happened. A case is found with the search, not by re-sorting.
 */
export function sortProcesses(rows: readonly CourtProcess[], tab: ProcessTabId): CourtProcess[] {
  const byHearing = (a: CourtProcess, b: CourtProcess) =>
    a.hearingDate.localeCompare(b.hearingDate) || a.caseNumber.localeCompare(b.caseNumber);
  const compare =
    tab === "all"
      ? (a: CourtProcess, b: CourtProcess) =>
          lastActivityDay(b).localeCompare(lastActivityDay(a)) || byHearing(a, b)
      : byHearing;
  return [...rows].sort(compare);
}

/** Where a search found nothing here: the other pills and tabs that have matches. */
export type ProcessElsewhere =
  | { kind: "pill"; pill: ProcessPillId; count: number }
  | { kind: "tab"; tab: ProcessTabId; count: number };

export function processesElsewhere(
  rows: readonly CourtProcess[],
  seat: ProcessSeat,
  tab: ProcessTabId,
  pill: ProcessPillId | null,
  query: string,
): ProcessElsewhere[] {
  if (!query.trim()) return [];
  const found: ProcessElsewhere[] = [];
  for (const other of visiblePills(rows, seat, tab, pill)) {
    if (other === pill) continue;
    const count = pillRows(rows, seat, tab, other).filter((p) => matchesQuery(p, query)).length;
    if (count > 0) found.push({ kind: "pill", pill: other, count });
  }
  for (const other of seat.tabs) {
    if (other === tab || other === "all") continue;
    const count = tabRows(rows, seat, other).filter((p) => matchesQuery(p, query)).length;
    if (count > 0) found.push({ kind: "tab", tab: other, count });
  }
  return found;
}

/* ───────────────────────────── the envelope pile ───────────────────────────── */

/**
 * The case an envelope's typed number names, among those with an envelope due. Commits
 * only on an exact number — whole, without its prefix (1702/2026), or the bare number
 * (1702) when one case carries it — so a half-typed number never picks the wrong cover.
 */
export function envelopeCaseFor(pool: readonly CourtProcess[], typed: string): string | null {
  const wanted = typed.trim().toLowerCase().replace(/\s+/g, "");
  if (!wanted) return null;
  const cases = [...new Set(pool.filter((p) => p.envelopeDue).map((p) => p.caseNumber))];
  const hits = cases.filter((caseNumber) => {
    const full = caseNumber.toLowerCase().replace(/\s+/g, "");
    const core = full.replace(/^[a-z]+\//, "");
    return full === wanted || core === wanted || core.split("/")[0] === wanted;
  });
  return hits.length === 1 ? hits[0] : null;
}

/** The picked envelopes, grouped by case in the order first picked. */
export function pileCases(
  rows: readonly CourtProcess[],
  selected: ReadonlySet<string>,
): { caseNumber: string; processes: CourtProcess[] }[] {
  const byCase = new Map<string, CourtProcess[]>();
  for (const id of selected) {
    const process = rows.find((row) => row.id === id);
    if (!process || process.status !== "waiting" || !process.envelopeDue) continue;
    const list = byCase.get(process.caseNumber);
    if (list) list.push(process);
    else byCase.set(process.caseNumber, [process]);
  }
  return [...byCase].map(([caseNumber, processes]) => ({ caseNumber, processes }));
}

/** Counts by a key, largest first: "2 RPAD, 1 Police (RPAD)". */
export function countBy<Key>(
  rows: readonly CourtProcess[],
  key: (process: CourtProcess) => Key,
): [Key, number][] {
  const counts = new Map<Key, number>();
  for (const process of rows) counts.set(key(process), (counts.get(key(process)) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]);
}

/* ───────────────────────────── dates ───────────────────────────── */

const SHORT_DAY = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });
const LONG_DAY = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

/** "8 Dec" — a day in a row's detail or a history line. */
export function formatShortDay(day: string): string {
  return SHORT_DAY.format(parseIsoDay(day));
}

/** "8 December 2026" — a day inside the paper's prose. */
export function formatLongDay(day: string): string {
  return LONG_DAY.format(parseIsoDay(day));
}

/* ───────────────────────────── acts (run by the sandbox) ───────────────────────────── */

function touch(
  rows: readonly CourtProcess[],
  ids: ReadonlySet<string>,
  change: (process: CourtProcess) => CourtProcess | null,
): CourtProcess[] {
  return rows.map((process) => (ids.has(process.id) ? (change(process) ?? process) : process));
}

/** The envelopes are in. A process with its fee paid moves to To sign by itself. */
export function receiveEnvelopes(
  rows: readonly CourtProcess[],
  ids: ReadonlySet<string>,
): CourtProcess[] {
  return touch(rows, ids, (process) => {
    if (process.status !== "waiting" || !process.envelopeDue) return null;
    return { ...process, envelopeDue: false, status: process.feeDue ? "waiting" : "to-sign" };
  });
}

/** Signed. It stays in the court, under To send (A3). */
export function signProcesses(
  rows: readonly CourtProcess[],
  ids: ReadonlySet<string>,
  today: string,
): CourtProcess[] {
  return touch(rows, ids, (process) =>
    process.status === "to-sign" ? { ...process, status: "signed", signedOn: today } : null,
  );
}

/** Posted or handed over: out with its channel. */
export function markSent(
  rows: readonly CourtProcess[],
  ids: ReadonlySet<string>,
  today: string,
): CourtProcess[] {
  return touch(rows, ids, (process) =>
    process.status === "signed" && channelDispatch(process.channel) !== "electronic"
      ? { ...process, status: "sent", sentOn: today }
      : null,
  );
}

/** A proclamation published: sent and executed the same day (`DSP-10`). */
export function markPublished(
  rows: readonly CourtProcess[],
  ids: ReadonlySet<string>,
  today: string,
  recordedBy: string,
): CourtProcess[] {
  return touch(rows, ids, (process) =>
    process.status === "signed" && dispatchGroupOf(process) === "publish"
      ? {
          ...process,
          status: "closed",
          sentOn: today,
          outcome: { delivered: true, on: today, recordedBy },
        }
      : null,
  );
}

/**
 * An electronic send or resend. `failure` names the reason a process fails with, or
 * null when it goes out; the sandbox decides that, a real channel decides it for itself.
 */
export function sendElectronically(
  rows: readonly CourtProcess[],
  ids: ReadonlySet<string>,
  today: string,
  failure: (process: CourtProcess) => string | null,
): CourtProcess[] {
  return touch(rows, ids, (process) => {
    if (process.status !== "signed" && process.status !== "errored") return null;
    if (channelDispatch(process.channel) !== "electronic") return null;
    const reason = failure(process);
    if (reason) return { ...process, status: "errored", sendError: { reason, on: today } };
    return { ...process, status: "sent", sentOn: today, sendError: undefined };
  });
}

/** Returns recorded: each closes with its own outcome and day. */
export function recordReturns(
  rows: readonly CourtProcess[],
  entries: readonly ProcessReturn[],
  recordedBy: string,
): CourtProcess[] {
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  return rows.map((process) => {
    const entry = byId.get(process.id);
    if (!entry || process.status !== "sent" || !recordedByCourt(process)) return process;
    return {
      ...process,
      status: "closed",
      outcome: {
        delivered: entry.delivered,
        on: entry.returnedOn,
        reason: entry.delivered ? undefined : entry.reason,
        comment: entry.comment?.trim() || undefined,
        fileName: entry.fileName,
        recordedBy,
      },
    };
  });
}

/** Why a return entry cannot be recorded yet, or null. A negative needs a reason (`DSP-09`). */
export function returnProblem(entry: Partial<ProcessReturn>): "outcome" | "reason" | null {
  if (entry.delivered === undefined) return "outcome";
  if (!entry.delivered && !entry.reason) return "reason";
  return null;
}

/**
 * The rail's count (`navigation.md` `NAV-61`): for a Process signer, the processes waiting
 * for their signature; for a Process dispatcher, the signed processes ready to send; the
 * sum for someone who holds both. Each counts only the process types and channels the
 * seat holds the role for. Receiving an envelope and recording a return are not counted:
 * when the envelope or the report arrives is not in the court's control.
 */
export function processWorkCount(rows: readonly CourtProcess[], seat: ProcessSeat): number {
  return rows.filter(
    (process) =>
      (!seat.channels || seat.channels.includes(process.channel)) &&
      (canSign(seat, process) || (seat.dispatches && process.status === "signed")),
  ).length;
}

export type { CourtProcess, ProcessStatus } from "./types";
