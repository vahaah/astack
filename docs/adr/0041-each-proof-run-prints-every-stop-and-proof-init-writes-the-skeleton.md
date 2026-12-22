# 0041. Each proof run prints every stop that it can find, and proof init writes an unfinished skeleton

Status: Accepted
Date: 2026-12-22
Ticket: none
Supersedes: none
Amends: 0014 D3 and 0015 D9

## Context

`astack check proof` returned at its first stop, and no command wrote a manifest.
One fixture with several faults needed 7 stopped runs.

## Decisions

### D1. A run prints each stop that it can find before the first model run

The order is schema, base, domain, category, controls, rung and model.
The first line gives the verdict stage and the exit code. A model run still stops at its first failure.

### D2. A check runs only when each manifest section that it reads has no schema stop

A broken section reads as empty text, and a check on empty text can repeat the fault or never end.
So one fault gives no second stop that only repeats it.

### D3. proof init writes only derived values

The derived values are the base, the changed paths, the glossary and matrix paths, and one registry model.
Each judgment field stays empty, so the skeleton never passes the gate.

### D4. proof init deletes each unedited manifest that the manifest base holds

ADR 0016 D4 asks for that delete.
An edited manifest, an existing manifest or a second manifest of the change stops the command, and it writes nothing.

## Domain and effects

Terms. Change manifest, Manifest base

None. The rules live in the links of the proof contract, and this record adds no aggregate.

## Consequences

- Easier: one run shows the independent faults of a manifest.
- Harder: each new check names the manifest sections that it reads.

## Alternatives considered

- Placeholder text in the skeleton. Rejected because the gate accepts each nonblank text.
- A flag of `check proof`. Rejected because a check does not write a repo file.
- A copy of the old manifest. Rejected because it carries the claims of another change.
