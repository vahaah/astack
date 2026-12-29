# Garden a repo on a schedule

Gardening is opt-in. It moves one rule from text into code on each run, so the repo needs less text and less review.
Nothing in astack starts it. You add the schedule to your host or your CI.

## One run

1. Read. Run `astack check laws`, `astack check effects` and the lint and type checks of the repo. Read the commits, reverts and review comments since the last run.
2. Rank. List the mistakes that came back, the text that a check can replace, and the code that has no owner. Take the one with the most repeats.
3. Fix it at the highest level that works: architecture, type, lint, test, then text. `astack:mode playbooks/reflect.md` gives the steps under Correct.
4. Prove it. The new check fails on the old mistake and passes on the repo.
5. Open one small PR. Give the class, the level, the proof and the text that it deletes. A person decides.

Stop with no PR when nothing repeats. An empty run is a good result.

## Where to look first

- `status: string` beside optional fields. It wants a sum type, and a `check` in the table.
- A cast on a database row or a request body. It wants one parser at the edge.
- A webhook, a queue or a cron job with no unique key. It wants a law for a repeat.
- `new Date()` or `Date.now()` inside a rule. It wants the time as an argument.
- `throw` for an answer that the caller handles. It wants a result value.
- A merge, a total or a rollup with one example test. It wants its law.

## Limits

- One class and one PR for each run. Start no new run while the last PR is open.
- No change of a public API, a dependency major version or a data format.
- No merge, no push to the default branch and no edit of a baseline to hide a finding.
- Read private session history only when its owner asks for it.

## Schedule

Weekly is enough for most repos. Use the scheduler of your agent host, with a prompt such as this one:

```text
Use astack to garden this repo. Follow docs/runbooks/gardening.md of astack for one run.
```

Every three months, and after a model release, audit the skills too.
In the astack repo, `bun scripts/check-skill-evals.ts --older-than 90` lists each skill with no recent eval.
`astack:mode playbooks/authoring-a-skill.md` gives the audit.
