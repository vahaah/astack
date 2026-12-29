---
name: "astack-write-ticket"
description: "Draft, refine or split an issue using the existing tracker workflow and repo templates."
license: "MIT"
metadata:
  astack-version: "0.7.0"
  source: "astack"
---

# Write a ticket

Use the user instructions, native tracker tools and existing templates.
Draft in chat when publication is outside the request. No separate plan or tracker setup is necessary.
Use `references/templates.md` for examples and `references/rubric.md` for an optional quality check.

## Rules for every ticket

- State the outcome. Put code, files and functions only under `## Constraints`, and only for limits the implementer cannot discover alone. Examples include another team's contract, a legal requirement or a linked prototype snippet that records a decision.
- Refer to people by role and records by ID. Examples include "a workspace admin", "team 4821" and "invoice 2290". Exclude personal names, email addresses, phone numbers, customer company names and customer quotes. Link to evidence behind access control rather than pasting it.
- Never invent a reason, acceptance criterion or non-goal. Ask the requester for a missing owner input.
- Keep the description as the specification. Put progress, status, review rounds and retracted findings in comments or the PR.
- Give each ticket one outcome. Follow "Split the work" below when it needs more.
- When detailed specs live in repo documents, still include the problem, outcome, acceptance criteria and scope in the ticket. Link the detailed spec.

## Optional workflow checks

When the repo enables the astack workflow checks, match the tracker template and required headings.

- Features use `Problem`, `Outcome`, `Acceptance criteria`, `Scope` and `Verification`.
- Bugs use `Summary`, `Environment`, `Steps to reproduce`, `Expected`, `Actual` and `Acceptance criteria`.

## Pick the template

- A feature adds a capability or changes behavior.
- A bug repairs incorrect existing behavior.
- An umbrella holds an outcome too large for one PR. It defines the overall result and check. Each child defines one slice.
- A map parents programme decision tickets and uses `wayfinder:map`.
- A decision settles one programme question before implementation. Use `wayfinder:research`, `wayfinder:prototype`, `wayfinder:grilling` or `wayfinder:task`.

For a requested programme, `astack plan-ticket` renders the session title, scope and acceptance criteria.
Correct any mismatch in the source plan before rendering again.

## Write the title

- Use sentence case with at most 80 characters and no final period.
- For a feature, name who can do what. Example: "Workspace admins can export members as CSV".
- For a bug, state the wrong behavior and its condition. Example: "CSV export drops rows whose name contains a comma".
- For a refactor or subtraction, use a verb phrase. Example: "Remove the in-memory export path".
- For a plan session, copy its plan heading. Example: "B01/S1 The ingest service publishes events".
- For a decision, state the question. Example: "Which queue backs webhook retries".
- Exclude bracket prefixes such as `[API]` and `[bug]`. Use the project and labels for area and type.
- Exclude bucket titles such as "Updates", "Tidy-up", "Follow-ups from", "Phase 2" and "Misc fixes". They indicate several outcomes.
- Exclude ticket keys, dates and other session codes.

## Create a ticket

1. Gather facts from the conversation, linked tickets, code and logs. Look up facts yourself. Ask only for inputs you cannot discover, such as affected roles, urgency, exclusions or who verifies the result.
2. Search the tracker for duplicates. Link or refine a match within the task.
3. Fill the selected template. Include observable criteria and how to verify them.
4. If the repo requires `astack check-ticket <file>`, use the matching type and template. Resolve any failures.
5. File only when requested. Check the returned issue, links and labels. Report the key.

## Refine an existing ticket

1. Read the issue, discussion and linked evidence. Check the requested outcome against the current facts.
2. Preserve original facts and separate open questions from the specification.
3. For an authorized edit, change only the requested fields. Check that unrelated metadata and comments remain intact.

## Split the work

When the user requests a split, keep the overall outcome and end-to-end check on the parent.
Give each child one PR and at most seven acceptance criteria. A test shows its result without the other children.
Link real dependencies and use the tracker conventions. For a wide mechanical change, expand, migrate, then contract.
For follow-up findings, suggest separate work only when it helps the owner.
Use `Part of <key>` on a PR when the repo requires it.
