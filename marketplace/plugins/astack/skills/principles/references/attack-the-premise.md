# Attack the Premise

When two or more fixes share a premise and fail the same gate, question the premise before the next fix.

## Why

Each failure under a shared premise is evidence against that premise.
A false premise makes each fix compensate for a cause that stays.

## Procedure

- Write the premise. It is the one sentence that each failed fix assumed.
- Test the premise before the next fix. Make one observation that comes out differently when the premise is false.
- Look at how the failures spread, not only at their size. When one part always gets the bad result, something puts it there. That assignment is the next "why" of [Fix Root Causes](fix-root-causes.md).
- Change what puts it there. Do not compensate for it, as the [Laziness Protocol](laziness-protocol.md) says.

## Stop conditions

Start the next fix only after a test of the written premise.
When the evidence does not show that the premise is the cause, look in a different place.
Use the root-cause procedure of `astack:coding-rules` for the next fix.

[Redesign from First Principles](redesign-from-first-principles.md) rebuilds a design around a new requirement.
This principle questions a fact that the current design assumes.
