"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { ListFilterIcon, PencilIcon, SearchIcon, Trash2Icon } from "lucide-react";

import {
  TABLE_BODY_GAP,
  TABLE_CELL,
  TABLE_HEAD,
  TABLE_HEAD_ROW,
  tableBodyClass,
  tableRowClass,
} from "@/components/chrome/table-plate";
import { ListFooter } from "@/components/employee/list-footer";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PAGE_SIZE, type HearingsPageSize } from "@/lib/employee/hearings";
import { deleteTemplate, loadTemplates } from "@/lib/templates/store";
import {
  placesShown,
  searchTemplates,
  templatePreview,
  templatesInPlaces,
} from "@/lib/templates/templates";
import type { Template, TemplatePlace } from "@/lib/templates/types";
import { useTemplates } from "@/lib/templates/use-templates";
import { cn } from "@/lib/utils";

import { CASE_TYPE_LABEL, PLACE_COPY } from "./template-copy";
import { TemplateEditorDialog } from "./template-editor-dialog";

export type TemplatesPanelProps = {
  /** The places this person uses templates in, listed together in this order. */
  places: readonly TemplatePlace[];
  /** In an order or a statement: put a template from this place into the text. */
  insert?: { place: TemplatePlace; onInsert: (template: Template) => void };
  /**
   * Where the list sits, and where its “New … template” goes: beside the section's name in
   * a Settings card's header, or beside the window's title (owner, 30 Nov 2026).
   */
  frame: (body: React.ReactNode, newButton: React.ReactNode) => React.ReactNode;
};

/**
 * Templates, one list for every place they are used (templates PRD v2.8): no tabs, a
 * “Used in” column tells the places apart (Abhiram, 2026-12-01); the list footer; and the
 * editor in a centred window. The same component in Settings › Templates and in the order
 * screen's Templates window, so there is one front end with two doors (SHC-05, 20 Nov
 * review). The window lists only the place it inserts into.
 */
export function TemplatesPanel({ places, insert, frame }: TemplatesPanelProps) {
  const t = useTranslations();
  const { status, templates, saveFailed } = useTemplates();
  const [query, setQuery] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState<HearingsPageSize>(PAGE_SIZE);
  /* The editor: a template being changed, "new", or closed. */
  const [editing, setEditing] = React.useState<Template | "new" | null>(null);
  const [editorKey, setEditorKey] = React.useState(0);
  const [deleting, setDeleting] = React.useState<Template | null>(null);
  const shown = insert ? [insert.place] : places;
  /* One place: its own words (“New order template”); several: the general ones. */
  const only = shown.length === 1 ? PLACE_COPY[shown[0]] : null;

  /* Filtered from the Used in column's header (owner, 2026-12-01); nothing picked is all. */
  const [picked, setPicked] = React.useState<TemplatePlace[]>([]);
  const filtering = picked.length > 0;

  const searching = query.trim() !== "";
  const matches = searchTemplates(templatesInPlaces(templates, placesShown(shown, picked)), query);
  const pageCount = Math.max(1, Math.ceil(matches.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const start = (currentPage - 1) * pageSize;
  const rows = matches.slice(start, start + pageSize);

  function open(next: Template | "new") {
    setEditing(next);
    setEditorKey((key) => key + 1);
  }

  const newButton = (
    <Button type="button" onClick={() => open("new")} disabled={status !== "ready"}>
      {t(only ? only.newButton : "templates_newTemplate")}
    </Button>
  );

  /* Search first; it looks at names and text. */
  const searchField = (
    <InputGroup className="w-full sm:max-w-xs">
      <InputGroupAddon>
        <SearchIcon aria-hidden />
      </InputGroupAddon>
      <InputGroupInput
        type="search"
        value={query}
        placeholder={t("templates_search")}
        aria-label={t("templates_search")}
        disabled={status !== "ready"}
        onChange={(event) => {
          setQuery(event.target.value);
          setPage(1);
        }}
      />
    </InputGroup>
  );

  const body = (
    <>
      {searchField}

      {/* How a template goes in, said only where it is inserted from. */}
      {insert ? (
        <p className="text-caption text-muted-foreground">
          {t.rich(PLACE_COPY[insert.place].hint, {
            kbd: (chunks) => <kbd className="font-mono">{chunks}</kbd>,
          })}
        </p>
      ) : null}

      {status === "loading" ? (
        <div className="flex items-center gap-2 py-8 text-body-compact text-muted-foreground">
          <Spinner aria-hidden />
          {t("templates_loading")}
        </div>
      ) : status === "not-connected" ? (
        <p className="py-8 text-body-compact text-muted-foreground">
          {t("templates_notConnected")}
        </p>
      ) : status === "failed" ? (
        <div className="flex flex-wrap items-center gap-3 py-8">
          <p className="text-body-compact text-muted-foreground">{t("templates_couldNotLoad")}</p>
          <Button type="button" variant="outline" onClick={loadTemplates}>
            {t("templates_tryAgain")}
          </Button>
        </div>
      ) : (
        <>
          {saveFailed ? (
            <p className="text-body-compact text-destructive">{t("templates_couldNotSave")}</p>
          ) : null}

          {rows.length === 0 && filtering ? (
            <div className="flex flex-wrap items-center gap-3 py-6">
              <p className="text-body-compact text-muted-foreground">
                {searching
                  ? t("templates_noMatch", { query: query.trim() })
                  : t("templates_noneInPlacesPicked")}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setPicked([]);
                  setPage(1);
                }}
              >
                {t("templates_clearUsedInFilter")}
              </Button>
            </div>
          ) : rows.length === 0 ? (
            <p className="py-6 text-body-compact text-muted-foreground">
              {searching
                ? t("templates_noMatch", { query: query.trim() })
                : t(only ? only.empty : "templates_emptyAdditionalDetails")}
            </p>
          ) : (
            <div className="relative w-full overflow-x-auto">
              <Table className="w-full border-separate border-spacing-0 text-body-compact">
                <TableHeader>
                  <TableRow className={TABLE_HEAD_ROW}>
                    {/* Name narrow, the text wide enough to scan (Abhiram, 2026-12-01). */}
                    <TableHead className={cn(TABLE_HEAD, "w-56")}>{t("templates_name")}</TableHead>
                    <TableHead className={TABLE_HEAD}>{t("templates_text")}</TableHead>
                    {insert ? null : (
                      <TableHead className={cn(TABLE_HEAD, "w-40")}>
                        <UsedInFilter
                          places={shown}
                          picked={picked}
                          onChange={(next) => {
                            setPicked(next);
                            setPage(1);
                          }}
                        />
                      </TableHead>
                    )}
                    <TableHead className={cn(TABLE_HEAD, "w-40")}>
                      {t("templates_appliesTo")}
                    </TableHead>
                    <TableHead className={cn(TABLE_HEAD, "w-px")}>
                      <span className="sr-only">{t("templates_actions")}</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                {/* 8px between the header strip and the first row, so a lit first row doesn't
                    run into the header's fill (owner, 2026-12-01). */}
                <TableBody className={cn(tableBodyClass(), TABLE_BODY_GAP)}>
                  {rows.map((template) => (
                    /* The row opens the editor; its name is the keyboard's way in. */
                    <TableRow
                      key={template.id}
                      className={cn(tableRowClass(), "cursor-pointer")}
                      onClick={() => open(template)}
                    >
                      <TableCell className={cn(TABLE_CELL, "w-56 py-4 whitespace-normal")}>
                        {/* A fixed width, so long names wrap and the text column keeps the room. */}
                        <span className="flex w-48 flex-wrap items-center gap-2">
                          <button
                            type="button"
                            className="text-left text-body-compact font-medium outline-none hover:underline focus-visible:underline"
                            onClick={(event) => {
                              event.stopPropagation();
                              open(template);
                            }}
                          >
                            {template.name}
                          </button>
                          {template.starter ? (
                            <Badge variant="warning">{t("templates_starter")}</Badge>
                          ) : null}
                        </span>
                      </TableCell>
                      {/* Two lines of the text, so it scans without opening (Abhiram). Every cell
                          keeps the table plate's middle alignment, so a row's text, labels and
                          icons share one centre line (owner, 2026-12-01). */}
                      <TableCell className={cn(TABLE_CELL, "w-full max-w-0 py-4")}>
                        <span className="line-clamp-2 text-body-compact whitespace-normal text-muted-foreground">
                          {templatePreview(template.html)}
                        </span>
                      </TableCell>
                      {insert ? null : (
                        <TableCell className={cn(TABLE_CELL, "py-4")}>
                          <span className="whitespace-nowrap text-body-compact">
                            {t(PLACE_COPY[template.place].tab)}
                          </span>
                        </TableCell>
                      )}
                      <TableCell className={cn(TABLE_CELL, "py-4")}>
                        <span className="whitespace-nowrap text-body-compact">
                          {t(CASE_TYPE_LABEL[template.caseType])}
                        </span>
                      </TableCell>
                      <TableCell className={TABLE_CELL}>
                        <div
                          className="flex items-center justify-end gap-1"
                          onClick={(event) => event.stopPropagation()}
                        >
                          {insert ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              aria-label={t("templates_insertName", { name: template.name })}
                              onClick={() => insert.onInsert(template)}
                            >
                              {t("templates_insert")}
                            </Button>
                          ) : null}
                          {/* Edit said out loud; the row also opens it (Abhiram). */}
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t("templates_editName", { name: template.name })}
                            onClick={() => open(template)}
                          >
                            <PencilIcon aria-hidden />
                          </Button>
                          <Button
                            type="button"
                            variant="destructive-ghost"
                            size="icon-sm"
                            aria-label={t("templates_deleteName", { name: template.name })}
                            onClick={() => setDeleting(template)}
                          >
                            <Trash2Icon aria-hidden />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {/* Nothing to page through under one page's worth. */}
          {matches.length > PAGE_SIZE ? (
            <ListFooter
              id="templates-page-size"
              from={start + 1}
              to={start + rows.length}
              total={matches.length}
              page={currentPage}
              pageCount={pageCount}
              onPageChange={setPage}
              pageSize={pageSize}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
            />
          ) : null}
        </>
      )}
    </>
  );

  return (
    <>
      {frame(body, newButton)}

      {editing ? (
        <TemplateEditorDialog
          key={editorKey}
          open
          onOpenChange={(next) => {
            if (!next) setEditing(null);
          }}
          places={shown}
          template={editing === "new" ? undefined : editing}
          all={templates}
          onDelete={(template) => setDeleting(template)}
        />
      ) : null}

      <AlertDialog
        open={deleting !== null}
        onOpenChange={(next) => (next ? null : setDeleting(null))}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("templates_deleteQuestion", { name: deleting?.name ?? "" })}
            </AlertDialogTitle>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common_cancel")}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive-solid"
              onClick={() => {
                if (deleting) {
                  void deleteTemplate(deleting.id);
                  if (editing !== "new" && editing?.id === deleting.id) setEditing(null);
                }
                setDeleting(null);
              }}
            >
              {t("templates_delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/**
 * The Used in column's header is also its filter (owner, 2026-12-01): tick the places to
 * show. The count and the coloured icon say a filter is on, so a narrowed list never
 * passes for the whole one.
 */
function UsedInFilter({
  places,
  picked,
  onChange,
}: {
  places: readonly TemplatePlace[];
  picked: readonly TemplatePlace[];
  onChange: (next: TemplatePlace[]) => void;
}) {
  const t = useTranslations();
  const on = picked.length > 0;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-ml-3 text-body-compact font-semibold text-muted-foreground"
          aria-label={
            on
              ? t("templates_filterUsedInCount", { count: picked.length })
              : t("templates_filterUsedIn")
          }
        >
          {t("templates_usedIn")}
          {on ? (
            <Badge variant="info" className="tabular-nums">
              {picked.length}
            </Badge>
          ) : null}
          <ListFilterIcon aria-hidden className={cn(on && "text-primary")} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56">
        {places.map((place) => (
          <DropdownMenuCheckboxItem
            key={place}
            checked={picked.includes(place)}
            onSelect={(event) => event.preventDefault()}
            onCheckedChange={(checked) =>
              onChange(checked ? [...picked, place] : picked.filter((value) => value !== place))
            }
          >
            {t(PLACE_COPY[place].tab)}
          </DropdownMenuCheckboxItem>
        ))}
        {on ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => onChange([])}>
              {t("templates_clearUsedInFilter")}
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
