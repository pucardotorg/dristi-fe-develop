import { PAGE_BACK_ROW } from "@/components/shell/page-back-button";
import { derivedAccessPeople } from "@/lib/access/derived";
import { canSubmitDocuments, caseNumberHistory } from "@/lib/cases/header";
import { viewerAccess } from "@/lib/cases/viewer";
import { partiesLabel, type CaseRecord } from "@/lib/cases/types";

import { CaseHeaderActions } from "./case-header-actions";
import { CaseFlags } from "./case-identity";
import { CaseBackButton, CaseHeaderSubline, CaseNumberLine } from "./case-header-parts";
import { useTranslations } from "next-intl";

/**
 * Page chrome for a case file, shared by every tab: which case this is, and
 * what can be done to it. Nothing else.
 *
 * Stage and counsel used to sit here in a row of facts under the title. They
 * moved to Overview (owner and lead designer, Nov 30): the row took the top
 * of every tab, so the Case File viewer and long registers scrolled inside a
 * short window, and on Overview, the tab those facts belong to, it repeated
 * what the page was already about.
 *
 * It scrolls away with the page; only the section tabs under it stay pinned
 * (lead designer, Dec 7), so a long register or the Case File viewer gets the
 * header's height back once the reader is into the case.
 *
 * Not a Card. Unbordered, with the actions holding the far end, the row
 * spans the width because something sits at both edges; the tab list's own
 * rule closes it.
 *
 * The next posting is deliberately not here. It reads as one fact with the
 * sitting it came out of, so Overview's Hearings card holds both halves.
 */
export function CaseHeader({
  record,
  hideLongPendingFlag = false,
  orderHref,
}: {
  record: CaseRecord;
  /** The court's order screen for this case (`CaseHeaderActions`). */
  orderHref?: string;
  /** Set when the case detail link was reached from the long pending
   *  register — that register already established the flag, so the
   *  header doesn't need to repeat it. */
  hideLongPendingFlag?: boolean;
}) {
  const t = useTranslations();
  const numberHistory = caseNumberHistory(record);
  const hasParties = record.parties.complainant.length > 0 && record.parties.accused.length > 0;
  const title = hasParties ? partiesLabel(record) : record.caseNumber;

  return (
    <header className="flex flex-col gap-4">
      {/* Identity and actions share the top row, so the actions anchor the far
          end without costing the header a row of their own. */}
      {/* Centred on the number-and-title block, so the actions sit on the plane
          between the two lines rather than hanging off the number (owner, Sept 18). */}
      <div className="flex min-w-0 flex-col gap-3 md:pointer-fine:flex-row md:landscape:flex-row md:pointer-fine:items-center md:landscape:items-center md:pointer-fine:justify-between md:landscape:justify-between">
        {/* The way back in its own column, on the title's line. The case
            number sits UNDER the title (owner, Sept 21): the parties are what
            the person looks for, the number confirms it. */}
        <div className={PAGE_BACK_ROW}>
          <CaseBackButton />
          <div className="flex min-w-0 flex-col gap-1">
            <span className="flex flex-wrap items-center gap-2">
              <h1 className="text-title font-semibold">{title}</h1>
              {hideLongPendingFlag ? null : <CaseFlags record={record} />}
            </span>
            {/* Without parties the title already *is* the number. Only the latest
                number shows (DET-01); the older ones sit behind the icon. */}
            {/* The number at 16px, up from 14px, in its grey (PM and owner,
                Dec 17): the PM found it too small beside the name; 20px in full
                ink read too loud. The name keeps 24px and the bolder weight. */}
            <CaseHeaderSubline record={record}>
              {hasParties ? (
                <div className="flex min-h-6 items-center">
                  <CaseNumberLine
                    caseNumber={record.caseNumber}
                    history={numberHistory}
                    className="text-body"
                  />
                </div>
              ) : (
                <p className="text-body-compact text-muted-foreground">
                  {t("caseHeader_partiesNotYetRecorded")}
                </p>
              )}
            </CaseHeaderSubline>
          </div>
        </div>

        <CaseHeaderActions
          record={record}
          accessCase={{
            id: record.id,
            title,
            caseNumber: record.caseNumber,
            caseType: record.caseType,
            court: record.court,
            nextHearing: record.nextHearing?.on ?? "—",
          }}
          disposed={Boolean(record.disposal)}
          canSubmitDocuments={canSubmitDocuments(record)}
          shareReadOnly={viewerAccess(record).kind === "office"}
          shareExtraPeople={derivedAccessPeople(record)}
          orderHref={orderHref}
        />
      </div>
    </header>
  );
}
