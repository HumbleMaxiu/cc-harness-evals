#!/usr/bin/env node
import { getCase, prepareWorkspace, runValidators, timestampRunId, writeRunReport } from "../src/eval-suite.js";

const caseId = process.argv[2];
if (!caseId) {
  console.error("Usage: npm run run:case -- <case-id>");
  process.exit(1);
}

const runId = process.env.RUN_ID ?? timestampRunId();
const testCase = await getCase(caseId);
const workspace = await prepareWorkspace(testCase, {
  runId,
  reset: true,
  seeded: Boolean(testCase.seeded_output),
});
const result = await runValidators(testCase, { workspace });
const report = await writeRunReport(testCase, result, runId);

console.log(JSON.stringify({ runId, result, report }, null, 2));
process.exit(result.status === "pass" ? 0 : 1);
