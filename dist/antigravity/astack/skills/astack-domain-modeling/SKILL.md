---
name: "astack-domain-modeling"
description: "Build a project domain model. Use when you discuss terminology, change CONTEXT.md, or record or change a decision (ADR)."
license: "MIT"
metadata:
  astack-version: "0.7.0"
  source: "astack"
---

# Domain modeling

Start with the language in the request, repo glossary and code.
For a terminology question, explain the terms without changing files.
When the task includes a glossary or a decision, record only what is settled.
In an astack code plan, link its `domain` block to the contexts card.
A repo that uses ChangeProof can cite that block with `domain.plan`.

## File structure

Use the repo layout or `docs/agents/domain.md`.
For one context, use a root `CONTEXT.md`.
For several contexts, link their glossaries from `CONTEXT-MAP.md`.
Put decisions in the log `docs/adr/DECISIONS.md` at the root or in the relevant context.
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

Report a term that conflicts with its glossary definition.

### Give each term its algebra

A term is settled when its shape is settled.

```haskell
data Order = Draft Cart | Placed Cart PaidAt | Cancelled Reason   -- an entity with a life is a sum
place :: Cart -> Payment -> Either PlaceError Order               -- a command is an arrow with named errors
toInvoice :: Sales.Order -> Billing.Invoice                       -- two contexts meet in one translation
```

- Name each state, each command and each error in the words of the business. An impossible state has no constructor.
- Ask what the business does with two of them. Totals, merges, latest values and duplicates each name a structure in `astack-types`.
- Write the noun first, then the structure: `UsageMonoid`. No law, no name.
- An entity with a life is a state machine. When order, retries or two writers matter, model it in TLA+ and show the owner its chart with `astack statechart`.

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

### Record a decision only when needed

See [ADR-FORMAT.md](./ADR-FORMAT.md) for the three tests, the entry and its changes.
Write each entry in astack language, not in people language.
