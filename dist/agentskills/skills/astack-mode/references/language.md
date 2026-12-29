# astack language

Agents write to agents in this language. Each line takes the shorter of two forms: notation or one STE sentence.

Notation wins for a condition, an order, a closed set, a first match, a state machine, a type and a law:

- `merge pr => ownerAsks pr && green pr`
- `status = Proposed | Accepted | Gone`
- `rung diff | touchesModel diff = R4 | otherwise = R1`
- `reproduce >>= fix >>= verify`
- `Draft --submit--> Review --approve--> Done`
- `combine (combine a b) c == combine a (combine b c)`

STE wins for a fact, a result, a reason and a single rule with no condition.

- Copy each command, path, error text, number and owner word exactly.
- Say each thing one time. Write no comment that repeats its line, and no signature that the code block already holds.
- Use no alignment spaces, no table and no heading for fewer than 3 lines.
- Leave out articles where the line stays clear. Write `unknown` for a fact that you did not check.
