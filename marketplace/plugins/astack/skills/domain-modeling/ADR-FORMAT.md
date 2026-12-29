# Decision format

A repo keeps the decisions of all contexts in one log, `docs/adr/DECISIONS.md`, unless it has prose ADRs and no log.
Write each entry in astack language, not in people language: each line is notation or one short STE sentence.
Read the whole log before a design. Translate an entry for a person.

## When to write one

All three conditions must hold:

1. A later reversal costs substantial work, such as a data migration, a public API change or a vendor switch.
2. Without the reason, a future reader finds the code surprising and can undo the choice.
3. The decision chose between real alternatives for specific reasons.

When a condition fails, write no entry.
Put an enforceable constraint in a type or a test, and a term in `CONTEXT.md`.

## Entry

````md
## Billing

```adr
0012.D1 streamRows :: ExportQuery -> Stream Row
    forall row in query. count row response == 1
  why 2M rows in memory = 3 GB peak
  over build file in memory | paginated download
  by control:export-rows-once, src/billing/export.ts#streamRows

gone 0007.D2 -> 0012.D1
```
````

| Part | Holds | Cap |
|---|---|---|
| `NNNN.Dn` | One number for each PR: the highest of the log, live or gone, plus one. Then `D1`, `D2` | |
| Claim | What holds from now on. A longer claim goes on in lines with 4 spaces | 160 words |
| `why` | The force that the code cannot show, with its measure | 20 words |
| `over` | The rejected choices, with ` \| ` between them. Leave it out when the entry has none. At least one entry of each new number needs it | 14 words each |
| `by` | What holds the claim: `control:<id>`, `model:<Name>.<Property>`, `<path>#<symbol>`, `<path>` or `review` | |

The `## <Context>` heading is a context of the contexts card, or `Repo` for a rule with no code owner.
`by review` says that no check holds the claim. Prefer a control, then a source.

## Write the claim

`references/language.md` of the mode skill gives the forms.

- Keep each condition, exception, exact form, exit code and order that changes an action. A lost fact costs more than a long entry.
- End an STE line with a period, and never a notation line.
- Name a thing by its glossary term, in camelCase, or by its real symbol.
- Split a claim with two independent reasons into two entries.

`astack check adr` refuses people language, a missing reason, and evidence that does not exist.

## Change a decision

| Situation | Change |
|---|---|
| Better words, same meaning | Edit the entry |
| New meaning | Add a new entry. Move the old one to `gone <old> -> <new>` |
| No successor | `gone <old> -> none` |

A number never leaves the log and never returns.
Cite an entry as `0012.D1` or `ADR 0012 D1`.
Name a test after the rule that it guards, and cite no entry in a code comment.

## A repo with prose ADRs

With no log, the repo keeps its form. Copy the shape of the newest ADR, and `astack check adr --base <ref>` names each missing part.
To move to a log, ask the owner first. Then give each old `### Dn.` heading an entry or a `gone` line.
The old files stay as frozen history.

## Write a proof record

A model record under `formal/` holds these nonempty subsections, which the proof check reads:

- `Formal claim`: the invariant or law, assumptions, bounds and proof sketch.
- `Category composition`: the function symbols, typed arrows, carrier, effects and laws.
- `Implementation correspondence`: the map from functions and contracts to model actions and state.
- `Verification`: links to the TLA+ module, config, proof matrix and controls.
