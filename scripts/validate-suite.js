#!/usr/bin/env node
import { access } from "node:fs/promises";
import path from "node:path";

import { loadSuite, repoRoot } from "../src/eval-suite.js";

const root = repoRoot();
const suite = await loadSuite();
const failures = [];
const seen = new Set();

for (const testCase of suite.cases) {
  if (seen.has(testCase.id)) {
    failures.push(`duplicate case id: ${testCase.id}`);
  }
  seen.add(testCase.id);

  for (const candidatePath of [testCase.fixture, testCase.seeded_output].filter(Boolean)) {
    try {
      await access(path.resolve(root, candidatePath));
    } catch {
      failures.push(`${testCase.id} references missing path: ${candidatePath}`);
    }
  }

  if (!Array.isArray(testCase.validators) || testCase.validators.length === 0) {
    failures.push(`${testCase.id} has no validators`);
  }
}

if (failures.length > 0) {
  for (const failure of failures) {
    console.error(`ERROR: ${failure}`);
  }
  process.exit(1);
}

console.log(`OK: validated ${suite.cases.length} cases`);
