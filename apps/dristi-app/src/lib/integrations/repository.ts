/**
 * Where the integrations' status comes from. Sample data matching the Kerala Services
 * Status dashboard as shown on 25 Nov 2026 (Email down); a real feed replaces this file
 * without touching the screens.
 */

import type { IntegrationStatus } from "./status";

const CHECKED_AT = "2026-11-25T01:00:00+05:30";

const SAMPLE: readonly IntegrationStatus[] = [
  { id: "email", state: "down", checkedAt: CHECKED_AT },
  { id: "e-payment", state: "operational", checkedAt: CHECKED_AT },
  { id: "e-sign", state: "operational", checkedAt: CHECKED_AT },
  { id: "icops", state: "operational", checkedAt: CHECKED_AT },
  { id: "sms", state: "operational", checkedAt: CHECKED_AT },
];

export function readIntegrationStatus(): readonly IntegrationStatus[] {
  return SAMPLE;
}
