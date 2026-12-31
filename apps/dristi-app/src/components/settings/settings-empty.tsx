import Image from "next/image";

import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";

type SettingsEmptyProps = {
  /** What is missing, as a fact: "No reports sent". */
  title: string;
};

/**
 * A list in a Settings card with nothing in it yet: the card-stack illustration over a
 * one-line title, in an inset panel (owner, 2026-11-25). No explanation and no button of
 * its own: the card's foot holds the action that fills the list.
 */
export function SettingsEmpty({ title }: SettingsEmptyProps) {
  return (
    <Empty className="min-h-56 gap-3 border border-dashed border-hairline bg-muted/50 py-8">
      <EmptyHeader>
        <EmptyMedia className="mb-0">
          <Image src="/illustrations/case-document-stack.png" alt="" width={88} height={88} />
        </EmptyMedia>
        <EmptyTitle className="text-body-compact font-medium text-muted-foreground">
          {title}
        </EmptyTitle>
      </EmptyHeader>
    </Empty>
  );
}
