# Feature

1. Identify the user action, expected result and affected callers.
2. Trace the current behavior. Read the repo instructions and nearby tests.
3. Pick a public interface where a check can distinguish the new behavior from the old one.
4. Implement the smallest useful change. Keep domain rules together and check inputs where they enter the system.
   Work directly. For requested parallel work, follow `references/subagents.md` and separate writers.
5. Exercise the real path, including relevant failures. Report inconclusive results and limits.
6. Run the applicable repo checks. Use `references/create-pr.md` only for PR work in scope.
