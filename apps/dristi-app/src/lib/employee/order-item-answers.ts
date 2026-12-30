import { courtHearingPurposeLabel, formatListingDate } from "@/lib/employee/hearings";
import type { CourtHearingPurposeId } from "@/lib/employee/hearings";
import { fieldApplies, type ComposerContext, type ItemBlock } from "@/lib/employee/order-composer";
import { documentIds, onlySeries, type NumberingContext } from "@/lib/employee/order-numbering";
import { orderTemplate, type OrderField } from "@/lib/employee/order-templates";
import { channelLabel } from "@/lib/employee/process-variables";

const RUPEES = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

function answerOf(block: ItemBlock, field: OrderField, context: ComposerContext): string[] {
  if (field.kind === "recipients") {
    const person = context.people.find((entry) => entry.id === block.recipients?.person);
    return person ? [person.name] : [];
  }
  const value = block.values[field.key];
  if (!value) return [];
  switch (field.kind) {
    case "date":
      return [formatListingDate(value)];
    case "amount":
      return [`₹${RUPEES.format(Number(value))}`];
    case "purpose":
      return [courtHearingPurposeLabel(value as CourtHearingPurposeId)];
    case "witness":
      return [context.people.find((entry) => entry.id === value)?.name ?? ""];
    case "master":
    case "choice":
      return [field.options?.find((entry) => entry.value === value)?.label ?? ""];
    case "text":
      return [value.trim()];
    default:
      /* A bare "Accused" does not say whether they pay, receive or take steps. */
      return [];
  }
}

/**
 * What an order item says, for its line in the list. It is always one line, however much
 * the item holds: `lead` is cut short where there is no room, and what follows it is not,
 * so how many and which series can always be read.
 */
export type ItemSummary = {
  /** Who or what it is on, then its other answers. An option comes back as its label key. */
  lead: string[];
  /** How many more documents there are than the one named in `lead`. */
  more?: number;
  /** How a process goes out: the first two channels, and how many more. */
  channels?: { named: string[]; more: number };
  /** The series numbers come from, where there was one to choose. */
  series?: string;
  unmark?: boolean;
};

const CHANNELS_NAMED = 2;

/** `null` while the item has no answer that reads without its question. */
export function itemSummary(block: ItemBlock, context: ComposerContext): ItemSummary | null {
  const { documents, document, party, sequence, change } = block.values;
  if (context.numbering && (documents || document || party)) {
    return numberingSummary(context.numbering, block, documentIds(documents), {
      subject: document || party,
      sequence,
      change,
    });
  }
  const lead = orderTemplate(block.type)
    .fields.filter((field) => !field.derived && fieldApplies(block, field))
    .flatMap((field) => answerOf(block, field, context))
    .filter(Boolean);
  if (lead.length === 0) return null;
  /* The channels are pre-ticked, so until someone is chosen they are nobody's answer. */
  const channels = context.people.some((entry) => entry.id === block.recipients?.person)
    ? (block.recipients?.channels ?? []).map(channelLabel)
    : [];
  return {
    lead,
    channels:
      channels.length > 0
        ? {
            named: channels.slice(0, CHANNELS_NAMED),
            more: Math.max(0, channels.length - CHANNELS_NAMED),
          }
        : undefined,
  };
}

function numberingSummary(
  context: NumberingContext,
  block: ItemBlock,
  documents: string[],
  { subject, sequence, change }: { subject?: string; sequence?: string; change?: string },
): ItemSummary | null {
  const [first = subject, ...rest] = documents;
  if (!first) return null;
  const name =
    [...context.documents, ...context.parties].find((entry) => entry.id === first)?.name ?? first;
  /* Only an exhibit or witness being changed has a number yet (`EVM-03`). */
  const number = context.numbering?.exhibits[first] ?? context.numbering?.witnesses[first];
  const unmark = change === "unmark";
  return {
    lead: number ? [number, name] : [name],
    more: rest.length,
    series:
      unmark || !sequence || sequence === onlySeries(block.type, context) ? undefined : sequence,
    unmark,
  };
}
