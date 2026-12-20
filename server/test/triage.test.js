import { test } from "node:test";
import assert from "node:assert/strict";
import { parseAssessment } from "@nagar/ai/triage/triage.js";

const sample = {
  issueDetected: true, categoryFromImage: "Road", severityFromImage: 90,
  textImageConsistency: 95, evidenceQuality: 90, manipulationRisk: 5,
  rationaleShort: "Road surface collapse blocks both lanes",
};
test("strict vision response rejects coercion and unexpected model instructions", () => {
  const parse = fields => parseAssessment(JSON.stringify({ ...sample, ...fields }), "vision");
  assert.deepEqual(parse({}), sample);
  for (const bad of [{ issueDetected: "false" }, { categoryFromImage: "unknown" },
    { evidenceQuality: 101 }, { manipulationRisk: null }, { action: "assign" }]) {
    assert.throws(() => parse(bad));
  }
});
