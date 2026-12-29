---
name: "astack-principles"
description: "Read when you must choose between two designs and the repo rules do not settle it."
license: "MIT"
metadata:
  astack-version: "0.8.0"
  source: "astack"
---

# Principles

Three questions settle a decision. Take them in this order.

1. Principles: what must always hold here? Read the invariants, the ADRs and the file below that fits.
2. Goals: which outcome wins when two conflict, and which command proves it? Read the plan or the programme index. `astack-plan references/programme.md` gives the form.
3. Evidence: what would prove this choice wrong? Read a primary source, then build the smallest trial that can fail. `astack-plan references/sharpen.md` gives the steps.

Decide when the three agree. When they conflict, the invariant wins, and the owner settles two goals of equal rank.
Put a decision that recurs into a type, a law or a check, so nobody decides it again.

Use the Principles index in `../astack-mode/SKILL.md` to find a relevant `references/<name>.md`.
When available, `astack skill-path astack:principles references/<name>.md` also locates the file.
Apply the guidance to the actual decision. Explain the practical effect when it matters.
