# Decision log requirements

[The decision log](../adr/DECISIONS.md) holds each decision of today. Its entries 0047.D1 to 0047.D5 govern the log itself.
The [format](../../marketplace/plugins/astack/skills/domain-modeling/ADR-FORMAT.md) says how to write an entry.

## Acceptance criteria

- [criterion:DL-ENTRY] An entry gives its number, context, claim, reason, rejected choices and evidence. An entry with no reason or no evidence, a repeated part and a line of another form each give a problem at their line. A `by` line with no reference is no evidence. A fence with no end keeps its last entry and gives a problem.
- [criterion:DL-LANGUAGE] Each claim line is notation or an STE sentence that ends with a period. Notation with an article, a form of "be", a modal verb or another word of people language fails. A sentence of more than 20 words or with an STE deny finding fails. An entry with no line of notation fails, and so does a part that passes its word cap.
- [criterion:DL-EVIDENCE] Each cited control, model property, path and symbol exists. `review` stands alone, and the count shows how many decisions only a review holds.
- [criterion:DL-TOTAL] Each decision heading of an old ADR file is live or gone in the log, one time. A file with no such heading has at least one entry or gone line with its number. The old files need no other form, but no number has two files. A number after the last heading of a file splits its rules, and a number before it needs its heading. A log that git ignores fails until git tracks it. A decision of a superseded file is gone, and a gone line names only live successors.
- [criterion:DL-CHANGE] A number of the base stays in the log, and a gone number never returns. After the base has the log, a new prose ADR fails and an old file does not change. A changed claim gives a note and no failure.
- [criterion:DL-CITE] A manifest that cites the log needs a live number. A plan cites an entry in the form `ADR NNNN Dn` or `NNNN.Dn`.

## Claim boundary

The check reads words and operators. It cannot tell if a claim is true or clear.
A cited control exists, but the check does not prove that the control fails when the claim breaks. Review examines both.
