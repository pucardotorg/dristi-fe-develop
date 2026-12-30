import { shortDate, type ApplicationRecord } from "./application-record";
import {
  isDecidingEffect,
  type ApplicationOrderEffect,
  type ApplicationOrderStep,
} from "./applications";
import { findPublishedOrder } from "./orders";
import type { CaseRecord } from "./types";

/** One order on an application, as its record lists it (view-case `APP-07`). */
export type ApplicationOrderEntry = {
  orderId: string;
  /** The order's title; the linked order's label when the order is not on file. */
  title: string;
  /** The day the order was passed, once it is on file. */
  issuedOn?: string;
  issuedShort?: string;
  effect: ApplicationOrderEffect;
  /** The date it set: the decision date, or for a deferral the review date. */
  date?: string;
  dateShort?: string;
  /** The order that accepted, rejected or dismissed it: the deciding order. */
  deciding: boolean;
  /** Published on the case, so it opens. */
  onFile: boolean;
};

/** The deciding effect a decided application's status implies, for a lone linked order. */
const EFFECT_OF_STATUS: Partial<Record<ApplicationRecord["status"], ApplicationOrderEffect>> = {
  accepted: "accepted",
  rejected: "rejected",
  dismissed: "dismissed",
};

/**
 * Every order passed on the application, oldest first, each with what it did
 * and the deciding order marked (application-lifecycle "Orders", `ALC-33`;
 * view-case `APP-07`). The last is the previous order `ALC-23` asks for.
 * Where only the deciding order is known, it is the one entry.
 */
export function applicationOrders(
  record: CaseRecord,
  application: Pick<ApplicationRecord, "status" | "linkedOrder" | "source">,
): ApplicationOrderEntry[] {
  const lone = application.linkedOrder;
  const loneEffect = EFFECT_OF_STATUS[application.status];
  const steps: ApplicationOrderStep[] =
    application.source.orders ??
    (lone && loneEffect ? [{ orderId: lone.id, effect: loneEffect }] : []);
  /* Kept in the order they were passed: each is added as it takes effect (ALC-33). */
  return steps.map((step) => {
    const order = findPublishedOrder(record, step.orderId);
    return {
      orderId: step.orderId,
      title: order?.title ?? (lone?.id === step.orderId ? lone.label : step.orderId),
      issuedOn: order?.issuedOn,
      issuedShort: order ? shortDate(order.issuedOn) : undefined,
      effect: step.effect,
      date: step.date,
      dateShort: step.date ? shortDate(step.date) : undefined,
      deciding: isDecidingEffect(step.effect),
      onFile: order !== null,
    };
  });
}
