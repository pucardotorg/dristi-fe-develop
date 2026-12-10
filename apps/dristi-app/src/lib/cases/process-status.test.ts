import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  channelStatusLabel,
  processGroups,
  type ProcessChannel,
  type ProcessRound,
} from "./process-status";

const police: ProcessChannel = {
  type: "Police (RPAD)",
  destination: "Punalur police station",
  status: "sent",
  statusOn: "3 July 2026",
};

describe("processGroups", () => {
  it("gives a round with two process types one group per type, in the round's order", () => {
    const round: ProcessRound = {
      id: "r3",
      processes: ["Proclamation", "Attachment"],
      channels: [
        { ...police, process: "Attachment", remarks: "attachment" },
        { ...police, process: "Proclamation", remarks: "proclamation" },
      ],
    };
    const groups = processGroups(round);
    assert.deepEqual(
      groups.map((group) => [group.type, group.channels.map((channel) => channel.remarks)]),
      [
        ["Proclamation", ["proclamation"]],
        ["Attachment", ["attachment"]],
      ],
    );
  });

  it("puts processes with no type of their own under the round's only type", () => {
    const round: ProcessRound = { id: "r1", processes: ["Summons"], channels: [police, police] };
    const groups = processGroups(round);
    assert.equal(groups.length, 1);
    assert.equal(groups[0].type, "Summons");
    assert.equal(groups[0].channels.length, 2);
  });

  it("leaves out a type that has no process under it", () => {
    const round: ProcessRound = {
      id: "r2",
      processes: ["Proclamation", "Attachment"],
      channels: [{ ...police, process: "Proclamation" }],
    };
    assert.deepEqual(
      processGroups(round).map((group) => group.type),
      ["Proclamation"],
    );
  });
});

describe("channelStatusLabel", () => {
  it("uses process.md's words", () => {
    assert.equal(channelStatusLabel("pending-steps", "Summons"), "Pending steps");
    assert.equal(channelStatusLabel("delivered", "Summons"), "Delivered");
    assert.equal(channelStatusLabel("not-delivered", "Notice"), "Not delivered");
  });

  it("says Executed and Not executed for warrant, proclamation and attachment", () => {
    assert.equal(channelStatusLabel("delivered", "Warrant"), "Executed");
    assert.equal(channelStatusLabel("not-delivered", "Proclamation"), "Not executed");
    assert.equal(channelStatusLabel("sent", "Attachment"), "Sent");
  });
});
