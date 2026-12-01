"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

import { Spinner } from "@/components/ui/spinner";
import { useFiling } from "@/lib/filing/store";

/**
 * `/filings/<id>` on its own: go on to the step the filer was last on. The cases list
 * links here because only the draft knows that step.
 */
export function ResumeDraft() {
  const t = useTranslations();
  const router = useRouter();
  const { draft, hrefFor } = useFiling();
  const target = hrefFor(draft.lastStep);

  React.useEffect(() => {
    router.replace(target);
  }, [router, target]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-1 items-center justify-center py-16 text-body-compact text-muted-foreground"
    >
      <Spinner className="mr-2 size-4" />
      {t("draftFrame_openingYourDraft")}
    </div>
  );
}
