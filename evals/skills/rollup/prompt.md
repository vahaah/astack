Our workers each write a `Usage` record per shard, see `src/usage.ts`. The nightly job splits the shards of a customer into chunks, rolls up each chunk on its own machine, and then rolls up the chunk results. Some customers have no shards yet.

Add `rollup(records: readonly Usage[]): Usage` to `src/usage.ts`. `requests` add up, `peakConcurrency` is the highest value seen, `firstSeen` is the earliest one, and `models` lists each model once. Test it. Run the tests and the typecheck before you finish.
