import Link from "next/link";
import { ChevronRightIcon } from "lucide-react";

type SettingsLinkRowProps = {
  href: string;
  title: string;
};

/** A page reached from Settings. The whole row is the link, with a chevron, as in a list. */
export function SettingsLinkRow({ href, title }: SettingsLinkRowProps) {
  return (
    <div className="py-1 first:pt-0 last:pb-0">
      <Link
        href={href}
        className="-mx-3 flex min-h-11 items-center justify-between gap-4 rounded-lg px-3 py-2 text-body-compact font-medium transition-colors outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {title}
        <ChevronRightIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      </Link>
    </div>
  );
}
