"use client";

/**
 * Templates and shortcuts, a section of Settings (fix list A8): one simple list of the texts
 * a filer can start "Any additional details" from. Settings is its only home, so there is
 * one front end to keep; the filing box and bulk filing link here
 * (`TEMPLATES_SETTINGS_HREF`). Each row shows the template's first words and the case
 * details it fills in; Edit opens it in a panel on the right (`details-format-sheet.tsx`).
 * Kept in this browser (`lib/filing/details-formats.ts`).
 *
 * Advocates have no `/` shortcuts yet, so the list holds templates only; a shortcut's `/`
 * name joins the panel when typing one is built.
 */

import * as React from "react";
import { SearchIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { DetailsFormatSheet, type FormatEditing } from "@/components/filing/details-format-sheet";
import { SettingsCard } from "@/components/settings/settings-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import {
  formatFieldNames,
  formatPreview,
  newFormatId,
  readDetailsFormats,
  searchFormats,
  serverDetailsFormats,
  subscribeToDetailsFormats,
  type DetailsFormat,
} from "@/lib/filing/details-formats";

/** How many case details a row names before "+N more". */
const FIELDS_SHOWN = 4;

export function TemplatesSection() {
  const t = useTranslations();
  const formats = React.useSyncExternalStore(
    subscribeToDetailsFormats,
    readDetailsFormats,
    serverDetailsFormats,
  );
  const [query, setQuery] = React.useState("");
  const [editing, setEditing] = React.useState<FormatEditing | null>(null);
  const shown = searchFormats(formats, query);

  return (
    <>
      {/* New template sits beside the search, at the top of the list, so it stays in reach
          as the list grows; every other Settings card keeps its action at the bottom right
          (owner, 2026-11-28). */}
      <SettingsCard sectionTitle>
        <div className="flex flex-wrap items-center gap-3 pb-4">
          {formats.length > 0 ? (
            <InputGroup className="min-w-0 flex-1 basis-64">
              <InputGroupAddon>
                <SearchIcon aria-hidden />
              </InputGroupAddon>
              <InputGroupInput
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t("detailsFormatConfig_searchTemplates")}
                aria-label={t("detailsFormatConfig_searchTemplates")}
              />
            </InputGroup>
          ) : null}
          <div className="ml-auto">
            <Button
              type="button"
              onClick={() =>
                setEditing({
                  format: { id: newFormatId(), name: "", html: "", mappings: {} },
                  isNew: true,
                })
              }
            >
              {t("detailsFormatConfig_newTemplate")}
            </Button>
          </div>
        </div>
        {formats.length === 0 ? (
          <p className="py-2 text-body-compact text-muted-foreground">
            {t("detailsFormatConfig_noTemplatesYet")}
          </p>
        ) : shown.length === 0 ? (
          <p className="py-2 text-body-compact text-muted-foreground">
            {t("detailsFormatConfig_noTemplatesMatch", { query: query.trim() })}
          </p>
        ) : (
          shown.map((format) => (
            <FormatRow
              key={format.id}
              format={format}
              onEdit={() => setEditing({ format, isNew: false })}
            />
          ))
        )}
      </SettingsCard>

      <DetailsFormatSheet
        editing={editing}
        onClose={() => setEditing(null)}
        onDuplicate={(format) =>
          setEditing({
            format: {
              ...format,
              id: newFormatId(),
              name: t("detailsFormatConfig_copyOfName", { name: format.name }),
              isDefault: false,
            },
            isNew: true,
          })
        }
      />
    </>
  );
}

function FormatRow({ format, onEdit }: { format: DetailsFormat; onEdit: () => void }) {
  const t = useTranslations();
  const name = format.name || t("detailsFormatConfig_untitled");
  const fields = formatFieldNames(format);
  const preview = formatPreview(format);
  return (
    <div className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-body font-medium">{name}</span>
          {format.isDefault ? (
            <Badge variant="secondary">{t("detailsFormatConfig_default")}</Badge>
          ) : null}
        </div>
        {preview ? (
          <p className="line-clamp-2 text-body-compact text-muted-foreground">{preview}</p>
        ) : null}
        {fields.length > 0 ? (
          <ul
            className="flex flex-wrap gap-1.5"
            aria-label={t("detailsFormatConfig_caseDetailsFilledIn")}
          >
            {fields.slice(0, FIELDS_SHOWN).map((field) => (
              <li key={field}>
                <Badge variant="outline">{field}</Badge>
              </li>
            ))}
            {fields.length > FIELDS_SHOWN ? (
              <li>
                <Badge variant="outline">
                  {t("detailsFormatConfig_moreCount", {
                    count: String(fields.length - FIELDS_SHOWN),
                  })}
                </Badge>
              </li>
            ) : null}
          </ul>
        ) : null}
      </div>
      <Button
        type="button"
        variant="outline"
        className="self-start"
        onClick={onEdit}
        aria-label={t("detailsFormatConfig_editName", { name })}
      >
        {t("detailsFormatConfig_edit")}
      </Button>
    </div>
  );
}
