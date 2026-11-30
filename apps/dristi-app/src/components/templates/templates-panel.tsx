"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { SearchIcon, Trash2Icon } from "lucide-react";

import {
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PAGE_SIZE, type HearingsPageSize } from "@/lib/employee/hearings";
import { bracketsIn, detailField } from "@/lib/filing/detail-fields";
import { deleteTemplate, loadTemplates } from "@/lib/templates/store";
import { searchTemplates, templatePreview, templatesIn } from "@/lib/templates/templates";
import type { Template, TemplatePlace } from "@/lib/templates/types";
import { useTemplates } from "@/lib/templates/use-templates";
import { cn } from "@/lib/utils";

import { CASE_TYPE_LABEL, PLACE_COPY } from "./template-copy";
import { TemplateEditorSheet } from "./template-editor-sheet";

export type TemplatesPanelProps = {
  /** The places this person uses templates in, one tab each, in this order. */
  places: readonly TemplatePlace[];
  /** The tab it opens on. */
  initialPlace?: TemplatePlace;
  /** In an order or a statement: put a template from this place into the text. */
  insert?: { place: TemplatePlace; onInsert: (template: Template) => void };
  /**
   * Where the list sits, and where its “New … template” goes: beside the section's name in
   * a Settings card's header, or beside the window's title (owner, 30 Nov 2026).
   */
  frame: (body: React.ReactNode, newButton: React.ReactNode) => React.ReactNode;
};

/**
 * Templates, one list for every place they are used (templates PRD v2.8): a tab per
 * place, a table, the list footer, and an editor in a side panel. The same component in
 * Settings › Templates and in the order screen's Templates window, so there is one front
 * end with two doors (SHC-05, 20 Nov review).
 */
export function TemplatesPanel({ places, initialPlace, insert, frame }: TemplatesPanelProps) {
  const t = useTranslations();
  const { status, templates, saveFailed } = useTemplates();
  const [place, setPlace] = React.useState<TemplatePlace>(initialPlace ?? places[0]);
  const [query, setQuery] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState<HearingsPageSize>(PAGE_SIZE);
  /* The editor: a template being changed, "new", or closed. */
  const [editing, setEditing] = React.useState<Template | "new" | null>(null);
  const [editorKey, setEditorKey] = React.useState(0);
  const [deleting, setDeleting] = React.useState<Template | null>(null);
  const copy = PLACE_COPY[place];

  /* Search sits above the tabs, so it looks in every place (owner, 30 Nov 2026); each tab
     then shows, and counts, its own matches. */
  const searching = query.trim() !== "";
  const matchesIn = (value: TemplatePlace) => searchTemplates(templatesIn(templates, value), query);
  const matches = matchesIn(place);
  const elsewhere = places.filter((value) => value !== place && matchesIn(value).length > 0);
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
      {t(copy.newButton)}
    </Button>
  );

  /* Search first; it looks in every tab. */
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

      <Tabs
        value={place}
        onValueChange={(value) => {
          setPlace(value as TemplatePlace);
          setPage(1);
        }}
      >
        <div className="overflow-x-auto border-b border-hairline">
          <TabsList
            variant="line"
            aria-label={t("templates_whereUsed")}
            className="h-10 w-max min-w-full justify-start rounded-none"
          >
            {places.map((value) => (
              <TabsTrigger
                key={value}
                value={value}
                className="h-10 flex-none gap-2 text-body-compact"
              >
                {t(PLACE_COPY[value].tab)}
                <span className="text-muted-foreground tabular-nums">
                  {(searching ? matchesIn(value) : templatesIn(templates, value)).length}
                </span>
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
      </Tabs>

      <p className="text-caption text-muted-foreground">
        {t.rich(copy.hint, { kbd: (chunks) => <kbd className="font-mono">{chunks}</kbd> })}
      </p>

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

          {rows.length === 0 ? (
            <div className="flex flex-wrap items-center gap-3 py-6">
              <p className="text-body-compact text-muted-foreground">
                {searching ? t("templates_noMatch", { query: query.trim() }) : t(copy.empty)}
              </p>
              {/* The search found some under another tab: say where, and go there. */}
              {searching
                ? elsewhere.map((value) => (
                    <Button
                      key={value}
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setPlace(value);
                        setPage(1);
                      }}
                    >
                      {t("templates_seeMatchesIn", {
                        count: matchesIn(value).length,
                        place: t(PLACE_COPY[value].tab),
                      })}
                    </Button>
                  ))
                : null}
            </div>
          ) : (
            <div className="relative w-full overflow-x-auto">
              <Table className="w-full border-separate border-spacing-0 text-body-compact">
                <TableHeader>
                  <TableRow className={TABLE_HEAD_ROW}>
                    <TableHead className={TABLE_HEAD}>{t("templates_name")}</TableHead>
                    <TableHead className={cn(TABLE_HEAD, "w-40")}>
                      {t("templates_caseType")}
                    </TableHead>
                    {place === "additional-details" ? (
                      <TableHead className={cn(TABLE_HEAD, "w-36")}>
                        {t("templates_variables")}
                      </TableHead>
                    ) : null}
                    <TableHead className={cn(TABLE_HEAD, "w-px")}>
                      <span className="sr-only">{t("templates_actions")}</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className={tableBodyClass()}>
                  {rows.map((template) => (
                    /* The row opens the editor; its name is the keyboard's way in. */
                    <TableRow
                      key={template.id}
                      className={cn(tableRowClass(), "cursor-pointer")}
                      onClick={() => open(template)}
                    >
                      <TableCell className={cn(TABLE_CELL, "w-full max-w-0")}>
                        <div className="flex min-w-0 flex-col gap-0.5">
                          <span className="flex flex-wrap items-center gap-2">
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
                          <span className="truncate text-caption text-muted-foreground">
                            {templatePreview(template.html)}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className={TABLE_CELL}>
                        <span className="whitespace-nowrap text-caption text-muted-foreground">
                          {t(CASE_TYPE_LABEL[template.caseType])}
                        </span>
                      </TableCell>
                      {place === "additional-details" ? (
                        <TableCell className={TABLE_CELL}>
                          <VariableCount html={template.html} />
                        </TableCell>
                      ) : null}
                      <TableCell className={TABLE_CELL}>
                        <div
                          className="flex items-center justify-end gap-2"
                          onClick={(event) => event.stopPropagation()}
                        >
                          {insert && insert.place === place ? (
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
              id={`templates-${place}-page-size`}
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
        <TemplateEditorSheet
          key={editorKey}
          open
          onOpenChange={(next) => {
            if (!next) setEditing(null);
          }}
          place={place}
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

/** How many of a template's `[names]` are e-filing fields, as a plain number. */
function VariableCount({ html }: { html: string }) {
  const count = bracketsIn(html).filter((name) => detailField(name)).length;
  return <span className="text-caption text-muted-foreground tabular-nums">{count}</span>;
}
