import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  loadSuite,
  prepareWorkspace,
  runValidators,
} from "../src/eval-suite.js";

describe("cc-harness eval suite", () => {
  it("loads a manifest with runnable cases", async () => {
    const suite = await loadSuite();

    assert.equal(suite.name, "cc-harness-evals");
    assert.ok(suite.cases.length >= 6);
    assert.ok(suite.cases.every((testCase) => testCase.id && testCase.fixture));
  });

  it("prepares an isolated workspace without mutating fixtures", async () => {
    const suite = await loadSuite();
    const testCase = suite.cases.find((candidate) => candidate.id === "scaffold-fresh-standard");
    const workspace = await prepareWorkspace(testCase, {
      runId: "unit-test",
      reset: true,
    });

    assert.match(workspace, /runs\/unit-test\/scaffold-fresh-standard\/workspace$/);
  });

  it("runs deterministic validators for the seeded sample output", async () => {
    const suite = await loadSuite();
    const testCase = suite.cases.find((candidate) => candidate.id === "scaffold-fresh-standard");
    const result = await runValidators(testCase, {
      workspace: "fixtures/seeded-outputs/scaffold-fresh-standard",
    });

    assert.equal(result.status, "pass");
    assert.ok(result.checks.length >= 3);
  });
});
