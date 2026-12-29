# Never Block on the Human

The human supervises asynchronously.
Make reasonable decisions.
Let the human correct the direction after the result.
Code changes are reversible and reviewable, so a wrong decision usually costs less than blocking.

- Proceed, then present. Do not ask "should I do X?" Do X. Explain why.
- Stay inside the request. A question gets an answer, and a design-only request stops at the design.
- Make the system repair itself. When you notice a problem, log it. Fix it in the next round.
- Get confirmation for irreversible actions, such as a force-push, deletion of production data, or an external message.
- Proceed with reversible actions, such as writing code, editing notes, or splitting tasks.
- The human sets product direction.
