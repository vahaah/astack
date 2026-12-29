# Unattended runs

For `--afk` or a host with no available user, do not simulate answers.
Use `astack plan attended` when the host supports that check.

- For a requested durable plan, keep `status: draft` and `execute: none` until the user authorizes execution.
- Stop a resume after step 5 of Resume in `upkeep.md`.
- Trace the facts, compare designs and order the steps with `stages.md`.
- State defaults and record open choices in `## Unresolved questions`. Name any session they block.
- Keep glossary and ADR proposals in the plan. Write to a tracker only within the task.

Report the plan and outstanding choices. Unattended work adds no authority.
For any separate merge task, follow `astack:mode playbooks/shipping.md`.
