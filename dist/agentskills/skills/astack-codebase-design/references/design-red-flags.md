# Design red flags

Screen each candidate before you pick one.
Use a red flag to revise or reject the shape.
[SKILL.md](../SKILL.md) covers the shallow module and the pass-through.

## Information leakage

Several modules depend on one internal decision.
A shared representation, policy or protocol detail then needs coordinated edits.
Parse external data into domain types behind the interface.
Keep storage schemas, framework objects, transport types and protocol details private.

## Temporal decomposition

Modules follow the order of execution, not the knowledge that they own.
Separate load, validate, transform and save stages often repeat one representation and its invariants.
Group code by domain knowledge and ownership.

## Split ownership

Several modules write the same state or keep separate copies.
An agent that edits one writer can miss the others.
Give each piece of state one owner.
Other modules read it or ask that owner to change it.

## Two ways to do one task

An agent copies whichever way it finds first, so each way gets more callers.
Keep one way.
Move the callers of the others in the same change that deletes them.

## Importable internals

An agent takes a shortcut to the internals because it compiles.
The internals then become part of the interface.
Make an internal import from outside the module fail the build.

## Hand-synced list

An agent that sees one copy of a list updates only that copy.
Keep one list and derive the others.
When you cannot derive them, make a disagreement fail the build.
