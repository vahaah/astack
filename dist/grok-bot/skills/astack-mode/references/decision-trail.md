# Decision trail

Use this format when the task or repo calls for a decision trail.
Other files point here, so do not repeat its columns elsewhere.

## Format

Use one TSV file with one row for each decision, and each cell on one line.

| Column | Value |
|---|---|
| `ts` | ISO8601 timestamp. |
| `phase` | Phase or workstream. |
| `decision` | The choice or action, in one line. |
| `why` | The reason in plain words, not the name of a principle. |
| `evidence` | Pointers only, such as a commit SHA, PR number, `file:line` or artifact path. |
| `result` | Outcome or predicate state, such as `tests green`, `reverted`, `INCONCLUSIVE` or `open`. |

A plan run writes its trail with `astack plan trail`, in the same columns.

## Append a row

Run the script at the path that `astack skill-path astack:mode scripts/log.sh` prints, with `<logfile> <phase> <decision> <why> <evidence> <result>`.
The script writes the timestamp, and the header on first use.
It removes tabs and line breaks, and quotes a cell that starts with `=`, `+`, `-` or `@`.
When you append with `printf`, handle those characters too.

Write each row in plain words, as `references/unslop.md` of `astack-write-docs` says.
Log decisions and checkpoints, not each action.
A decision is a chosen option, a unit done with its proof, a changed approach, a revert, a blocker or a corrected gate.
Write one row for each loop iteration.

One conversation is one run.
A pickup, a replacement agent or a new chat starts a new run.
When the log already has rows, give your first row the phase `start`, with this run as its evidence.
When a `start` row of another run follows your last row, give your next row the phase `start` too.
Use the phase `start` for nothing else.
Before later writes, read the last rows to find the work of another run.

Outside a plan run, keep the trail as `<task-slug>.tsv` in the store of `references/paths-and-wakeups.md`.
Commit a copy only when a reviewer needs the trail to judge large work.
Correct a row with a new row that supersedes it.
Never edit or remove a row.

## Audit the log

Before the final report, compare the rows of this run with its artifacts and check results.

The rows of this run can be in more than one stretch.
A stretch starts at a `start` row of this run, or at the first row when this run created the log.
It stops at the next `start` row of another run.
Audit each stretch of this run.

- Make sure that each row records a real action or decision.
- Make sure that each evidence pointer supports its claim.
- Add each missing option, changed approach or dropped attempt that changed the result.

## Optional review

For a requested review, share the scoped trail and evidence. Keep private session history out of the brief.
Ask for weak evidence, skipped checks and changes outside scope. Report the findings and any unavailable review.
