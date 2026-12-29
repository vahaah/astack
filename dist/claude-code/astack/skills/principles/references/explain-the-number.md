# Explain the Number

Use this before you measure, and before you report or act on a number.

- Before the run, write the decision. Name the effect that changes it, and the noise floor. When the noise floor is more than that effect, do not run yet.
- Ask why the result is not double. Name the resource or code path that sets its limit, such as a lock, the disk or the network. Find that limit in a profile or in the system counters of a run. A guess from the code is not a measured limit.
- List what else the number can measure. Rule out each alternative with evidence.
- Keep the run count, the spread and the limit with the number.

For an eval result, ask the same questions about the trials.
Did each run do the task?
Does the gap stay across trials and models?

## Performance checklist

Use it for before-and-after results, regressions, hillclimb runs and choices between libraries or configs.
Answer each item with evidence from a run.
For a rough estimate that the user asks for, one run is enough.
Then examine items 4 and 7, and say that you ran once.
A choice between options always needs the full list.

Before the run, write the claim, such as "export is 30% faster at p50 on the 60k-row dataset".
Record what the measurement script times, counts and ignores.
Read the load with `uptime`, and the cores with `nproc` or `sysctl -n hw.ncpu`.
On a busy machine, alternate the compared runs, and report that limit.

1. Name the limiter. Profile a separate run, because a profiler changes the timing. Map the hot spot to source. Watch the load generator too. When a change leaves the result the same, find the limiter before you call the change useless.
   - Use `top`, `pidstat`, `node --cpu-prof`, `py-spy`, `perf`, `iostat` or `strace -c`. On macOS, use `sample <pid>`, `fs_usage` or `dtruss -c`, which needs root.
2. Match production. Run each side with its production build, flags, environment, versions, data, batching, connection pools and cache state. A commit per row, a debug build or a missing index can make the limiter. Tune an untuned side and measure again. When you cannot tune it, choose no winner from that run.
3. Compare with physical limits. Compare bytes per second with the disk and network bandwidth, and operations per second with the cores. When you remove 10% of the work, the run gets at most approximately 11% faster. A larger result can measure a cache, a no-op or a bug.
4. Count errors and non-success responses. Make sure that the output is correct, not only present. A fast rejection and a slow retry both change the number.
5. Run each side at least 5 times, in the order A, B, A, B. Report the median and the range. For a close result, use a rank-sum test.
6. Measure the full path that a user waits for, with real data sizes and concurrency. Report an isolated result as its share of that path.
7. Prove that the work ran inside the timed region. Make sure that requests reached the server, rows got written and code used the result. A promise that nobody awaits, a result that a JIT drops or an early timeout can measure no work.

Start the report with `faster`, `slower`, `no measurable difference` or `inconclusive`.
Give the number, unit, run count, range and limiter, such as "p50 41 ms to 33 ms, median of 7 runs per side, range 32 to 35 ms after, JSON parsing on one core".
Take the first match: `limiter unknown || side untuned || item 4 or 7 open = inconclusive | gap < spread = no measurable difference | otherwise = faster or slower`.
For `inconclusive`, name the missing proof.
Put one primary number in a PR body, and the run details in a linked artifact.

Apply this checklist to the baseline before the Perf issue playbook plans from it.
Apply it to the Hillclimb driver before you freeze the driver.
The error and work counts of that driver prove items 4 and 7 for each keep or revert.

You skipped this principle when the run count, the spread or a named limit is missing.
You skipped it too when the claimed time saved is more than the time of the changed part.

[Prove It Works](prove-it-works.md) makes sure that an output is real.
