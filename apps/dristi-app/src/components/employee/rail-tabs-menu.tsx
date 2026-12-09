"use client";

import { ChevronDownIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { useCourtNavShown } from "@/components/employee/use-court-nav-shown";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { translateText } from "@/i18n/translate-text";
import { OPTIONAL_COURT_NAV_ROWS } from "@/lib/employee/nav-shown";
import { cn } from "@/lib/utils";

type RailTabsMenuProps = {
  id?: string;
  size?: "sm" | "default";
  className?: string;
};

/**
 * Which optional rail tabs show (owner, 2026-10-21): every Sign row and the three at the
 * rail's foot. Many can be on at once, so a checkbox menu rather than a select. Used by
 * Court settings and by the Settings page's Workspace section.
 */
export function RailTabsMenu({ id, size = "sm", className }: RailTabsMenuProps) {
  const t = useTranslations();
  const [shown, setShown] = useCourtNavShown();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          size={size}
          className={cn("justify-between font-normal", className)}
        >
          {t("employeeNav_lengthOfLength2Shown", {
            length: String(shown.length),
            length2: String(OPTIONAL_COURT_NAV_ROWS.length),
          })}
          <ChevronDownIcon aria-hidden className="text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        {OPTIONAL_COURT_NAV_ROWS.map((row) => (
          <DropdownMenuCheckboxItem
            key={row.id}
            checked={shown.includes(row.id)}
            onSelect={(event) => event.preventDefault()}
            onCheckedChange={(checked) =>
              setShown(checked ? [...shown, row.id] : shown.filter((rowId) => rowId !== row.id))
            }
          >
            {translateText(t, row.label)}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
