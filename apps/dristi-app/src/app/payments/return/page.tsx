import type { Metadata } from "next";
import { Suspense } from "react";

import { PaymentReturnScreen } from "@/components/payments/payment-return-screen";

export const metadata: Metadata = { title: "Payment" };

/**
 * `/payments/return` — where the backend sends the browser back after the payment gateway
 * (`PAYMENT_UI_REDIRECT_URL`), with `payment_id` and `status` in the query. The query is
 * read on the client, so the page needs a Suspense boundary to be prerendered.
 */
export default function Page() {
  return (
    <Suspense fallback={null}>
      <PaymentReturnScreen />
    </Suspense>
  );
}
