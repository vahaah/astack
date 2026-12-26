# Perf issue

You own the measurement, plan, review, and verification of the numbers.
Tie every fix to a measurement.
Do not replace measurement with source inspection.

1. Capture a baseline with the repo profiler or a native tool. Vet the baseline and every later number with the [Performance checklist](../../astack-principles/references/explain-the-number.md).
2. Trace the slow path yourself to ground hypotheses. Do not claim a performance ceiling before running the code. Try these performance mantras in order, cheapest first.
   1. Do not do it. Stop work whose result nothing uses instead of making it cheaper.
   2. Do it, but do not do it again.
   3. Do it less.
   4. Do it later.
   5. Do it when the user will not notice the delay.
   6. Do it concurrently.
   7. Do it cheaper.
   Stop when an earlier mantra meets the target.
3. Make one change that addresses the measured cause. Repeat the baseline trace with the same workload.
4. Parse and compare the artifacts, such as JSON to sqlite followed by a diff. Flag an inconclusive result or one from the wrong surface. Neither is a pass.
5. Report the measurement and method.

Use Hillclimb (`playbooks/hillclimb.md`) for sustained improvement against a metric instead of a single fix.

## Reply

Report the baseline number, result after the fix, delta, and artifact path.
