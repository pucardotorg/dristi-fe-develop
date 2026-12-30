"use client";

/**
 * The e-filing fields, grouped by section and searchable — the list a filer inserts from
 * in "Any additional details", and the list Configurations maps a format's variables to.
 */

import * as React from "react";
import { BracesIcon } from "lucide-react";

import { DETAIL_FIELD_GROUPS, type DetailField } from "@/lib/filing/detail-fields";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useTranslations } from "next-intl";
import { translateText } from "@/i18n/translate-text";

export function DetailFieldMenu({
  onPick,
  describe,
  label = "detailFieldMenu_insertField",
}: {
  onPick: (field: DetailField) => void;
  /** A second line under each field — its value in this filing, or its section. */
  describe: (field: DetailField) => string;
  label?: string;
}) {
  const t = useTranslations();
  const [open, setOpen] = React.useState(false);

  return (
    // Modal, so the list scrolls inside a window: a dialog's scroll lock otherwise eats
    // the wheel on this portaled list (stakeholder review A12, 9 Dec 2026).
    <Popover open={open} onOpenChange={setOpen} modal>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          // Keep the caret in the text box, so the field lands where it was.
          onMouseDown={(e) => e.preventDefault()}
        >
          <BracesIcon data-icon="inline-start" aria-hidden />
          {translateText(t, label)}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <Command>
          <CommandInput placeholder={t("detailFieldMenu_searchFields")} />
          <CommandList className="max-h-80">
            <CommandEmpty>{t("detailFieldMenu_noFieldByThatName")}</CommandEmpty>
            {DETAIL_FIELD_GROUPS.map((group, index) => (
              <React.Fragment key={group.label}>
                {/* A hairline between sections, so each group reads as its own block. */}
                {index > 0 ? <CommandSeparator /> : null}
                <CommandGroup heading={translateText(t, group.label)}>
                  {group.fields.map((field) => (
                    <CommandItem
                      key={field.name}
                      value={field.name}
                      onSelect={() => {
                        onPick(field);
                        setOpen(false);
                      }}
                    >
                      {/* The two lines stack inside a block of their own: stacking the item
                        itself also stacked the DS item's hidden check icon, an empty third
                        row under every field (owner, 9 Dec 2026). */}
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="text-body-compact text-foreground">{field.name}</span>
                        <span className="truncate text-caption text-muted-foreground">
                          {describe(field)}
                        </span>
                      </span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </React.Fragment>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
