/**
 * The settings repository against the DRISTI backend. Engineering owns this file.
 *
 * It implements the contract (`repository.ts`) one method at a time, as the backend's
 * endpoints arrive, calling them through `@/lib/api` and translating backend shapes
 * into the app's types here, so backend naming never reaches a screen. Until a method
 * exists, calling it rejects with `NotIntegratedError` ("settings.<method> is not
 * connected to the backend yet").
 *
 *   getRegistrationDocument   GET /dristi-requests/   the signed-in person's own requests,
 *                                                     each with its documents
 */

import { api, toProxyUrl, type ApiClient, type Page } from "@/lib/api";

import type { RegistrationDocument } from "../types";
import type { SettingsRepository } from "./repository";

const REGISTRATION_TYPES = new Set(["ADVOCATE_REGISTRATION", "CLERK_REGISTRATION"]);

/** One row of `GET /dristi-requests/`, as far as Settings reads it. */
type RequestRow = {
  request_type?: unknown;
  status?: unknown;
  created_at?: unknown;
  documents?: Array<{ download_url?: unknown; content_type?: unknown; filename?: unknown }>;
};

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

/**
 * The registration whose document Settings shows: the approved one if there is one,
 * else the latest. (A resubmission keeps the same request; this covers more than one.)
 */
export function registrationRequestOf(rows: readonly RequestRow[]): RequestRow | null {
  const registrations = rows
    .filter((row) => REGISTRATION_TYPES.has(String(row.request_type)))
    .sort((a, b) => String(b.created_at ?? "").localeCompare(String(a.created_at ?? "")));
  return registrations.find((row) => row.status === "approved") ?? registrations[0] ?? null;
}

export class HttpSettingsRepository implements Partial<SettingsRepository> {
  constructor(private readonly client: ApiClient = api) {}

  async getRegistrationDocument(): Promise<RegistrationDocument | null> {
    const page = await this.client.get<Page<RequestRow>>("dristi-requests");
    const request = registrationRequestOf(Array.isArray(page?.results) ? page.results : []);
    // The bar ID. A resubmission adds its new card to the same request, and the backend
    // lists documents oldest first, so the last one is the card on file now.
    const document = Array.isArray(request?.documents) ? request.documents.at(-1) : undefined;
    const url = text(document?.download_url);
    if (!url) return null;
    return {
      url: toProxyUrl(url),
      contentType: text(document?.content_type) ?? "application/octet-stream",
      filename: text(document?.filename) ?? "bar-id",
    };
  }
}
