/**
 * An application and what is linked to it, in the order the case file reads them
 * (CFL-03, APP-07): the application, the documents attached to it, the objection to it,
 * then the orders passed on it, oldest first.
 *
 * Derived from the application record as the applications store already holds it — no
 * new data. The screen turns each part into paper; this decides which parts there are.
 */
import type { LifecycleApplication } from "@/lib/applications/lifecycle";

export type ApplicationPart =
  | { kind: "application" }
  | { kind: "attachment"; fileName: string; index: number }
  | { kind: "objection"; objection: LifecycleApplication }
  /** Onboarded with no objection on file: the Objection place says where it stands. */
  | { kind: "no-objection" }
  | { kind: "order"; order: NonNullable<LifecycleApplication["orders"]>[number] }
  | { kind: "linked-order"; order: NonNullable<LifecycleApplication["linkedOrder"]> };

export type ApplicationRunPart = { id: string; part: ApplicationPart };

/**
 * The parts of an application's run. `attachedFiles` are the names of the files attached
 * to it (the store keeps names; the bytes only for the visit they were attached in).
 */
export function applicationRun(
  app: LifecycleApplication,
  all: LifecycleApplication[],
  attachedFiles: string[],
): ApplicationRunPart[] {
  const parts: ApplicationRunPart[] = [{ id: "application", part: { kind: "application" } }];
  attachedFiles.forEach((fileName, index) => {
    parts.push({ id: `attachment-${index}`, part: { kind: "attachment", fileName, index } });
  });
  const objection = app.objectionId ? all.find((item) => item.id === app.objectionId) : undefined;
  if (objection) parts.push({ id: "objection", part: { kind: "objection", objection } });
  else if (app.onboardedOn) parts.push({ id: "objection", part: { kind: "no-objection" } });
  const passed = app.orders ?? [];
  passed.forEach((order) => {
    parts.push({ id: `order-${order.key}`, part: { kind: "order", order } });
  });
  /* An order signed before orders were recorded on the application: the one that
     closed it. */
  if (passed.length === 0 && app.linkedOrder) {
    parts.push({ id: "order-linked", part: { kind: "linked-order", order: app.linkedOrder } });
  }
  return parts;
}

/** The kind each part is listed under in Contents and on the position map. */
export type ApplicationGroup = "attached" | "objection" | "orders";

export function groupOfPart(part: ApplicationPart): ApplicationGroup | undefined {
  switch (part.kind) {
    case "application":
      return undefined;
    case "attachment":
      return "attached";
    case "objection":
    case "no-objection":
      return "objection";
    case "order":
    case "linked-order":
      return "orders";
  }
}
