---
name: "astack-domain-modeling"
description: "Build a project domain model. Use when you discuss terminology, change CONTEXT.md, or record or edit an ADR."
license: "MIT"
metadata:
  astack-version: "0.7.0"
  source: "astack"
---

# Domain modeling

Start with the language in the request, repo glossary and code.
For a terminology question, explain the terms without changing files.
When the task includes a glossary or ADR, record only settled terms and decisions.
In an astack code plan, link its `domain` block to the contexts card.
A repo that uses ChangeProof can cite that block with `domain.plan`.

## File structure

Use the repo layout or `docs/agents/domain.md`.
For one context, use a root `CONTEXT.md`.
For several contexts, link their glossaries from `CONTEXT-MAP.md`.
Put decisions in `docs/adr/` at the root or in the relevant context.
Create files only when needed.
If the repo already has a `GLOSSARY.md` and no `CONTEXT.md`, keep `GLOSSARY.md`. In that case, use `GLOSSARY-MAP.md` wherever this skill names `CONTEXT-MAP.md`.

## During the session

### Check terms against the glossary

Trace a generic noun to the actions and rules that give it meaning.
In one context, give distinct names to concepts with different rules.
For example, in Billing, a payment account holds funds and a login identifies a person.
Across contexts, the same noun can have different meanings.
A Billing account can hold funds while an Access account controls sign-in.
Define the term in each context and describe the translation where the two meet.
Ask only if a choice still affects the design after you check the examples.

### Test concrete scenarios

Test each relationship with an example and a case near its limit.

### Check claims against the code

Check the code when the user states how the system works.
Explain any difference between current behavior and intended behavior.
For example, "The code cancels whole Orders. Does the model also permit partial cancellation?"

### Record agreed terms

When the task includes glossary changes, update the existing glossary.
Use [GLOSSARY-FORMAT.md](./GLOSSARY-FORMAT.md).

Keep `CONTEXT.md` as a glossary with its contexts card.
Exclude specifications, scratch notes and implementation decisions.

### Offer ADRs only when needed

See [ADR-FORMAT.md](./ADR-FORMAT.md) for the tests, template and lifecycle.
