# Make Operations Idempotent

Make each operation reach the correct state, however often it runs and wherever it starts.
For each operation that changes state, ask the questions below.

## Why

Commands, lifecycle steps and loops must survive crashes and retries.
When partial state changes the result of the next run, each restart becomes a debug session.

## Procedure

- Compare the state that exists with the goal. Apply only the difference.
- Make each leftover look stale to the next run. A leftover is a lock, a temporary file, a half-written record or a claimed job. Use evidence that stays true wherever the last run stopped.
- Write to a temporary path. Then rename the file into place.
- Give each loop that retries the limit of `astack-coding-rules`.

## Questions

1. What happens when this runs twice in a row?
2. What happens when the last run stopped at each point?
3. Does a new run reach the same end state?

When the answer depends on the state that the last run left, add a reconciliation step.
