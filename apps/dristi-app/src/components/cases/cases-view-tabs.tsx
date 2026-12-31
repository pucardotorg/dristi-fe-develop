"use client";

import { useTranslations } from "next-intl";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { CasesView } from "@/lib/cases/query";
import { cn } from "@/lib/utils";

import { STRIP_LIST, STRIP_ROW, STRIP_TRIGGER } from "./case-section-tabs";

type CasesViewTabsProps = {
  view: CasesView;
  counts: Record<CasesView, number>;
  onChange: (view: CasesView) => void;
  /** The list under the strip, shown as the selected tab's panel. */
  children: React.ReactNode;
  /** On the strip only, so a side panel can move it as it moves the header above. */
  stripClassName?: string;
  /** On the whole tabs element: the Cases page makes it the list's measured container. */
  className?: string;
  ref?: React.Ref<HTMLDivElement>;
};

/* `as const` keeps each label a known message key, so the catalog types check it. */
const VIEWS = [
  { value: "active", label: "casesViewTabs_activeCasesCount" },
  { value: "disposed", label: "casesViewTabs_disposedCasesCount" },
] as const satisfies readonly { value: CasesView; label: string }[];

function isCasesView(value: string): value is CasesView {
  return VIEWS.some((view) => view.value === value);
}

/**
 * Active and Disposed cases, as the case page's own section strip: the same row,
 * gutter and triggers, so it reads as tabs because it is the tab row the reader
 * already knows. Each count follows search and Bookmarked, so a name that belongs to
 * a disposed case as well says so before the tab is opened (tracker row 300).
 */
export function CasesViewTabs({
  view,
  counts,
  onChange,
  children,
  stripClassName,
  className,
  ref,
}: CasesViewTabsProps) {
  const t = useTranslations();
  return (
    <Tabs
      value={view}
      onValueChange={(value) => {
        if (isCasesView(value)) onChange(value);
      }}
      ref={ref}
      className={cn("flex min-w-0 flex-col gap-6", className)}
    >
      <div className={cn(STRIP_ROW, stripClassName)}>
        <TabsList variant="line" aria-label={t("casesViewTabs_whichCases")} className={STRIP_LIST}>
          {VIEWS.map((item) => (
            <TabsTrigger
              key={item.value}
              value={item.value}
              // Under `md` (phones, an iPad mini held upright at 744) the two tabs
              // share the row, so neither sits small in a wide empty line; wider
              // screens, upright iPad Air and Pro included, keep the case page's
              // own widths (owner, Nov 30).
              className={cn(STRIP_TRIGGER, "flex-1 md:flex-none")}
            >
              {/* One message with the count in it (localization rule 4); the tag
                  keeps the count lighter than the name, as on the people tabs. */}
              {t.rich(item.label, {
                count: counts[item.value],
                n: (chunks) => <span className="font-normal tabular-nums">{chunks}</span>,
              })}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      {/* One panel per tab so each trigger names the panel it controls; only the
          selected one holds the list. */}
      {VIEWS.map((item) => (
        <TabsContent key={item.value} value={item.value} className="outline-none">
          {item.value === view ? children : null}
        </TabsContent>
      ))}
    </Tabs>
  );
}
