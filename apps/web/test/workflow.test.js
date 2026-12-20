import test from "node:test";
import assert from "node:assert/strict";
import { mapBackendStatusToLegacy } from "../src/utils/workflow.js";
import { Statuses } from "../src/utils/enums.js";

test("client distinguishes rejected, awaiting rating and completed reports", () => {
  for (const state of ["Open", "Assigned", "InProgress"]) {
    assert.equal(mapBackendStatusToLegacy(state), Statuses.inProgress);
  }
  assert.equal(mapBackendStatusToLegacy("Rejected"), Statuses.rejected);
  assert.equal(mapBackendStatusToLegacy("Resolved"), Statuses.pending_rating);
  assert.equal(mapBackendStatusToLegacy("Resolved", 4), Statuses.solved);
  assert.equal(mapBackendStatusToLegacy("Closed"), Statuses.solved);
});
