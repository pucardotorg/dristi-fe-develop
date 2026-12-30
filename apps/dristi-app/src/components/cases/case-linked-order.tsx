"use client";

import { useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { OrderRecordDialog } from "@/components/cases/order-record-dialog";
import { useLinkOpener } from "@/components/cases/use-link-opener";
import { findPublishedOrder } from "@/lib/cases/orders";
import type { CaseRecord } from "@/lib/cases/types";

/**
 * `?order=` opens one order over whichever tab the link was on (`orderHref`),
 * so closing it leaves the reader where they were, as `?hearing=` does. Mounted
 * once for the whole case page; the Orders tab reads the same parameter for its
 * own rows, so it is skipped there.
 */
export function CaseLinkedOrder({ record, skip }: { record: CaseRecord; skip: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const orderId = searchParams.get("order");
  const order = useMemo(
    () => (orderId === null || skip ? null : findPublishedOrder(record, orderId)),
    [record, orderId, skip],
  );
  const opener = useLinkOpener(order ? order.id : null);

  return (
    <OrderRecordDialog
      order={order}
      returnFocusRef={opener}
      onOpenChange={(open) => {
        if (open) return;
        const next = new URLSearchParams(searchParams);
        next.delete("order");
        const query = next.toString();
        router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
      }}
    />
  );
}
