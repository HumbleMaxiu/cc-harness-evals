#!/usr/bin/env node
import { loadSuite, prepareWorkspace, runValidators, timestampRunId, writeRunReport } from "../src/eval-suite.js";

const runId = process.env.RUN_ID ?? timestampRunId();
const suite = await loadSuite();
const results = [];

for (const testCase of suite.cases) {
  const workspace = await prepareWorkspace(testCase, {
    runId,
    reset: true,
    seeded: Boolean(testCase.seeded_output),
  });
  const result = await runValidators(testCase, { workspace });
  await writeRunReport(testCase, result, runId);
  results.push(result);
}

const status = results.every((result) => result.status === "pass") ? "pass" : "fail";
console.log(JSON.stringify({ runId, status, results }, null, 2));
process.exit(status === "pass" ? 0 : 1);
