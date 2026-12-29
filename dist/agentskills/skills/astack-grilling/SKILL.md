---
name: "astack-grilling"
description: "Read when the user wants questions, objections or a challenge to an idea before a decision."
license: "MIT"
metadata:
  astack-version: "0.8.0"
  source: "astack"
---

# Grilling

Start from the stated goal. List the decisions that depend on each other.
Check facts in the repo and available sources. Test empirical questions when feasible.

1. Ask only about choices that affect the result and need the user's judgment.
2. Group independent questions in a round. Use native question tools or the format the user prefers.
3. Recommend an option for each choice. Explain the evidence, tradeoffs and alternatives.
4. Apply the answers to the remaining questions. Do not repeat a settled choice.
5. Stop when the goal and relevant decisions are clear. State outstanding assumptions and risks.

## Grill me

Keep the interview in chat. An interview alone does not authorize an implementation.

## Grill with docs

When the request includes docs, update the existing project record.
Use `astack-domain-modeling` for terminology and decisions or `astack-plan` for a requested plan.
