"use client";

import * as React from "react";
import {
  ArrowLeftIcon,
  CheckIcon,
  ChevronRightIcon,
  FileTextIcon,
  LinkIcon,
  Maximize2Icon,
  PanelRightCloseIcon,
  UnlinkIcon,
  UnplugIcon,
  XIcon,
} from "lucide-react";

import { DocumentPlaceholderPage } from "@/components/cases/document-placeholder-page";
import { PdfViewer, parsePdfSrc } from "@/components/cases/pdf-viewer";
import { OrderDataFlags } from "@/components/employee/order-data-flags";
import { StatusLine } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  caseFilePdfSrc,
  fileNumberLabel,
  isCaseFileFolder,
  type CaseFileNode,
} from "@/lib/cases/case-file";
import { flattenDocuments } from "@/lib/cases/case-file-places";
import { CaseFileTreeContext, useCaseFileTree } from "@/lib/cases/use-case-file-tree";
import { canLinkToOrder } from "@/lib/employee/order-links";
import { IS_SANDBOX } from "@/lib/data/source";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";

type DocumentRow = {
  /** The place in the case file: a document can be in several (CFL-04). */
  id: string;
  /** The document, which is what an order links to. */
  documentId: string;
  /** The case file's outline number ("5.1"), as its own index shows it. */
  outline?: string;
  label: string;
  node?: CaseFileNode;
  /** §1.1: an order can be linked to it (`order-links.ts`). */
  linkable: boolean;
};

/**
 * The case file beside the order — the order screen's right-hand panel.
 *
 * **Case file**: the case file's own index (`useCaseFileTree`, the tree the case's Case file
 * section reads, numbered and ordered as that section is — `case-file.md` §2),
 * searchable. A document in a §1.1 category can be **linked to the order**
 * (`order-links.ts`); a link is to the document, wherever it is shown. A document
 * opens in the panel itself, in the case file's place, with Link in its header, Back
 * to the list (owner, 2026-10-15), and Full view, which lifts the same paper into a
 * pop-up over the order (owner, 2026-10-16).
 *
 * **Case history**: the court's own case history, when the screen gives one.
 *
 * **Data flags** (`ORD-15`): named, not yet defined.
 *
 * **Preview**: the order as it prints, when the screen gives it (order screen v6).
 *
 * The panel puts itself away from its own tab row (`onCollapse`). An order of a type that
 * carries no links (a Roznama) shows no link controls and no linked list.
 */
export function OrderCasePanel({
  className,
  caseId,
  links,
  onLinksChange,
  disabled,
  historyContent,
  dataFlagsContent,
  previewContent,
  onCollapse,
  linksOff = false,
  linksOffNote,
}: {
  /** Why there is no Link (a Roznama), said once where the linked list would be. */
  linksOffNote?: string;
  className?: string;
  /** The case whose case file this is. */
  caseId: string;
  /** The order as it prints — shows the Preview tab. */
  previewContent?: React.ReactNode;
  /** Puts the panel away; shows the button at the tab row's end. */
  onCollapse?: () => void;
  /** The order carries no links (a Roznama): no Link, no linked list. */
  linksOff?: boolean;
  links: readonly string[];
  onLinksChange: (links: string[]) => void;
  disabled: boolean;
  /** The court's own case history — shows the tab. */
  historyContent?: React.ReactNode;
  /** The Data flags tab's content; without it the tab says there is nothing yet. */
  dataFlagsContent?: React.ReactNode;
}) {
  const t = useTranslations();
  const [tab, setTab] = React.useState("case-file");
  const [query, setQuery] = React.useState("");
  const caseFile = useCaseFileTree(caseId);
  const tree = caseFile.tree;
  /* Which sections are open: any holding a paper already linked, once the tree has come. */
  const [openSections, setOpenSections] = React.useState<Set<string>>(() => new Set());
  const [seeded, setSeeded] = React.useState(false);
  if (!seeded && tree.length > 0) {
    setSeeded(true);
    setOpenSections(
      new Set(
        tree
          .filter((node) =>
            flattenDocuments([node]).some((place) => links.includes(place.documentId ?? "")),
          )
          .map((node) => node.id),
      ),
    );
  }
  const [viewing, setViewing] = React.useState<DocumentRow | null>(null);
  const searchId = React.useId();
  const listRef = React.useRef<HTMLDivElement>(null);
  const viewerHeadRef = React.useRef<HTMLHeadingElement>(null);
  /* The row a paper was opened from, inline, so Back puts focus where it was. */
  const [opener, setOpener] = React.useState<string | null>(null);
  const returning = React.useRef(false);
  const inline = viewing !== null;
  /* The paper lifted into a pop-up over the order (Full view). Closing it lands back
     on the paper in the panel, where it was lifted from. */
  const [popped, setPopped] = React.useState(false);

  React.useEffect(() => {
    if (inline) {
      viewerHeadRef.current?.focus();
    } else if (returning.current) {
      returning.current = false;
      const target =
        (opener &&
          listRef.current?.querySelector<HTMLElement>(`[data-opens="${CSS.escape(opener)}"]`)) ||
        listRef.current?.querySelector<HTMLElement>("input[type='search']");
      target?.focus();
    }
  }, [inline, opener]);

  function closeInline() {
    returning.current = true;
    setPopped(false);
    setViewing(null);
  }

  const sections = React.useMemo(
    () =>
      tree.map((node) => {
        const rows = flattenDocuments([node]).map((place): DocumentRow => ({
          id: place.id,
          documentId: place.documentId ?? place.id,
          outline: place.number,
          label: place.label,
          linkable: canLinkToOrder(place),
          node: place,
        }));
        return {
          id: node.id,
          outline: node.number,
          label: node.label,
          /* A section that is one document of its own name is that document's row. */
          single: !isCaseFileFolder(node) && rows.length === 1,
          rows,
        };
      }),
    [tree],
  );

  const allRows = sections.flatMap((section) => section.rows);
  const linkedIds = links;
  /* One row per linked document, from its first place. */
  const linkedRows = linkedIds
    .map((id) => allRows.find((row) => row.documentId === id))
    .filter((row): row is DocumentRow => row !== undefined);

  const needle = query.trim().toLowerCase();
  const shown = sections
    .map((section) => ({
      ...section,
      rows: section.rows.filter(
        (row) => !needle || `${row.label} ${section.label}`.toLowerCase().includes(needle),
      ),
    }))
    .filter((section) => section.rows.length > 0);

  function toggle(id: string) {
    onLinksChange(links.includes(id) ? links.filter((entry) => entry !== id) : [...links, id]);
  }

  /** `from` names the row it was opened from (its `data-opens`), for Back. */
  function open(row: DocumentRow, from: string) {
    setOpener(from);
    setViewing(row);
  }

  return (
    <Card
      id="order-case-file"
      variant="raised"
      className={cn("min-w-0 flex-col gap-0 overflow-hidden py-0", className)}
    >
      <CaseFileTreeContext.Provider value={caseFile}>
        <Tabs value={tab} onValueChange={setTab} className="flex min-h-0 flex-1 flex-col gap-0">
          {/* The product's line tabs (case peek, Approve registrations): left-aligned on
            their own rule, the active mark landing on it. Here the strip is the panel's
            head, so it takes the head's height and its rule lines up with the heads either
            side; the header button already names the panel. */}
          <div className="flex h-14 shrink-0 items-center border-b border-hairline pr-2 pl-1">
            <TabsList
              variant="line"
              aria-label={t("orderCasePanel_besideTheOrder")}
              className="h-14 min-w-0 flex-1 justify-start overflow-x-auto rounded-none p-0 group-data-horizontal/tabs:h-14"
            >
              <TabsTrigger value="case-file" className="h-full flex-none text-body-compact">
                {t("orderCasePanel_caseFile")}
              </TabsTrigger>
              {historyContent ? (
                <TabsTrigger value="history" className="h-full flex-none text-body-compact">
                  {t("orderCasePanel_caseHistory")}
                </TabsTrigger>
              ) : null}
              <TabsTrigger value="data-flags" className="h-full flex-none text-body-compact">
                {t("orderCasePanel_dataFlags")}
              </TabsTrigger>
              {previewContent ? (
                <TabsTrigger value="preview" className="h-full flex-none text-body-compact">
                  {t("orderCasePanel_preview")}
                </TabsTrigger>
              ) : null}
            </TabsList>
            {onCollapse ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("orderCasePanel_hideThePanel")}
                aria-controls="order-case-file"
                title={t("orderCasePanel_hideThePanel")}
                className="shrink-0 text-muted-foreground hover:text-foreground"
                onClick={onCollapse}
              >
                <PanelRightCloseIcon aria-hidden />
              </Button>
            ) : null}
          </div>

          <TabsContent
            value="case-file"
            className={cn(
              "flex min-h-0 flex-1 flex-col p-4",
              inline ? "gap-3" : "gap-4 overflow-y-auto",
            )}
          >
            {inline && viewing ? (
              /* The paper in the case file's place: Back to the list, its name, Link,
               and the page filling the rest — scrolling on its own. Escape is Back. */
              <div
                className="flex min-h-0 flex-1 flex-col gap-3"
                onKeyDown={(event) => {
                  if (event.key === "Escape" && !event.defaultPrevented) {
                    event.preventDefault();
                    closeInline();
                  }
                }}
              >
                <div className="flex min-w-0 items-center justify-between gap-2">
                  <Button type="button" variant="ghost" className="-ml-3" onClick={closeInline}>
                    <ArrowLeftIcon data-icon="inline-start" aria-hidden />
                    {t("orderCasePanel_caseFile")}
                  </Button>
                  <div className="flex min-w-0 items-center gap-2">
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={t("orderCasePanel_fullViewOfLabel", {
                              label: viewing.label,
                            })}
                            onClick={() => setPopped(true)}
                          >
                            <Maximize2Icon aria-hidden />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>{t("orderCasePanel_fullView")}</TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                    {disabled || linksOff || !viewing.linkable ? null : (
                      <Button
                        type="button"
                        variant="outline"
                        aria-pressed={links.includes(viewing.documentId)}
                        className={cn(
                          links.includes(viewing.documentId) &&
                            "text-success-ink hover:text-success-ink",
                        )}
                        onClick={() => toggle(viewing.documentId)}
                      >
                        {links.includes(viewing.documentId) ? (
                          <CheckIcon data-icon="inline-start" aria-hidden />
                        ) : (
                          <LinkIcon data-icon="inline-start" aria-hidden />
                        )}
                        {links.includes(viewing.documentId)
                          ? t("orderCasePanel_linkedToTheOrder")
                          : t("orderCasePanel_linkToTheOrder")}
                      </Button>
                    )}
                  </div>
                </div>
                <h3
                  ref={viewerHeadRef}
                  tabIndex={-1}
                  className="min-w-0 text-body font-semibold break-words focus-visible:outline-none"
                >
                  <OutlineNumber number={viewing.outline} />
                  {viewing.label}
                </h3>
                {viewing.node && caseFilePdfSrc(viewing.node) ? (
                  <CaseDocument
                    key={viewing.id}
                    src={caseFilePdfSrc(viewing.node) ?? ""}
                    title={viewing.label}
                  />
                ) : (
                  <p className="text-body-compact text-muted-foreground">
                    {t("orderCasePanel_thisPaperHasNoCopyIn")}
                  </p>
                )}
              </div>
            ) : caseFile.status !== "ready" ? (
              <PanelStatus status={caseFile.status} />
            ) : (
              <div ref={listRef} className="contents">
                <div className="flex min-w-0 flex-col gap-1">
                  <Label htmlFor={searchId} className="sr-only">
                    {t("orderCasePanel_searchTheCaseFile")}
                  </Label>
                  <Input
                    id={searchId}
                    type="search"
                    placeholder={t("orderCasePanel_searchTheCaseFile")}
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                  />
                </div>

                {needle ? null : linksOff ? (
                  linksOffNote ? (
                    <p className="px-1 text-body-compact text-muted-foreground">{linksOffNote}</p>
                  ) : null
                ) : linkedRows.length === 0 ? (
                  <p className="px-1 text-body-compact text-muted-foreground">
                    {t("orderCasePanel_noDocumentsLinked")}
                  </p>
                ) : (
                  <section
                    aria-labelledby={`${searchId}-linked`}
                    className="flex min-w-0 flex-col gap-1 rounded-lg border border-hairline bg-surface-sunken p-2"
                  >
                    <div className="flex min-h-8 items-center justify-between gap-2 pr-3 pl-2">
                      <h3 id={`${searchId}-linked`} className="text-body-compact font-semibold">
                        {t("orderCasePanel_linkedToThisOrder")}
                      </h3>
                      <span className="text-body-compact tabular-nums text-muted-foreground">
                        {linkedRows.length}
                      </span>
                    </div>
                    {/* The list rows' grammar in the well: one hover per row, the name
                      shortening before anything else does, and the unlink held to one edge. */}
                    <ul className="flex min-w-0 flex-col">
                      {linkedRows.map((row) => {
                        return (
                          <li
                            key={row.id}
                            className="group/row flex min-w-0 items-center gap-2 rounded-md pr-1 transition-colors hover:bg-accent has-focus-visible:bg-accent"
                          >
                            <button
                              type="button"
                              data-opens={`linked:${row.id}`}
                              onClick={() => open(row, `linked:${row.id}`)}
                              className="flex min-h-10 min-w-0 flex-1 items-center rounded-md px-2 text-left text-body-compact font-medium focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                            >
                              <span className="truncate">{row.label}</span>
                            </button>
                            {disabled ? null : (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                aria-label={t("orderCasePanel_unlinkLabel", { label: row.label })}
                                className="relative shrink-0 text-muted-foreground after:absolute after:-inset-1 after:content-[''] group-hover/row:text-foreground hover:bg-accent-strong"
                                onClick={() => toggle(row.documentId)}
                              >
                                <XIcon aria-hidden />
                              </Button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                )}

                {shown.length === 0 ? (
                  <p className="text-body-compact text-muted-foreground">
                    {t("orderCasePanel_nothingInTheCaseFileMatches", { trim: query.trim() })}
                  </p>
                ) : (
                  /* The case file as folders (owner, 2026-10-13): a section is one quiet row
               — its name and how many papers it holds — that opens to show them, hung
               from a guide line under its chevron like the index's steps. Shut, the
               fourteen sections read as a short list of names; open, a paper can never
               be mistaken for its section. Applications, and any section holding a
               linked paper, start open; a search opens what it finds. A section that is
               a single paper of its own name is simply that paper's row, with a page
               glyph in the chevron's column so every row of the list starts alike. */
                  /* Pulled out by a row's padding, so the glyphs start on the search
               field's left edge and the counts and Link end on its right. */
                  <div className="-mx-2 flex min-w-0 flex-col gap-0.5">
                    {shown.map((section) => {
                      const expanded = Boolean(needle) || openSections.has(section.id);
                      if (section.single) {
                        const row = section.rows[0];
                        return (
                          <ul
                            key={section.id}
                            aria-label={section.label}
                            className="flex min-w-0 flex-col"
                          >
                            <DocumentLine
                              row={row}
                              icon={
                                <FileTextIcon
                                  aria-hidden
                                  className="size-4 shrink-0 text-muted-foreground"
                                />
                              }
                              linked={linkedIds.includes(row.documentId)}
                              disabled={disabled || linksOff || !row.linkable}
                              onOpen={() => open(row, `list:${row.id}`)}
                              opens={`list:${row.id}`}
                              onToggle={() => toggle(row.documentId)}
                            />
                          </ul>
                        );
                      }
                      return (
                        <section
                          key={section.id}
                          aria-labelledby={`${searchId}-${section.id}`}
                          className="flex min-w-0 flex-col"
                        >
                          <h3 id={`${searchId}-${section.id}`} className="min-w-0">
                            <button
                              type="button"
                              aria-expanded={expanded}
                              onClick={() =>
                                setOpenSections((current) => {
                                  const next = new Set(current);
                                  if (next.has(section.id)) next.delete(section.id);
                                  else next.add(section.id);
                                  return next;
                                })
                              }
                              className="flex min-h-10 w-full min-w-0 items-center gap-2 rounded-lg px-2 text-left text-body-compact transition-colors hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                            >
                              <ChevronRightIcon
                                aria-hidden
                                className={cn(
                                  "size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none",
                                  expanded && "rotate-90",
                                )}
                              />
                              <span className="min-w-0 flex-1 truncate font-medium">
                                <OutlineNumber number={section.outline} />
                                {section.label}
                              </span>
                              <span className="shrink-0 text-muted-foreground tabular-nums">
                                {section.rows.length}
                              </span>
                            </button>
                          </h3>
                          {expanded ? (
                            /* The guide line runs from under the chevron's centre. */
                            <ul className="relative ml-4 flex min-w-0 flex-col pl-2 before:absolute before:inset-y-1 before:left-0 before:w-px before:bg-hairline">
                              {section.rows.map((row) => (
                                <DocumentLine
                                  key={row.id}
                                  row={row}
                                  linked={linkedIds.includes(row.documentId)}
                                  disabled={disabled || linksOff || !row.linkable}
                                  onOpen={() => open(row, `list:${row.id}`)}
                                  opens={`list:${row.id}`}
                                  onToggle={() => toggle(row.documentId)}
                                />
                              ))}
                            </ul>
                          ) : null}
                        </section>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </TabsContent>

          {historyContent ? (
            /* A column, so an order opened in the tab can fill it (`OrderCaseHistory`). */
            <TabsContent
              value="history"
              className="flex min-h-0 flex-1 flex-col overflow-y-auto p-4"
            >
              {historyContent}
            </TabsContent>
          ) : null}
          <TabsContent value="data-flags" className="min-h-0 flex-1 overflow-y-auto p-4">
            {dataFlagsContent ?? <OrderDataFlags />}
          </TabsContent>
          {previewContent ? (
            <TabsContent
              value="preview"
              className="min-h-0 flex-1 overflow-y-auto bg-surface-sunken p-4"
            >
              {previewContent}
            </TabsContent>
          ) : null}
        </Tabs>
      </CaseFileTreeContext.Provider>

      <Dialog
        open={viewing !== null && popped}
        onOpenChange={(next) => {
          if (!next) setPopped(false);
        }}
      >
        <DialogContent className="flex h-[85dvh] flex-col gap-4 sm:max-w-5xl">
          <DialogHeader className="flex-row items-start justify-between gap-4 pr-12">
            <div className="flex min-w-0 flex-col gap-1">
              <DialogTitle className="text-title-s font-semibold">{viewing?.label}</DialogTitle>
              <DialogDescription>{t("orderCasePanel_fromTheCaseFile")}</DialogDescription>
            </div>
            {viewing && !disabled && !linksOff && viewing.linkable ? (
              <Button
                type="button"
                variant={links.includes(viewing.documentId) ? "outline" : "default"}
                aria-pressed={links.includes(viewing.documentId)}
                onClick={() => toggle(viewing.documentId)}
              >
                {links.includes(viewing.documentId) ? (
                  <CheckIcon data-icon="inline-start" aria-hidden />
                ) : (
                  <LinkIcon data-icon="inline-start" aria-hidden />
                )}
                {links.includes(viewing.documentId)
                  ? t("orderCasePanel_linkedToTheOrder")
                  : t("orderCasePanel_linkToTheOrder")}
              </Button>
            ) : null}
          </DialogHeader>
          {/* The app's own PDF surface, as on the case file itself — not the browser's
              viewer in an iframe. */}
          {viewing?.node && caseFilePdfSrc(viewing.node) ? (
            <CaseDocument
              key={viewing.id}
              src={caseFilePdfSrc(viewing.node) ?? ""}
              title={viewing.label}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </Card>
  );
}

/** A leaf with a page is one document inside its section's compiled file. */
function CaseDocument({ src, title }: { src: string; title: string }) {
  if (IS_SANDBOX) return <DocumentPlaceholderPage title={title} className="min-h-0 flex-1" />;
  const { url, page } = parsePdfSrc(src);
  return (
    <PdfViewer
      src={url}
      title={title}
      pages={page ? { from: page, to: page } : undefined}
      className="min-h-0 flex-1"
    />
  );
}

/**
 * One paper in the case file's list, always the same shape however long its words: the
 * name on one line, shortening rather than wrapping (the full text is the row's
 * tooltip).
 * One hover covers the row. Link is not drawn at rest, so thirty papers do not carry
 * thirty buttons — a quiet link glyph marks the papers that can be linked (order screen
 * v6), and the case's own orders carry none and the words keep the row's full width: on hover or keyboard focus it
 * comes in over the row's end, on the row's own fill, with no box of its own; on a touch
 * screen it always stands at the end. A linked paper keeps its tick. A paper that is a
 * section of its own carries a glyph (`icon`) in the chevron's column.
 */
function DocumentLine({
  row,
  icon,
  linked,
  disabled,
  onOpen,
  onToggle,
  opens,
}: {
  row: DocumentRow;
  icon?: React.ReactNode;
  linked: boolean;
  disabled: boolean;
  onOpen: () => void;
  onToggle: () => void;
  /** Names the open button, so focus can come back to it from the inline viewer. */
  opens: string;
}) {
  const t = useTranslations();
  return (
    <li className="group/row relative flex min-w-0 items-center gap-1 rounded-lg transition-colors hover:bg-accent has-focus-visible:bg-accent">
      <button
        type="button"
        data-opens={opens}
        onClick={onOpen}
        title={row.label}
        className="flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-lg py-2 pr-2 pl-2 text-left text-body-compact focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        {icon}
        <span className={cn("min-w-0 flex-1 truncate", icon && "font-medium")}>
          <OutlineNumber number={row.outline} />
          {row.label}
        </span>
      </button>
      {linked ? (
        disabled ? (
          <span className="inline-flex h-9 shrink-0 items-center gap-1 px-2 text-body-compact font-medium text-success-ink">
            <CheckIcon className="size-4" aria-hidden />
            {t("orderCasePanel_linked")}
          </span>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-pressed
            aria-label={t("orderCasePanel_unlinkLabelFromTheOrder", { label: row.label })}
            className="relative shrink-0 px-2 text-body-compact font-medium text-success-ink after:absolute after:-inset-1 after:content-[''] hover:bg-accent-strong hover:text-foreground"
            onClick={onToggle}
          >
            {/* Linked at rest; on the row's hover or focus, what a press does. */}
            <span className="inline-flex items-center gap-1.5 group-hover/row:hidden group-has-focus-visible/row:hidden">
              <CheckIcon className="size-4" aria-hidden />
              {t("orderCasePanel_linked")}
            </span>
            <span className="hidden items-center gap-1.5 group-hover/row:inline-flex group-has-focus-visible/row:inline-flex">
              <UnlinkIcon className="size-4" aria-hidden />
              {t("orderCasePanel_unlink")}
            </span>
          </Button>
        )
      ) : disabled ? null : (
        <>
          <LinkIcon
            aria-hidden
            className="mr-3 size-4 shrink-0 text-muted-foreground transition-opacity group-hover/row:opacity-0 group-has-focus-visible/row:opacity-0 [@media(hover:none)]:hidden"
          />
          {/* Over the row's end, fading in from the row's fill so a shortened name runs
              under it rather than stopping short of it. */}
          <div
            className={cn(
              "pointer-events-none absolute inset-y-0 right-0 flex items-center rounded-r-lg bg-linear-to-l from-accent from-75% to-transparent pl-6 opacity-0 transition-opacity",
              "group-hover/row:pointer-events-auto group-hover/row:opacity-100 has-focus-visible:pointer-events-auto has-focus-visible:opacity-100",
              "[@media(hover:none)]:pointer-events-auto [@media(hover:none)]:static [@media(hover:none)]:bg-none [@media(hover:none)]:pl-0 [@media(hover:none)]:opacity-100",
            )}
          >
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-pressed={false}
              aria-label={t("orderCasePanel_linkLabelToTheOrder", { label: row.label })}
              className="px-2 text-body-compact font-medium hover:bg-accent-strong"
              onClick={onToggle}
            >
              <LinkIcon data-icon="inline-start" aria-hidden />
              {t("orderCasePanel_link")}
            </Button>
          </div>
        </>
      )}
    </li>
  );
}

/** The case file index's number before a name, so a paper here reads as it does on the
 *  case's own Case file and in the docket page path (CF-03). */
function OutlineNumber({ number }: { number?: string }) {
  if (!number) return null;
  return (
    <span className="mr-2 font-normal tabular-nums text-muted-foreground">
      {fileNumberLabel(number)}
    </span>
  );
}

/** The case file before it has come; not connected is a known state, not a failure. */
function PanelStatus({ status }: { status: "loading" | "not-connected" | "error" }) {
  const t = useTranslations();
  if (status === "loading") {
    return (
      <p role="status" className="flex items-center gap-2 text-body-compact text-muted-foreground">
        <Spinner aria-hidden />
        {t("casesCaseFile_loadingCaseFile")}
      </p>
    );
  }
  if (status === "not-connected") {
    return (
      <StatusLine tone="neutral" icon={UnplugIcon} still>
        {t("casesCaseFile_caseFileIsntConnectedYet")}
      </StatusLine>
    );
  }
  return (
    <StatusLine tone="error" still title={t("casesCaseFile_caseFileCouldNotBeLoaded")}>
      {t("casesCaseFile_refreshThePageToTryAgain")}
    </StatusLine>
  );
}
