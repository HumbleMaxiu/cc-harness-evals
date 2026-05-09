#!/usr/bin/env node
import { loadSuite } from "../src/eval-suite.js";

const suite = await loadSuite();
for (const testCase of suite.cases) {
  console.log(`${testCase.id}\t${testCase.mode}\t${testCase.title}`);
}
