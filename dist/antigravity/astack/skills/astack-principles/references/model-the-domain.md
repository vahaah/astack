# Model the Domain

Name it by its mathematics, prove it by its laws.
Put the real domain in a data structure, not in conditions across files.

- Alternatives are a sum. Facts that hold together are a product. A second boolean that must agree with the first is a missing sum.
- A life is a state machine, `step :: S -> Event -> Either E S`, not a set of phase checks.
- Two values that become one need a law: associative for chunks, commutative for any order, idempotent for a repeat.
- A module owns one body of domain knowledge. Load, validate and save is an order of execution, not an owner.

When nothing fits, write down what the code must never allow and what each caller asks. Choose the shape for that.
Keep plain code when its shape is clear, local and not likely to grow.

You skipped this principle when a new feature adds one more branch to an if and else chain.
