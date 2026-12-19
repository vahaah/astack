# Fix Root Causes

When you debug, do not fix the symptom.
Trace each problem to its root cause.
Fix it there.
The root cause is the first place where the system did what it must not do, or missed a state that it must handle.

## Why

Symptom fixes accumulate.
Each workaround makes the system harder to read, and the bug stays.
Guards, retries, swallowed errors, clamped values and discarded state hide a bug, and the next failure starts in a different place.

## Procedure

`astack-coding-rules` gives the procedure in its section "Fix the root cause".
Run `astack skill-path astack:coding-rules`.
Read the path that it prints.

- Ask "why" until the answer is a fact about the design.
- Ask whether the state that caused the failure is legal. When it is legal, handle it where the code broke, with a type that permits it. That is the fix, not a guard.
- When the state must never exist, a guard where it crashed is not a fix. Find what made that state. Fix the cause there.
- When a workaround needs a long comment, fix the code.
- When you cannot find the cause, add instrumentation. Read the real error. Do not guess.
- After a failure on restart, examine stale config, caches, lock files and serialized state before code.

You skipped this principle when you know where it failed, but not why.
