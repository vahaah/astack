# Design It Twice

Use this comparison when the user wants alternative interfaces for a chosen deepening candidate.
It follows Ousterhout's "Design It Twice" approach.
The first design may not be the strongest.
Use Module, Interface, Seam, Adapter and Leverage from [SKILL.md](SKILL.md).

For work about to enter implementation, use [references/architect.md](references/architect.md) or `/astack:plan`.
This pattern supports the Survey of [SKILL.md](SKILL.md).

## Process

### 1. Frame the problem space

Explain the chosen candidate to the user.
Include these parts:

- The constraints on its new interface.
- Its dependencies and their categories from [DEEPENING.md](DEEPENING.md).
- An illustrative code sketch that makes constraints concrete without proposing a final shape.

### 2. Sketch alternatives

Use the same callers, constraints and domain terms for each design.
Work directly unless the user requests independent candidates and the host supports them.
Try a smaller interface, a design for the common caller or a different seam for an external dependency.
For each, show a caller, types, invariants, ordering, errors, hidden details and tradeoffs.

### 3. Present and compare

Present the designs one at a time.
Then compare depth, locality and seam placement in prose.
Give your recommendation and its reason.
Propose a combined design when parts from different candidates fit well together.
Make a judgment rather than only list options.
