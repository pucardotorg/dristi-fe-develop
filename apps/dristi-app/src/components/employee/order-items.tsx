"use client";

import * as React from "react";
import { ArrowLeftIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";

import { OrderItemFields } from "@/components/employee/order-item-fields";
import { NumberingItemDetail } from "@/components/employee/order-numbering-fields";
import { OrderDataLabel } from "@/components/employee/order-sections";
import { StatusFieldControl } from "@/components/feedback";
import { QueueSearchField } from "@/components/employee/queue-search-field";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import {
  missingMandatory,
  setItemRecipients,
  setItemValue,
  type ComposerContext,
  type ItemBlock,
} from "@/lib/employee/order-composer";
import {
  browsableTemplates,
  likelyTemplatesFor,
  ORDER_GROUPS,
  orderTemplate,
  type OrderTemplate,
  type OrderTemplateId,
} from "@/lib/employee/order-templates";
import { isNumberingItem } from "@/lib/employee/order-numbering";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";

/** "2 fields to fill" — an item's mandatory gaps, on its row and at the head of its form. */
function GapCaption({ gaps }: { gaps: number }) {
  const t = useTranslations();
  if (gaps < 1) return null;
  return (
    <span className="text-caption text-warning-ink">
      {t("orderItems_fieldsToFill", { count: gaps })}
    </span>
  );
}

/**
 * **Items** — what is in this order, then the catalogue to add from (owner, 2026-10-12:
 * "just make sure that you call it items"). A section of the order data's one panel: its
 * label and count hold at the top of the panel's scroll, and every row stays a 48px line
 * that never opens in place — an item's fields open as the panel's own step
 * (`OrderItemForm`; design review 2026-12-10, 1.12, 1.13 and c9).
 */
export function ItemsSection({
  items,
  context,
  purpose,
  fixedIds,
  disabled,
  reasonFor,
  onChoose,
  onEdit,
  onRemove,
  pinned,
}: {
  /**
   * An item the order always carries ahead of the catalogue's — an application order's
   * Application item. Its own pop-up, never removed.
   */
  pinned?: { label: string; gaps: number; onEdit: () => void };
  items: ItemBlock[];
  context: ComposerContext;
  purpose?: string;
  fixedIds: readonly string[];
  disabled: boolean;
  reasonFor: (template: OrderTemplate) => string | null;
  onChoose: (type: OrderTemplateId) => void;
  onEdit: (block: ItemBlock) => void;
  onRemove: (block: ItemBlock) => void;
}) {
  const t = useTranslations();
  return (
    <section aria-labelledby="order-items-heading" className="flex min-w-0 flex-col gap-3">
      <OrderDataLabel
        id="order-items-heading"
        aside={
          <span className="font-normal tabular-nums text-muted-foreground">
            {t("orderItems_valueInThisOrder", { value: String(items.length + (pinned ? 1 : 0)) })}
          </span>
        }
      >
        {t("orderItems_items")}
      </OrderDataLabel>
      <div className="flex min-w-0 flex-col gap-4">
        {items.length > 0 || pinned ? (
          <ol className="flex min-w-0 flex-col divide-y divide-hairline rounded-xl border border-hairline">
            {pinned ? (
              <li className="flex min-h-12 min-w-0 items-center gap-2 py-1 pr-1 pl-3">
                <span className="text-body-compact tabular-nums text-muted-foreground">1.</span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-body-compact">{pinned.label}</span>
                  <GapCaption gaps={pinned.gaps} />
                </span>
                {disabled ? null : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={t("orderItems_editLabel", { label: pinned.label })}
                    onClick={pinned.onEdit}
                  >
                    <PencilIcon aria-hidden />
                  </Button>
                )}
              </li>
            ) : null}
            {items.map((block, index) => {
              const gaps = missingMandatory(block, context);
              const template = orderTemplate(block.type);
              const asks = template.fields.some((field) => !field.derived);
              /* A numbering item lists what it is on, so its number and actions sit with
                 its name at the top rather than half way down the list. */
              const listed = Boolean(context.numbering) && isNumberingItem(block.type);
              const number = index + (pinned ? 2 : 1);
              const removable = !disabled && !fixedIds.includes(block.id);
              return (
                <li
                  key={block.id}
                  id={`order-item-${block.id}`}
                  className={cn(
                    "flex min-h-12 min-w-0 gap-2 py-1 pr-1 pl-3",
                    listed ? "items-start" : "items-center",
                  )}
                >
                  <span
                    className={cn(
                      listed && "py-2",
                      "text-body-compact tabular-nums text-muted-foreground",
                    )}
                  >
                    {number}.
                  </span>
                  <span className={cn("flex min-w-0 flex-1 flex-col", listed && "py-2")}>
                    <span className="text-body-compact">{template.label}</span>
                    {context.numbering && isNumberingItem(block.type) ? (
                      <NumberingItemDetail block={block} context={context.numbering} />
                    ) : null}
                    <GapCaption gaps={gaps.length} />
                  </span>
                  {disabled ? null : (
                    <>
                      {asks ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={t("orderItems_editLabel", { label: template.label })}
                          onClick={() => onEdit(block)}
                        >
                          <PencilIcon aria-hidden />
                        </Button>
                      ) : null}
                      {removable ? (
                        <Button
                          type="button"
                          variant="destructive-ghost"
                          size="icon"
                          aria-label={t("orderItems_removeLabel", { label: template.label })}
                          onClick={() => onRemove(block)}
                        >
                          <Trash2Icon aria-hidden />
                        </Button>
                      ) : null}
                    </>
                  )}
                </li>
              );
            })}
          </ol>
        ) : null}

        {disabled ? null : (
          <ItemSearch purpose={purpose} reasonFor={reasonFor} onChoose={onChoose} />
        )}
      </div>
    </section>
  );
}

/**
 * Adding an item, without the catalogue standing open on the card (owner, 2026-10-12:
 * "the scroll has become too much"). At rest the card offers only what is likely at this
 * hearing, as one-press suggestions. Entering the field opens the whole catalogue as a
 * dropdown; typing narrows it. No one-line descriptions — the names carry it. An item the
 * order cannot take still says why, under its name (`ITM-03`).
 *
 * **A raised dropdown, below the field** (owner, 2026-10-13). The list grown in place
 * looked exactly like the suggestions at rest, so nothing said it had opened or that it
 * scrolled. A lifted panel with its own edge and shadow is the shape everyone reads as
 * "a list opened". The earlier popover's glitch is kept out two ways: the suggestions
 * stay where they are under the panel, so the card never shrinks and the field never
 * slides from under the pointer; and the field is scrolled up first when it sits low, so
 * the panel always opens downward with room, never flipped over the card above.
 */
function ItemSearch({
  purpose,
  reasonFor,
  onChoose,
}: {
  purpose?: string;
  reasonFor: (template: OrderTemplate) => string | null;
  onChoose: (type: OrderTemplateId) => void;
}) {
  const t = useTranslations();
  const [query, setQuery] = React.useState("");
  /* Open the moment the field is entered, not only once something is typed (owner,
     2026-10-12): a drafter looks at what is available before knowing what to search. */
  const [open, setOpen] = React.useState(false);
  /* Whether the list has more below what shows — drawn as a fade over the last row. */
  const [more, setMore] = React.useState(false);
  const scrollerRef = React.useRef<HTMLDivElement>(null);
  const anchorRef = React.useRef<HTMLDivElement>(null);
  const listRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const needle = query.trim().toLowerCase();
  const matches = (template: OrderTemplate) =>
    !needle || template.label.toLowerCase().includes(needle);
  const likely = purpose ? likelyTemplatesFor(purpose) : [];
  /* At rest, only what can be added is suggested (design review 2026-12-10, 1.11, c10). */
  const addableLikely = likely.filter((template) => reasonFor(template) === null);
  /* In the list, what can be added comes first in each group; what cannot follows, with
     why. */
  const addableFirst = (rows: OrderTemplate[]) => [
    ...rows.filter((template) => reasonFor(template) === null),
    ...rows.filter((template) => reasonFor(template) !== null),
  ];
  const groups = [
    {
      id: "likely",
      label: t("orderItems_likelyAtThisHearing"),
      rows: addableFirst(likely.filter(matches)),
    },
    ...ORDER_GROUPS.map((group) => ({
      id: group.id,
      label: group.label,
      rows: addableFirst(
        browsableTemplates().filter((template) => template.group === group.id && matches(template)),
      ),
    })),
  ].filter((group) => group.rows.length > 0);
  const count = groups.reduce(
    (sum, group) => sum + (group.id === "likely" ? 0 : group.rows.length),
    0,
  );

  /* The fade follows the list's size as well as its scroll: the panel takes its height
     from the room the popper finds, a beat after it opens. */
  React.useEffect(() => {
    const node = scrollerRef.current;
    if (!open || !node) return;
    const measure = () => setMore(node.scrollHeight - node.scrollTop - node.clientHeight > 1);
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    measure();
    return () => observer.disconnect();
  }, [open, query]);

  /* When the field sits low, lift it so the panel opens downward with room. Runs after
     the press has focused the field, so moving it cannot swallow the click. */
  React.useEffect(() => {
    if (!open) return;
    const field = anchorRef.current;
    if (!field) return;
    const below = window.innerHeight - field.getBoundingClientRect().bottom;
    const footer =
      window.document.querySelector("footer.sticky")?.getBoundingClientRect().height ?? 0;
    if (below - footer >= 360) return;
    const headers = [...window.document.querySelectorAll("header")]
      .filter((node) => getComputedStyle(node).position === "sticky")
      .map((node) => node.getBoundingClientRect().bottom);
    const top = Math.max(0, ...headers) + 16;
    window.scrollBy({
      top: field.getBoundingClientRect().top - top,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  }, [open]);

  function close() {
    setOpen(false);
    setQuery("");
  }

  function choose(type: OrderTemplateId) {
    close();
    onChoose(type);
  }

  /** Up and down walk the field and the rows that can be chosen. */
  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      close();
      const field = inputRef.current;
      if (field && window.document.activeElement !== field) {
        field.dataset.quiet = "1";
        field.focus();
      }
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const stops = [
      inputRef.current,
      ...(listRef.current?.querySelectorAll<HTMLButtonElement>(
        "button:not([disabled]):not([aria-disabled=true])",
      ) ?? []),
    ].filter((node): node is HTMLInputElement | HTMLButtonElement => !!node);
    const at = stops.indexOf(window.document.activeElement as never);
    if (at < 0) return;
    event.preventDefault();
    setOpen(true);
    const next = event.key === "ArrowDown" ? at + 1 : at - 1;
    stops[Math.max(0, Math.min(stops.length - 1, next))]?.focus();
  }

  function inside(node: Node | null) {
    return !!node && (!!anchorRef.current?.contains(node) || !!listRef.current?.contains(node));
  }

  return (
    <div className="flex min-w-0 flex-col gap-3" onKeyDown={onKeyDown}>
      <Popover open={open}>
        <PopoverAnchor asChild>
          <div
            ref={anchorRef}
            data-order-item-search=""
            className="min-w-0"
            onClick={() => setOpen(true)}
            onFocus={(event) => {
              /* Focus handed back by a closing dialog is not the drafter entering the
                 field: the catalogue stays shut until they press or type into it. */
              const field = event.target as HTMLElement;
              if (field.dataset.quiet) {
                delete field.dataset.quiet;
                return;
              }
              setOpen(true);
            }}
            onBlur={(event) => {
              /* Tabbing out of the field and the panel closes it; moving between them
                 does not. A press outside is handled by the panel itself. */
              if (event.relatedTarget && !inside(event.relatedTarget as Node)) close();
            }}
          >
            <QueueSearchField
              ref={inputRef}
              label={t("orderItems_addAnItem")}
              value={query}
              onChange={(value) => {
                setQuery(value);
                setOpen(true);
              }}
              placeholder={t("orderItems_searchTheCatalogue")}
              className="w-full"
            />
          </div>
        </PopoverAnchor>
        <PopoverContent
          ref={listRef}
          side="bottom"
          align="start"
          collisionPadding={16}
          /* The field keeps the caret: the list follows what is typed. */
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          onEscapeKeyDown={close}
          onInteractOutside={(event) => {
            /* Pressing back into the field is not leaving the search. */
            if (inside(event.target as Node)) {
              event.preventDefault();
              return;
            }
            close();
          }}
          onBlur={(event) => {
            if (event.relatedTarget && !inside(event.relatedTarget as Node)) close();
          }}
          className="relative max-h-[min(24rem,var(--radix-popover-content-available-height))] w-(--radix-popover-trigger-width) min-w-72 gap-0 overflow-hidden p-0"
        >
          {/* What the panel holds, so it reads as the catalogue and not as more card. */}
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-hairline px-3 py-2 text-body-compact text-muted-foreground">
            <span>{needle ? t("orderItems_matchingItems") : t("orderItems_orderItems")}</span>
            <span className="tabular-nums">{count}</span>
          </div>
          <div
            ref={scrollerRef}
            onScroll={(event) => {
              const node = event.currentTarget;
              setMore(node.scrollHeight - node.scrollTop - node.clientHeight > 1);
            }}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1"
          >
            {groups.length === 0 ? (
              <p className="px-2 py-3 text-body-compact text-muted-foreground">
                {t("orderItems_noItemMatchesTrim", { trim: query.trim() })}
              </p>
            ) : (
              groups.map((group) => (
                <section
                  key={group.id}
                  aria-labelledby={`catalogue-${group.id}`}
                  className="flex min-w-0 flex-col"
                >
                  <h3
                    id={`catalogue-${group.id}`}
                    className="px-2 pt-2 pb-1 text-body-compact text-muted-foreground"
                  >
                    {group.label}
                  </h3>
                  <ul className="flex min-w-0 flex-col">
                    {group.rows.map((template) => (
                      <CatalogueRow
                        key={template.id}
                        template={template}
                        reason={reasonFor(template)}
                        onChoose={choose}
                      />
                    ))}
                  </ul>
                </section>
              ))
            )}
          </div>
          {more ? (
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 bottom-0 h-12 rounded-b-lg bg-linear-to-t from-popover to-transparent"
            />
          ) : null}
        </PopoverContent>
      </Popover>

      {addableLikely.length > 0 ? (
        <section aria-labelledby="catalogue-suggested" className="flex min-w-0 flex-col gap-1">
          {/* In the voice of the field's own label, "Add an item". */}
          <h3 id="catalogue-suggested" className="text-body-compact font-medium">
            {t("orderItems_likelyAtThisHearing")}
          </h3>
          <ul className="-mx-2 flex min-w-0 flex-col">
            {addableLikely.map((template) => (
              <CatalogueRow
                key={template.id}
                template={template}
                reason={reasonFor(template)}
                onChoose={choose}
              />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

/**
 * One catalogue item: its name in ink, and — only when it cannot be added — a short muted
 * reason under it (`ITM-03`). A blocked row stays in the list and readable, but says it is
 * unavailable (`aria-disabled`) and does nothing when pressed.
 */
function CatalogueRow({
  template,
  reason,
  onChoose,
}: {
  template: OrderTemplate;
  reason: string | null;
  onChoose: (type: OrderTemplateId) => void;
}) {
  const blocked = reason !== null;
  return (
    <li className="min-w-0">
      <button
        type="button"
        aria-disabled={blocked || undefined}
        tabIndex={blocked ? -1 : undefined}
        onClick={() => {
          if (!blocked) onChoose(template.id);
        }}
        className={cn(
          "flex min-h-10 w-full min-w-0 items-start gap-2 rounded-lg px-2 py-2.5 text-left text-body-compact transition-colors focus-visible:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
          blocked ? "cursor-default" : "hover:bg-accent",
        )}
      >
        <PlusIcon
          aria-hidden
          className={cn("mt-0.5 size-4 shrink-0 text-muted-foreground", blocked && "invisible")}
        />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-medium">{template.label}</span>
          {reason ? <span className="text-muted-foreground">{reason}</span> : null}
        </span>
      </button>
    </li>
  );
}

/**
 * An item's fields as the panel's own step (design review 2026-12-10, c9 over 1.12): the
 * list slides out and the form takes the whole panel — Back and the item's name at its
 * head, the fields on the panel's one flat surface, Remove and Done pinned at its foot.
 * The order stays in view and live on the left: every answer goes into the draft as it
 * is given, so the page follows (owner, 2026-11-27, why it is not a centred dialog).
 * Mandatory gaps never hold back Done (`VAR-06`).
 */
export function OrderItemForm({
  label,
  block,
  gaps,
  context,
  today,
  attempt,
  removable,
  onChange,
  onRemove,
  onDone,
}: {
  label: string;
  block: ItemBlock;
  /** The keys of its unanswered mandatory fields, in the catalogue's order. */
  gaps: string[];
  context: ComposerContext;
  today: string;
  /** Refused sends over this item (`useRefusal`); 0 when none. */
  attempt: number;
  removable: boolean;
  onChange: (block: ItemBlock) => void;
  onRemove: () => void;
  onDone: () => void;
}) {
  const t = useTranslations();
  const boxRef = React.useRef<HTMLDivElement>(null);
  const headRef = React.useRef<HTMLHeadingElement>(null);
  const refused = attempt > 0 && gaps.length > 0;
  const firstGap = gaps[0];
  /* Opened: focus comes to the form's name, so a screen reader hears which item. */
  React.useEffect(() => {
    if (attempt < 1) headRef.current?.focus();
    // Only on opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /* A refused send lands on the first thing left to answer, not on the item's first
     field. Runs after `StatusFieldControl` has taken focus, so it has the last word. */
  React.useEffect(() => {
    if (attempt < 1 || !firstGap) return;
    boxRef.current
      ?.querySelector<HTMLElement>(
        `[data-gap="${firstGap}"] :is(input, button, [role=combobox], [tabindex]:not([tabindex="-1"]))`,
      )
      ?.focus();
    // Only a new refusal moves focus; answering a field must not pull it away.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);
  return (
    <div
      className="flex min-h-0 min-w-0 flex-1 flex-col"
      onKeyDown={(event) => {
        if (event.key === "Escape" && !event.defaultPrevented) {
          event.preventDefault();
          onDone();
        }
      }}
    >
      <div className="flex min-h-14 shrink-0 items-center gap-2 border-b border-hairline px-2 md:px-4">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t("orderItems_backToItems")}
          onClick={onDone}
        >
          <ArrowLeftIcon aria-hidden />
        </Button>
        <div className="flex min-w-0 flex-1 flex-col">
          <h2 ref={headRef} tabIndex={-1} className="text-body-compact font-semibold outline-none">
            {label}
          </h2>
          <GapCaption gaps={gaps.length} />
        </div>
      </div>
      {/* A refused send rings and marks each field still to answer, under itself (owner,
          2026-11-27: "I needed to hunt for it"); a repeat shakes the form. */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6 md:px-6">
        <StatusFieldControl attempt={refused ? attempt : 0}>
          <div ref={boxRef} role="group" aria-label={label} className="flex min-w-0 flex-col gap-6">
            <OrderItemFields
              block={block}
              context={context}
              today={today}
              disabled={false}
              missing={refused ? gaps : []}
              attempt={attempt}
              onValue={(key, value) => onChange(setItemValue(block, key, value, context))}
              onRecipients={(recipients) => onChange(setItemRecipients(block, recipients, context))}
            />
            {block.type === "mark-evidence" || block.type === "mark-witness" ? (
              <p className="text-body-compact text-muted-foreground">
                {t("numberingDialog_givenWhenSigned")}
              </p>
            ) : null}
          </div>
        </StatusFieldControl>
      </div>
      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-hairline px-4 py-3 md:px-6">
        {removable ? (
          <Button type="button" variant="destructive-ghost" className="-ml-3" onClick={onRemove}>
            <Trash2Icon data-icon="inline-start" aria-hidden />
            {t("orderItems_remove")}
          </Button>
        ) : (
          <span />
        )}
        <Button type="button" onClick={onDone}>
          {t("orderItems_done")}
        </Button>
      </div>
    </div>
  );
}
