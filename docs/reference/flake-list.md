# Flake list requirements

[Decisions 0051.D1 and 0051.D2](../adr/DECISIONS.md) govern the flake list and the rule for a rerun.

## Acceptance criteria

- [criterion:FL-SAME-CODE] A row needs a job that failed and a second job that passed the same step on the same code. Both have the same name and workflow. A job name with the prefix of a caller needs a workflow file that both runs name. The second job is in a later attempt of a run that ended green. For a failed push run of the default branch, it is in a pull request run with the same tree. An allowed failure, a job that only the push runs and a push to another branch give no row.
- [criterion:FL-CAUSE] A row names the test file and line of an annotation. With no such annotation, it names the workflow, the job and the failed step, without a shard such as `(3)` or `(3/6)`. A path outside the repo, in `node_modules` or in `site-packages` is no test. A job that passed its time limit counts as failed, and a cancelled job does not. A job that starts after each earlier red job ended gives no row. Each value prints on one line with no control character.
- [criterion:FL-AGAIN] A check that did this in 2 runs or more starts with `again` and its count. Two failures in one run count once. The order of the replies changes no row.
- [criterion:FL-UNREAD] A read runs once more after a server error of GitHub. A failed read keeps the other rows, names the first cause and exits 1. A failed read of the runs prints no list. Wrong arguments exit 2 with no gh call.

## Claim boundary

A row is a signal and no proof of a flaky test. A slow runner, a lost network and a check that reads the event give the same picture.
The list holds only the runs that it reads. A failure that nobody ran again, and that no pull request run matches, gives no row.
A failure in a run that is still red gives no row. A second run on the same tree is no rerun, so it gives no row.
The summary rule reads times only. So it also leaves out a late job that failed for its own reason.
The tests replay replies of the GitHub API with synthetic names. No test calls GitHub.
