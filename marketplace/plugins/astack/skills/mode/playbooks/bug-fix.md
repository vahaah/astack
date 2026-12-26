# Bug fix

Read a tester report critically before you accept its scope.
Use the repo tools and the affected surface to reproduce the failure. Redact private data from evidence.

1. Record the input, expected behavior and observed result. Reduce the failing case without changing the trigger.
2. Trace the affected path. Test competing causes with the cheapest observation that distinguishes them.
   See `astack:diagnosing-bugs` for intermittent failures or missing evidence.
3. Explain the cause with evidence before fixing it. For diagnosis only, stop with the findings.
4. Fix the cause and related instances in scope. Add a regression test at a useful public interface when possible.
5. Repeat the reproduction and run relevant repo checks. Report the failing result first and the passing result second.
   When committing, keep the regression check with its fix.
