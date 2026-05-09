# Eval Methodology

`cc-harness-evals` treats a harness as a recoverable working environment. The
suite therefore checks three layers:

1. **Structure:** required documents, directories, links, and case contracts.
2. **Content:** project-specific signals, no fabricated roadmap claims, and
   clear workflow entrypoints.
3. **Usefulness:** downstream cases can rely on generated docs, memory, plans,
   and gates to continue work.

The first release focuses on deterministic validators. Future agent-in-loop
cases should reuse the same case files and append transcript, diff, and tool
call evidence into run records.

## Run Record Contract

Each run should leave:

- `workspace/`: disposable copy of the fixture or seeded output
- `score.json`: machine-readable validator result
- `report.md`: human-readable summary
- optional `transcript.jsonl`: agent transcript when an agent-in-loop adapter is
  used
- optional `diff.patch`: generated diff against the fixture baseline

## Scoring

Validators return pass/fail checks. The runner aggregates them into:

- `pass`: every check passed
- `fail`: at least one required check failed

Additional weighted scoring can be added without changing the case contract.
