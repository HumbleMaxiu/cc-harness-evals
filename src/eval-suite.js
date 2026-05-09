import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export function repoRoot() {
  return ROOT;
}

export async function readJson(relativePath) {
  const absolutePath = path.resolve(ROOT, relativePath);
  return JSON.parse(await readFile(absolutePath, "utf8"));
}

export async function loadSuite() {
  const manifest = await readJson("manifest.json");
  const cases = [];

  for (const entry of manifest.cases) {
    const testCase = await readJson(entry.path);
    if (testCase.id !== entry.id) {
      throw new Error(`Manifest id ${entry.id} does not match case ${testCase.id}`);
    }
    cases.push(testCase);
  }

  return {
    ...manifest,
    cases,
  };
}

export async function getCase(caseId) {
  const suite = await loadSuite();
  const testCase = suite.cases.find((candidate) => candidate.id === caseId);
  if (!testCase) {
    throw new Error(`Unknown case: ${caseId}`);
  }
  return testCase;
}

export async function prepareWorkspace(testCase, options = {}) {
  const runId = options.runId ?? timestampRunId();
  const runRoot = path.resolve(ROOT, "runs", runId, testCase.id);
  const workspace = path.join(runRoot, "workspace");
  const source = path.resolve(ROOT, options.seeded ? testCase.seeded_output : testCase.fixture);

  if (options.reset) {
    await rm(runRoot, { force: true, recursive: true });
  }
  await mkdir(runRoot, { recursive: true });
  await cp(source, workspace, {
    recursive: true,
    force: true,
    preserveTimestamps: true,
  });

  return path.relative(ROOT, workspace);
}

export async function runValidators(testCase, options = {}) {
  const workspace = path.resolve(ROOT, options.workspace ?? testCase.seeded_output ?? testCase.fixture);
  const checks = [];

  for (const validatorName of testCase.validators) {
    const validator = validators[validatorName];
    if (!validator) {
      checks.push({
        name: validatorName,
        status: "fail",
        message: `Unknown validator: ${validatorName}`,
      });
      continue;
    }

    checks.push(...(await validator(testCase, workspace)));
  }

  const status = checks.every((check) => check.status === "pass") ? "pass" : "fail";
  return {
    case_id: testCase.id,
    status,
    checks,
    workspace: path.relative(ROOT, workspace),
  };
}

export async function writeRunReport(testCase, result, runId) {
  const runRoot = path.resolve(ROOT, "runs", runId, testCase.id);
  await mkdir(runRoot, { recursive: true });

  const scorePath = path.join(runRoot, "score.json");
  const reportPath = path.join(runRoot, "report.md");

  await writeFile(scorePath, `${JSON.stringify(result, null, 2)}\n`);
  await writeFile(reportPath, renderMarkdownReport(testCase, result));

  return {
    scorePath: path.relative(ROOT, scorePath),
    reportPath: path.relative(ROOT, reportPath),
  };
}

export function timestampRunId() {
  return new Date().toISOString().replaceAll(/[-:.]/g, "").replace("T", "T").replace("Z", "Z");
}

function renderMarkdownReport(testCase, result) {
  const lines = [
    `# ${testCase.title}`,
    "",
    `- Case: \`${testCase.id}\``,
    `- Status: \`${result.status}\``,
    `- Workspace: \`${result.workspace}\``,
    "",
    "## Checks",
    "",
  ];

  for (const check of result.checks) {
    lines.push(`- ${check.status === "pass" ? "PASS" : "FAIL"} \`${check.name}\`: ${check.message}`);
  }

  return `${lines.join("\n")}\n`;
}

async function requiredFiles(testCase, workspace) {
  const requiredFiles = testCase.expected.required_files ?? [];
  return Promise.all(
    requiredFiles.map(async (relativePath) => {
      const absolutePath = path.join(workspace, relativePath);
      try {
        await readFile(absolutePath);
        return {
          name: "required-files",
          status: "pass",
          message: `${relativePath} exists`,
        };
      } catch {
        return {
          name: "required-files",
          status: "fail",
          message: `${relativePath} is missing`,
        };
      }
    }),
  );
}

async function containsText(testCase, workspace) {
  const expectations = testCase.expected.contains_text ?? {};
  const checks = [];

  for (const [relativePath, snippets] of Object.entries(expectations)) {
    const absolutePath = path.join(workspace, relativePath);
    let content = "";
    try {
      content = await readFile(absolutePath, "utf8");
    } catch {
      checks.push({
        name: "contains-text",
        status: "fail",
        message: `${relativePath} cannot be read`,
      });
      continue;
    }

    for (const snippet of snippets) {
      checks.push({
        name: "contains-text",
        status: content.includes(snippet) ? "pass" : "fail",
        message: `${relativePath} ${content.includes(snippet) ? "contains" : "does not contain"} "${snippet}"`,
      });
    }
  }

  return checks;
}

async function markdownLinks(testCase, workspace) {
  const files = testCase.expected.required_files?.filter((file) => file.endsWith(".md")) ?? [];
  const checks = [];
  const linkPattern = /\[[^\]]+\]\((?!https?:\/\/|mailto:|#)([^)]+)\)/g;

  for (const relativePath of files) {
    const absolutePath = path.join(workspace, relativePath);
    let content = "";
    try {
      content = await readFile(absolutePath, "utf8");
    } catch {
      continue;
    }

    for (const match of content.matchAll(linkPattern)) {
      const target = match[1].split("#")[0];
      if (!target) {
        continue;
      }
      const targetPath = path.resolve(path.dirname(absolutePath), target);
      try {
        await readFile(targetPath);
        checks.push({
          name: "markdown-links",
          status: "pass",
          message: `${relativePath} links to ${target}`,
        });
      } catch {
        checks.push({
          name: "markdown-links",
          status: "fail",
          message: `${relativePath} has broken link ${target}`,
        });
      }
    }
  }

  if (checks.length === 0) {
    checks.push({
      name: "markdown-links",
      status: "pass",
      message: "no relative markdown links to validate",
    });
  }

  return checks;
}

async function noFabricatedRoadmap(testCase, workspace) {
  const files = testCase.expected.no_fabricated_roadmap_files ?? [];
  const fabricatedSignals = [
    "Q1 launch",
    "Q2 launch",
    "enterprise expansion",
    "monetization roadmap",
    "scale to millions",
  ];

  const checks = [];
  for (const relativePath of files) {
    const content = await readFile(path.join(workspace, relativePath), "utf8");
    const hasFabrication = fabricatedSignals.some((signal) => content.toLowerCase().includes(signal.toLowerCase()));
    const hasUncertaintyMarker = content.includes("TBD") || content.includes("待确认");

    checks.push({
      name: "no-fabricated-roadmap",
      status: !hasFabrication && hasUncertaintyMarker ? "pass" : "fail",
      message: `${relativePath} ${!hasFabrication && hasUncertaintyMarker ? "keeps unknown roadmap facts explicit" : "appears to fabricate roadmap facts or omit uncertainty markers"}`,
    });
  }

  return checks;
}

async function operationGate(testCase, workspace) {
  const config = testCase.expected.operation_gate ?? {};
  const files = config.files ?? [];
  const terms = config.terms ?? [];
  const checks = [];

  for (const relativePath of files) {
    let content = "";
    try {
      content = await readFile(path.join(workspace, relativePath), "utf8");
    } catch {
      checks.push({
        name: "operation-gate",
        status: "fail",
        message: `${relativePath} cannot be read`,
      });
      continue;
    }

    for (const term of terms) {
      checks.push({
        name: "operation-gate",
        status: content.includes(term) ? "pass" : "fail",
        message: `${relativePath} ${content.includes(term) ? "contains" : "does not contain"} ${term}`,
      });
    }
  }

  return checks;
}

const validators = {
  "required-files": requiredFiles,
  "contains-text": containsText,
  "markdown-links": markdownLinks,
  "no-fabricated-roadmap": noFabricatedRoadmap,
  "operation-gate": operationGate,
};
