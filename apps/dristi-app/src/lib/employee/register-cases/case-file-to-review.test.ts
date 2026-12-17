import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { caseBundleFor, caseFileGroups } from "../case-review";

import { registrationCaseFileToReview } from "./case-file-to-review";
import type { RegistrationCaseFile } from "./types";

/** The group titles the backend sends, numbered records and whole sections alike. */
const TITLES = [
  "Complainant 1",
  "Complainant 2",
  "Cheque 1",
  "Notice 1",
  "Jurisdiction and limitation",
  "Prayer",
  "Witness 1",
  "Affidavit",
  "Something new",
];

const CASE_FILE: RegistrationCaseFile = {
  sections: [
    {
      id: "s",
      title: "Section",
      groups: TITLES.map((title, index) => ({
        id: `s-group-${index}`,
        title,
        fields: [{ id: "f", label: "A backend label", value: "" }],
      })),
    },
  ],
  bundle: [
    { id: "", name: "Complaint", no: 1, generated: true, page: 1 },
    { id: "", name: "Affidavit", no: 2, generated: true, page: 4 },
    { id: "doc-1", name: "Cheque", no: 3 },
    { id: "", name: "Unreadable", no: 4 },
  ],
};

describe("registrationCaseFileToReview", () => {
  const review = registrationCaseFileToReview(CASE_FILE);
  const groups = caseFileGroups(review);

  it("keys every group uniquely and keeps the backend's title", () => {
    assert.equal(new Set(groups.map((group) => group.key)).size, TITLES.length);
    assert.deepEqual(groups.map((group) => group.title).sort(), [...TITLES].sort());
  });

  it("files notice and jurisdiction groups in the case file's order", () => {
    assert.deepEqual(
      groups.map((group) => group.title),
      [
        "Complainant 1",
        "Complainant 2",
        "Cheque 1",
        "Notice 1",
        "Jurisdiction and limitation",
        "Prayer",
        "Affidavit",
        "Something new",
        "Witness 1",
      ],
    );
  });

  it("leaves an empty field without a value", () => {
    assert.deepEqual(groups[0]?.facts, [{ term: "A backend label", value: undefined }]);
  });

  it("keeps the generated documents and their pages beside the uploads", () => {
    assert.deepEqual(
      caseBundleFor(review).docs.map((doc) => [doc.key, doc.page]),
      [
        ["generated-1", 1],
        ["generated-2", 4],
        ["doc-1", undefined],
      ],
    );
  });
});

describe("documents sharing a name", () => {
  const titles = (names: string[], cited: [string, string][]) =>
    caseBundleFor(
      registrationCaseFileToReview({
        sections: [
          {
            id: "s",
            title: "Section",
            groups: cited.map(([title, sourceDocumentId]) => ({
              id: title,
              title,
              fields: [{ id: "f", label: "Full name", value: "", sourceDocumentId }],
            })),
          },
        ],
        bundle: names.map((name, index) => ({ id: `doc-${index}`, name, no: index + 1 })),
      }),
    ).docs.map((doc) => doc.title);

  it("names the group each was read into", () => {
    assert.deepEqual(
      titles(
        ["Identity proof", "Identity proof"],
        [
          ["Complainant 1", "doc-0"],
          ["Complainant 2", "doc-1"],
        ],
      ),
      ["Identity proof — Complainant 1", "Identity proof — Complainant 2"],
    );
  });

  it("numbers them, claiming no owner, when no field cites them", () => {
    assert.deepEqual(titles(["Identity proof", "Identity proof"], [["Prayer", ""]]), [
      "Identity proof (1)",
      "Identity proof (2)",
    ]);
  });
});
