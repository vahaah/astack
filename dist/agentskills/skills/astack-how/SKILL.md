---
name: "astack-how"
description: "Trace how code works, who owns it and where a change belongs."
license: "MIT"
metadata:
  astack-version: "0.7.0"
  source: "astack"
  disable-model-invocation: "true"
---

# How

Answer the user's question with a read-only trace. Use native search and the repo terminology.
When the scope is ambiguous, state your interpretation and start with the most likely entry point.

1. Find a caller, test or user action that exercises the behavior.
2. Trace the input through the relevant functions. Name the decisions, state changes, outputs and errors.
3. Check a concrete example against the code or an existing test. Cite the files and symbols that support it.
4. Explain where a change would belong and which callers depend on it when relevant.
5. For design history, read `astack-why` by path. Distinguish the recorded reason from your inference.

Match the detail to the reader. Include a diagram only when it clarifies a relationship.
