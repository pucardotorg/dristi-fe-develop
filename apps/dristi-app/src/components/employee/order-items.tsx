"use client";

import * as React from "react";
import { ArrowLeftIcon, ChevronRightIcon, PlusIcon, Trash2Icon, XIcon } from "lucide-react";

import { OrderItemFields } from "@/components/employee/order-item-fields";
import { NumbersGiven } from "@/components/employee/order-numbering-fields";
import { RESOLVE_IN_PLACE, STAGE_SLIDE } from "@/components/chrome/motion";
import { StatusFieldControl } from "@/components/feedback";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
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
  catalogueGroups,
  ORDER_GROUPS,
  orderTemplate,
  type CatalogueGroup,
  type OrderTemplate,
  type OrderTemplateId,
} from "@/lib/employee/order-templates";
import { itemSummary } from "@/lib/employee/order-item-answers";
import { translateText } from "@/i18n/translate-text";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";

/**
 * What the item says so far, on one line whatever it holds: "Return memo +5 more · Ext.P
 * series". The name gives way first; the count and the series are never cut. All of it is
 * in the item's own form, one press away.
 */
function ItemSummaryLine({ block, context }: { block: ItemBlock; context: ComposerContext }) {
  const t = useTranslations();
  const summary = itemSummary(block, context);
  if (!summary) return null;
  const { lead, more, channels, series, unmark } = summary;
  const kept = [
    channels
      ? [
          channels.named.map((name) => translateText(t, name)).join(", "),
          channels.more ? t("advocate_nMore", { n: channels.more }) : "",
        ]
          .filter(Boolean)
          .join(" ")
      : "",
    series ? t("orderItems_inSeries", { series }) : "",
    unmark ? t("orderNumbering_unmark") : "",
  ].filter(Boolean);
  return (
    <span className="flex min-w-0 text-muted-foreground">
      <span className="min-w-0 truncate">
        {lead.map((answer) => translateText(t, answer)).join(" · ")}
      </span>
      <span className="shrink-0 whitespace-pre">
        {more ? ` ${t("advocate_nMore", { n: more })}` : ""}
        {kept.map((part) => ` · ${part}`).join("")}
      </span>
    </span>
  );
}

function GapCaption({ gaps }: { gaps: number }) {
  const t = useTranslations();
  if (gaps < 1) return null;
  return (
    <span className="shrink-0 text-body-compact text-warning-ink">
      {t("orderItems_fieldsToFill", { count: gaps })}
    </span>
  );
}

const LINE =
  "flex w-full min-w-0 items-start gap-3 rounded-lg px-3 py-3 text-left text-body-compact";

/**
 * One item in the list: its place (`ITM-08`, the sequence workflows are triggered in),
 * its name with what it says so far, and what is left to fill. With something to fill the
 * whole line is the way in; otherwise it only offers Remove.
 */
function ItemLine({
  id,
  number,
  label,
  detail,
  gaps,
  onOpen,
  onRemove,
  className,
}: {
  id?: string;
  number: number;
  label: string;
  detail?: React.ReactNode;
  gaps: number;
  onOpen?: () => void;
  onRemove?: () => void;
  className?: string;
}) {
  const t = useTranslations();
  const words = (
    <>
      <span className="w-4 shrink-0 text-muted-foreground tabular-nums">{number}</span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="break-words">{label}</span>
        {detail}
      </span>
      <GapCaption gaps={gaps} />
    </>
  );
  return (
    <li id={id} className={cn("min-w-0", className)}>
      {onOpen ? (
        <button
          type="button"
          onClick={onOpen}
          className={cn(
            LINE,
            "transition-colors outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
          )}
        >
          {words}
          <ChevronRightIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
        </button>
      ) : (
        <div className={LINE}>
          {words}
          {onRemove ? (
            <Button
              type="button"
              variant="destructive-ghost"
              size="icon"
              className="-my-2.5 -mr-3 text-muted-foreground"
              aria-label={t("orderItems_removeLabel", { label })}
              onClick={onRemove}
            >
              <Trash2Icon aria-hidden />
            </Button>
          ) : null}
        </div>
      )}
    </li>
  );
}

/**
 * **Items** — what is in this order, one line each, and Add an item as the line after the
 * last (owner, 2026-10-12: "just make sure that you call it items"). The list only lists:
 * an item's fields open as the panel's own step (`OrderItemForm`), so there is one thing
 * to do at a time.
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
  addedId,
}: {
  /** The item just added, which settles into its place in the list. */
  addedId?: string | null;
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
  const count = items.length + (pinned ? 1 : 0);
  return (
    <section
      aria-labelledby="order-items-heading"
      className="flex min-w-0 flex-col gap-1 px-4 py-4 md:px-6"
    >
      <h2 id="order-items-heading" className="text-body-compact font-semibold">
        {t("orderItems_items")}
      </h2>
      {disabled && count === 0 ? (
        <p className="text-body-compact text-muted-foreground">{t("orderItems_none")}</p>
      ) : null}
      {/* 12px into the panel's margins: words keep its edge, the hover stands clear of them. */}
      <div className="-mx-3 flex min-w-0 flex-col">
        {count > 0 ? (
          <ol className="flex min-w-0 flex-col">
            {pinned ? (
              <ItemLine
                number={1}
                label={pinned.label}
                gaps={pinned.gaps}
                onOpen={disabled ? undefined : pinned.onEdit}
              />
            ) : null}
            {items.map((block, index) => {
              const template = orderTemplate(block.type);
              const asks = template.fields.some((field) => !field.derived);
              return (
                <ItemLine
                  key={block.id}
                  id={`order-item-${block.id}`}
                  number={index + (pinned ? 2 : 1)}
                  label={template.label}
                  detail={
                    context.numbering?.results?.[block.id] ? (
                      <NumbersGiven block={block} context={context.numbering} />
                    ) : (
                      <ItemSummaryLine block={block} context={context} />
                    )
                  }
                  gaps={missingMandatory(block, context).length}
                  onOpen={!disabled && asks ? () => onEdit(block) : undefined}
                  onRemove={
                    !disabled && !fixedIds.includes(block.id) ? () => onRemove(block) : undefined
                  }
                  className={
                    block.id === addedId ? cn(RESOLVE_IN_PLACE, "fill-mode-both") : undefined
                  }
                />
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
 * Adding an item: a line at the end of the list until it is entered, then a search with
 * the whole catalogue open under it — what is likely at this hearing first, so nothing
 * stands on the panel at rest but the items (owner, 2026-12-30: buttons "in places it
 * shouldn't be"). No one-line descriptions — the names carry it. An item the order cannot
 * take still says why, under its name (`ITM-03`).
 *
 * The catalogue is a raised panel below the field (owner, 2026-10-13): grown in place, it
 * did not read as opened. The field is scrolled up first when it sits low, so the panel
 * always opens downward with room.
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
  const labels: Partial<Record<CatalogueGroup["id"], string>> = {
    likely: t("orderItems_likelyAtThisHearing"),
    blocked: t("orderItems_cantBeAdded"),
    ...Object.fromEntries(ORDER_GROUPS.map((group) => [group.id, group.label])),
  };
  const groups = catalogueGroups({
    purpose,
    query,
    blocked: (template) => reasonFor(template) !== null,
  });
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
    /* Beside the document the panel scrolls, not the page. */
    const scroller = field.closest<HTMLElement>("[data-order-data-scroll]");
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth";
    if (scroller && scroller.scrollHeight > scroller.clientHeight) {
      if (below < 440) {
        scroller.scrollBy({
          top: field.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 16,
          behavior,
        });
      }
      return;
    }
    const footer =
      window.document.querySelector("footer.sticky")?.getBoundingClientRect().height ?? 0;
    if (below - footer >= 360) return;
    const headers = [...window.document.querySelectorAll("header")]
      .filter((node) => getComputedStyle(node).position === "sticky")
      .map((node) => node.getBoundingClientRect().bottom);
    const top = Math.max(0, ...headers) + 16;
    window.scrollBy({
      top: field.getBoundingClientRect().top - top,
      behavior,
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
    <div className="min-w-0" onKeyDown={onKeyDown}>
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
            <Field className="min-w-0">
              {/* At rest a line of the list, its + under the numbers; a field once entered. */}
              <InputGroup className="border-transparent bg-transparent not-focus-within:hover:bg-accent focus-within:bg-card dark:bg-transparent">
                <InputGroupAddon className="gap-3 pl-3 text-primary">
                  <PlusIcon aria-hidden />
                  <FieldLabel className="cursor-text text-body-compact font-medium text-primary">
                    {t("orderItems_addAnItem")}
                  </FieldLabel>
                </InputGroupAddon>
                <InputGroupInput
                  ref={inputRef}
                  type="search"
                  autoComplete="off"
                  value={query}
                  placeholder={t("orderItems_searchTheCatalogue")}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setOpen(true);
                  }}
                  className="placeholder:text-transparent focus:placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:appearance-none"
                />
                {query ? (
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton
                      size="icon-xs"
                      aria-label={t("queueSearchField_clearSearch")}
                      onClick={() => setQuery("")}
                      className="relative after:absolute after:-inset-2 after:content-['']"
                    >
                      <XIcon aria-hidden />
                    </InputGroupButton>
                  </InputGroupAddon>
                ) : null}
              </InputGroup>
            </Field>
          </div>
        </PopoverAnchor>
        <PopoverContent
          ref={listRef}
          side="bottom"
          align="start"
          collisionPadding={16}
          /* Never flipped over the list and the header above: it takes the room below. */
          avoidCollisions={false}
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
                  className={cn(
                    "flex min-w-0 flex-col",
                    /* Each row says why itself, so a rule is all that sets them apart. */
                    group.id === "blocked" &&
                      "not-first:mt-1 not-first:border-t not-first:border-hairline not-first:pt-1",
                  )}
                >
                  <h3
                    id={`catalogue-${group.id}`}
                    className={
                      group.id === "blocked"
                        ? "sr-only"
                        : "px-2 pt-2 pb-1 text-body-compact text-muted-foreground"
                    }
                  >
                    {labels[group.id]}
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
          <span>{template.label}</span>
          {reason ? <span className="text-muted-foreground">{reason}</span> : null}
        </span>
      </button>
    </li>
  );
}

/**
 * An item's fields as the panel's own step (design review 2026-12-10, c9): the list gives
 * way to the form, headed by the way back and the item's name. The order stays in view and
 * live on the left: every answer goes into the draft as it is given (owner, 2026-11-27,
 * why it is not a dialog). Mandatory gaps never hold back Done (`VAR-06`).
 */
export function OrderItemForm({
  label,
  block,
  gaps,
  context,
  today,
  attempt,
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
  onChange: (block: ItemBlock) => void;
  onRemove?: () => void;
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
    const field = boxRef.current?.querySelector<HTMLElement>(`[data-gap="${firstGap}"]`);
    field
      ?.querySelector<HTMLElement>(
        ':is(input, button, [role=combobox], [tabindex]:not([tabindex="-1"]))',
      )
      ?.focus({ preventScroll: true });
    /* The whole field, so the line saying what is missing is not under the form's foot. */
    field?.scrollIntoView({ block: "center" });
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
      <div className="flex min-h-14 shrink-0 items-center gap-1 border-b border-hairline pr-4 pl-1 md:pr-6 md:pl-3">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t("orderItems_backToItems")}
          onClick={onDone}
        >
          <ArrowLeftIcon aria-hidden />
        </Button>
        <h2
          ref={headRef}
          tabIndex={-1}
          className="min-w-0 flex-1 scroll-mt-20 text-body-compact font-semibold break-words outline-none lg:scroll-mt-0"
        >
          {label}
        </h2>
        <GapCaption gaps={gaps.length} />
      </div>
      {/* A refused send rings and marks each field still to answer, under itself (owner,
          2026-11-27: "I needed to hunt for it"); a repeat shakes the form. */}
      <div className="min-h-0 flex-1 overflow-x-clip px-4 py-6 md:px-6 lg:overflow-y-auto">
        <div className={STAGE_SLIDE.forward}>
          <StatusFieldControl attempt={refused ? attempt : 0}>
            <div
              ref={boxRef}
              role="group"
              aria-label={label}
              className="flex min-w-0 flex-col gap-6"
            >
              <OrderItemFields
                block={block}
                context={context}
                today={today}
                disabled={false}
                missing={refused ? gaps : []}
                attempt={attempt}
                onValue={(key, value) => onChange(setItemValue(block, key, value, context))}
                onRecipients={(recipients) =>
                  onChange(setItemRecipients(block, recipients, context))
                }
              />
              {block.type === "mark-evidence" || block.type === "mark-witness" ? (
                <p className="text-body-compact text-muted-foreground">
                  {t("numberingDialog_givenWhenSigned")}
                </p>
              ) : null}
            </div>
          </StatusFieldControl>
        </div>
      </div>
      {/* At the panel's foot, in the same place whatever the item asks (owner, 2026-12-30). */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-hairline px-4 py-3 md:px-6">
        {onRemove ? (
          <Button
            type="button"
            variant="destructive-ghost"
            className="-ml-4 font-normal"
            onClick={onRemove}
          >
            {t("orderItems_remove")}
          </Button>
        ) : (
          <span />
        )}
        <Button type="button" variant="outline" onClick={onDone}>
          {t("orderItems_done")}
        </Button>
      </div>
    </div>
  );
}
