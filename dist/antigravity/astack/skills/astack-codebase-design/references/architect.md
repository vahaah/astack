# Architect

Use this reference for "architect this", "design this", or substantial work that needs a design before code.
Sketch the types, signatures and module seams before the implementation.

1. Trace each system that the change touches yourself. A list of files is not a trace. When the design changes ownership or layering, follow the why skill on the current shape. `astack skill-path astack:why` gives its path.
2. Write the caller usage first. Then sketch two shapes with different structures. Give each its types, signatures and module seams, with `not implemented` bodies.
3. Screen each shape against [design-red-flags.md](design-red-flags.md).
4. Pick the shape where each piece of state has one owner and each task has one way. Prefer the shape whose callers must know the least.
5. For a large or contested choice, read `astack skill-path astack:arena` and run it on the two shapes. Use the `architect runners` line of `astack-models.md` in place of `arena runners`. Without that line, use `opus` and `codex`.
6. Implement the chosen sketch. Report each deviation from the sketch.
7. When the same workaround repeats, redesign from step 1. Do not patch the wrong shape.

Return the usage sketch, the types and a short rationale.
The rationale names the rejected shape and the reason.
