# astack language

Agents write to agents in this language: decisions, briefs, handoffs, findings and plans.
A person gets plain words in the STE style. Translate an entry before you show it to a person.

## Forms

| Meaning | Form |
|---|---|
| A needs B | `merge pr => ownerAsks pr && green pr` |
| A never happens | `not (commit secret)` |
| A is exactly B | `kept part = usedIn90Days part` |
| One of a closed set | `status = Proposed \| Accepted \| Gone` |
| A step | `parseLog :: Text -> Result Problem Log` |
| A default | `enforce = profile.enforce <\|> Advice` |
| First match wins | `rung diff \| touchesModel diff = R4 \| otherwise = R1` |
| B after A | `reproduce >>= fix >>= verify` |
| A for each member | `forall skill. words skill <= cap skill` |
| A law | `combine (combine a b) c == combine a (combine b c)` |
| A state machine | `Draft --submit--> Review --approve--> Done` |

## Messages

```haskell
brief    = goal <> scope <> rules <> done                 -- done: the check that proves it
handoff  = finished <> next <> open <> limits <> facts    -- limits: owner words, verbatim
finding  = (path:line, claim, input -> wrongOutput, fix)
evidence = command -> result                              -- never "it works"
```

- Copy each command, path, error text, number and owner word exactly, in backticks or quotes.
- Name a thing by its glossary term, in camelCase. Define a new name where it first occurs.
- Give the reason after `--` when the next agent can undo the choice without it.
- Write `unknown` for a fact that you did not check.
- Leave out articles, filler and history. When an operator needs more words than a short sentence, write the sentence.
