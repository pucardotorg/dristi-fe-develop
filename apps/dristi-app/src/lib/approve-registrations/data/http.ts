/**
 * Registration-approval repository against the DRISTI backend. Engineering owns this file.
 *
 * Maps the dristi_requests approval endpoints to `ApproveRegistrationsRepository`.
 * Backend shapes are translated here; the domain types in `lib/employee/approve-registrations`
 * never carry backend field names.
 *
 *   listPendingRegistrations   GET  /dristi-requests/approvals/
 *                                   (defaults to status=pending)
 *                              + GET /dristi-requests/approvals/{id}/ per item
 *                                   (to get the nested request with name, number, photo)
 *   listDecidedRegistrations   GET  /dristi-requests/approvals/?status=approved|rejected
 *                              + GET /dristi-requests/approvals/{id}/ per item
 *   approveRegistration        POST /dristi-requests/approvals/{id}/decide/
 *                                   body: { decision: "approved" }
 *   rejectRegistration         POST /dristi-requests/approvals/{id}/decide/
 *                                   body: { decision: "rejected", comments: "..." }
 *
 * The list endpoint returns minimal rows (approval id, request UUID, status). The detail
 * endpoint returns the full nested request (name, bar registration id, photo URL, etc.).
 * Fetching details in parallel keeps latency low; there is no batch endpoint yet.
 *
 * Limitation: rejection history from earlier rounds is not available through the approvals
 * API — `GET /dristi-requests/approvals/{id}/` embeds `RequestSerializer` which does not
 * include the full approval trail. Resubmitted requests arrive with `requestKind: "resubmission"`
 * but `rejections: []`. See docs/product/open-questions.md.
 */

import { api, API_BASE_PATH, type Page } from "@/lib/api";
import type {
  DecidedRegistration,
  RegistrationOutcome,
  RegistrationRequest,
} from "@/lib/employee/approve-registrations";

import type { ApproveRegistrationsRepository } from "./repository";

const REGISTRATION_TYPE_CODES = new Set(["ADVOCATE_REGISTRATION", "CLERK_REGISTRATION"]);

/**
 * The backend embeds absolute download URLs (http://localhost:8000/api/v1/...).
 * The browser client calls through the Next.js proxy at /api/v1/, so the session
 * cookie lives on the app's origin, not the backend's. Strip the backend origin
 * and rewrite to the proxy path so <img> and downloads go through the proxy.
 */
function proxyUrl(raw: string): string {
  try {
    const url = new URL(raw);
    const apiPrefix = "/api/v1/";
    const idx = url.pathname.indexOf(apiPrefix);
    if (idx !== -1) return `${API_BASE_PATH}/${url.pathname.slice(idx + apiPrefix.length)}`;
  } catch {
    // not a valid URL — fall through
  }
  return raw;
}

/** Minimal row from GET /dristi-requests/approvals/ */
type ApprovalRow = {
  id?: unknown;
  status?: unknown;
};

/** Full shape from GET /dristi-requests/approvals/{id}/ */
export type ApprovalDetail = {
  id?: unknown;
  status?: unknown;
  comments?: unknown;
  decided_at?: unknown;
  request?: {
    id?: unknown;
    request_number?: unknown;
    request_type?: unknown;
    requester?: {
      name?: unknown;
      mobile_number?: unknown;
      email?: unknown;
    };
    data?: {
      name?: unknown;
      bar_registration_id?: unknown;
      clerk_registration_number?: unknown;
    };
    documents?: Array<{ download_url?: unknown; filename?: unknown; content_type?: unknown }>;
    version?: unknown;
    created_at?: unknown;
  };
};

function computeDaysWaiting(createdAt: string): number {
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.max(0, Math.floor((Date.now() - new Date(createdAt).getTime()) / msPerDay));
}

/** One approval as the queue shows it; exported for its tests. */
export function toRegistrationRequest(detail: ApprovalDetail): RegistrationRequest | null {
  const approvalId = typeof detail.id === "string" ? detail.id : null;
  if (!approvalId) return null;

  const req = detail.request;
  const requestType = typeof req?.request_type === "string" ? req.request_type : null;
  if (!requestType || !REGISTRATION_TYPE_CODES.has(requestType)) return null;

  const isAdvocate = requestType === "ADVOCATE_REGISTRATION";
  const data = req?.data;
  const requester = req?.requester;
  const createdAt = typeof req?.created_at === "string" ? req.created_at : null;
  /* The backend lists a request's documents oldest first, and a resubmission adds the
     corrected card to the same request: the last one is the card under review now, as
     the backend's own bar ID read (`users/services/bar_id.py`) takes the newest. */
  const doc = Array.isArray(req?.documents) ? req.documents.at(-1) : undefined;

  const registrationNumber = isAdvocate
    ? typeof data?.bar_registration_id === "string"
      ? data.bar_registration_id
      : ""
    : typeof data?.clerk_registration_number === "string"
      ? data.clerk_registration_number
      : "";

  return {
    id: approvalId,
    applicationNumber: typeof req?.request_number === "string" ? req.request_number : approvalId,
    fullName: typeof data?.name === "string" ? data.name : "",
    registrationNumber,
    mobile: typeof requester?.mobile_number === "string" ? requester.mobile_number : "",
    email: typeof requester?.email === "string" && requester.email ? requester.email : undefined,
    photo:
      typeof doc?.download_url === "string"
        ? {
            src: proxyUrl(doc.download_url),
            filename: typeof doc.filename === "string" ? doc.filename : "id-document",
            ...(typeof doc.content_type === "string" ? { contentType: doc.content_type } : {}),
          }
        : {
            src: "/demo/bar-id-card-not-uploaded.svg",
            filename: "bar-id-card-not-uploaded.svg",
            contentType: "image/svg+xml",
          },
    daysWaiting: createdAt ? computeDaysWaiting(createdAt) : 0,
    submittedAt: createdAt ?? undefined,
    registrantKind: isAdvocate ? "advocate" : "clerk",
    requestKind: typeof req?.version === "number" && req.version > 1 ? "resubmission" : "first",
    rejections: [],
  };
}

async function fetchDetail(approvalId: string): Promise<ApprovalDetail> {
  return api.get<ApprovalDetail>(`dristi-requests/approvals/${encodeURIComponent(approvalId)}`);
}

export class HttpApproveRegistrationsRepository implements ApproveRegistrationsRepository {
  async listPendingRegistrations(): Promise<RegistrationRequest[]> {
    const list = await api.get<Page<ApprovalRow>>("dristi-requests/approvals");
    const rows = list.results ?? [];
    const details = await Promise.all(
      rows
        .filter((r): r is ApprovalRow & { id: string } => typeof r.id === "string")
        .map((r) => fetchDetail(r.id)),
    );
    return details.flatMap((d) => {
      const req = toRegistrationRequest(d);
      return req ? [req] : [];
    });
  }

  async countPendingRegistrations(): Promise<number> {
    const list = await api.get<Page<ApprovalRow>>("dristi-requests/approvals");
    return typeof list.count === "number" ? list.count : (list.results ?? []).length;
  }

  async listDecidedRegistrations(outcome: RegistrationOutcome): Promise<DecidedRegistration[]> {
    const list = await api.get<Page<ApprovalRow>>("dristi-requests/approvals", {
      query: { status: outcome },
    });
    const rows = list.results ?? [];
    const details = await Promise.all(
      rows
        .filter((r): r is ApprovalRow & { id: string } => typeof r.id === "string")
        .map((r) => fetchDetail(r.id)),
    );
    return details.flatMap((d): DecidedRegistration[] => {
      const req = toRegistrationRequest(d);
      if (!req) return [];
      const decidedAt = typeof d.decided_at === "string" ? d.decided_at : undefined;
      return [
        {
          request: req,
          outcome,
          daysAgo: 0,
          decidedAt,
          reason:
            outcome === "rejected" && typeof d.comments === "string" && d.comments.trim()
              ? d.comments.trim()
              : undefined,
        },
      ];
    });
  }

  async approveRegistration(id: string): Promise<void> {
    await api.post(`dristi-requests/approvals/${encodeURIComponent(id)}/decide`, {
      decision: "approved",
    });
  }

  async rejectRegistration(id: string, reason: string): Promise<void> {
    await api.post(`dristi-requests/approvals/${encodeURIComponent(id)}/decide`, {
      decision: "rejected",
      comments: reason,
    });
  }
}
