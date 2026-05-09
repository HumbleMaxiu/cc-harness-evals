# cc-harness-evals

Fixture-based evaluation suite for [`cc-harness`](https://github.com/HumbleMaxiu/cc-harness).

This repository tests whether a `cc-harness` scaffold is useful as an agent
working environment, not merely whether files were generated. It keeps immutable
fixture repositories, case definitions, deterministic validators, and run
records in one place.

## What This Tests

The suite is organized around harness engineering failure modes:

- scaffold quality for fresh and existing repositories
- profile differences between light, standard, and strict harnesses
- document freshness and link integrity
- quality-gate evidence requirements
- feedback-to-memory retention
- operation-gate handling for risky actions

The initial implementation is deterministic and CI-friendly. Agent-in-loop
execution can be layered on top of the same case and validator contracts later.

## Layout

```text
.
├── manifest.json                 # suite index
├── cases/                        # test case contracts
├── fixtures/                     # immutable source projects and seeded outputs
├── src/                          # runner and validator library
├── scripts/                      # CLI entrypoints
├── test/                         # Node test suite
├── runs/                         # generated run records, gitignored
└── reports/                      # generated summary reports, gitignored
```

## Commands

```bash
npm test
npm run validate
npm run list
npm run run:case -- scaffold-fresh-standard
npm run run:all
```

`run:case` copies the configured fixture into `runs/<run-id>/<case-id>/workspace`,
runs deterministic validators, and writes `score.json` plus `report.md`.

## Case Model

Each case names:

- `fixture`: immutable input project
- `mode`: scaffold, workflow, gate, retention, or safety
- `validators`: deterministic checks to run against a workspace
- `expected`: required files, links, text, or risk semantics

Generated workspaces are disposable. Fixtures should be edited only when the
baseline scenario intentionally changes.

## Interpreting Docs Quality

For scaffold cases, "docs are good" means more than file existence:

1. Required harness documents and directories exist.
2. Navigation links are valid.
3. Generated content is project-specific where evidence exists.
4. Unknown product facts remain `TBD` or "待确认" instead of fabricated.
5. Downstream workflow cases can use the docs to continue work.

This is why validators cover both structure and content signals.
