# Architecture decision records

Read [the decision log](DECISIONS.md). It holds each rule of today, and new decisions go only there.
The files in this table are history. They do not change.

| Number | Title | Status |
|---|---|---|
| [0001](0001-astack-owns-the-pstack-and-flow-text.md) | astack owns the pstack and flow text, and no upstream sync stays | Accepted |
| [0002](0002-the-public-repo-starts-from-a-new-first-commit.md) | The public repo starts from a new first commit | Accepted |
| [0003](0003-the-public-repo-is-mit-with-a-notice-file.md) | The public repo is MIT, with a NOTICE file for each upstream | Accepted |
| [0004](0004-portable-review-and-hook-profiles.md) | Portable review packs and explicit quality profiles | Accepted |
| [0005](0005-every-change-carries-domain-and-formal-proof.md) | Every change carries domain and formal proof | Accepted |
| [0006](0006-internal-composition-records-follow-domain-effects.md) | Internal composition records follow domain effects | Accepted |
| [0007](0007-integrated-proposals-require-accepted-ratification.md) | Integrated proposals require accepted ratification | Superseded by 0008 |
| [0008](0008-ratified-landing-metadata-requires-an-explicit-opt-in.md) | Ratified landing metadata requires an explicit opt-in | Accepted |
| [0009](0009-astack-adopts-tstack-as-a-frozen-upstream.md) | astack adopts tstack as a frozen upstream and owns the text of its nine skills | Accepted |
| [0010](0010-session-guards-skip-scratch-writes-and-deny-broad-work-loss.md) | Session guards skip scratch writes, keep commit checks and deny broad work loss | Accepted |
| [0011](0011-merge-authority-comes-from-the-owner-and-the-base-branch.md) | Merge authority comes from the owner and the base branch | Superseded by 0043 |
| [0012](0012-change-proof-accepts-an-older-base.md) | Change proof accepts an older base | Accepted |
| [0013](0013-astack-keeps-a-part-only-on-measured-use.md) | astack keeps a part only on measured use, and a word budget stops skill text from growing | Accepted |
| [0014](0014-each-proof-stop-names-its-cause.md) | Each proof stop names its cause and the rule section of its stage | Accepted |
| [0015](0015-change-proof-follows-risk.md) | Change proof runs a model only where the changed paths need one | Accepted |
| [0016](0016-each-change-carries-its-own-proof-manifest.md) | Each change carries its own proof manifest, and an ordinary ADR reference needs only its decision | Accepted |
| [0017](0017-law-claims-run-on-code.md) | Law claims run on code, and Result gets map, andThen and all | Accepted |
| [0018](0018-one-domain-and-effects-record-is-checked-against-code.md) | One domain and effects record is checked against code | Accepted |
| [0020](0020-plan-tools-share-one-adr-reader.md) | The plan tools share one ADR reader, and a session boundary rides in the next session PR | Accepted |
| [0021](0021-doctor-reports-the-trust-that-codex-enforces.md) | Doctor reports the trust that Codex enforces, a drifted review profile and an unprotected base | Accepted |
| [0022](0022-each-hook-finding-leaves-an-event-line-with-no-text.md) | Each hook finding leaves an event line with no text | Accepted |
| [0023](0023-heavy-test-files-copy-one-template-repo.md) | Heavy test files copy one template repo, and the suite runs at the 5 s default | Accepted |
| [0024](0024-orchestrate-supervises-and-a-status-ask-lists-each-waiting-item.md) | Orchestrate supervises through the board, a status ask lists each waiting item, and watch-pr watches one PR | Accepted |
| [0025](0025-each-text-that-reads-a-pr-with-gh-runs-the-head-check-command.md) | Each text that reads a PR with gh runs the head check command | Accepted |
| [0026](0026-one-lexer-reads-typescript-and-javascript-comments-for-both-hooks.md) | One lexer reads TypeScript and JavaScript comments for the comment hook and the type hook | Accepted |
| [0027](0027-the-review-stub-needs-the-plugin-and-commentkeep-is-the-one-keep-list.md) | The review stub needs the plugin, and commentKeep is the one keep list | Accepted |
| [0028](0028-a-broad-discard-passes-in-a-repo-that-this-session-made.md) | A broad discard passes in a repo that this session made | Accepted |
| [0029](0029-the-guards-read-each-stdin-fd-dollar-and-environment-config-form.md) | The guards read each stdin, fd, `$` and environment config form, and a gate record binds to its base profile | Accepted |
| [0030](0030-check-effects-compares-the-effect-classes-of-the-code-with-the-domain-record.md) | astack check effects compares the effect classes of the code with the domain record | Accepted |
| [0031](0031-each-new-adr-follows-one-template-and-accepted-adr-text-changes-only-by-a-dated-block.md) | Each new ADR follows one template, and accepted ADR text changes only by a dated block | Accepted |
| [0032](0032-hook-handlers-read-files-git-and-the-profile-only-through-ports.md) | Hook handlers read files, git and the profile only through ports | Accepted |
| [0033](0033-a-hook-reads-each-body-file-as-its-command-leaves-it.md) | A hook reads each body file as its command leaves it, and a denied chain says that nothing ran | Accepted |
| [0034](0034-public-github-text-passes-the-deny-list.md) | Public GitHub text passes the deny list, and a second PR of one session needs a split instruction | Accepted |
| [0035](0035-each-pr-has-one-review-record-and-a-delta-review.md) | Each PR has one review record, a fix after a clean head gets a delta review, and the rung sizes the reviewer set | Accepted |
| [0036](0036-the-mode-skill-routes-and-each-delegate-reads-a-worker-card.md) | The mode skill routes, and each delegate reads a worker card | Accepted |
| [0037](0037-the-plan-skill-centers-on-the-domain-record-and-plan-export-goes.md) | The plan skill centers on the domain record, and plan export and drift go | Accepted |
| [0038](0038-astack-keeps-28-skills-and-catch-up-drops-or-updates-old-work.md) | astack keeps 28 skills, catch-up drops or updates old work, and each model reference runs the newest model | Accepted |
| [0039](0039-a-merge-grant-for-named-prs-lasts-through-notifications.md) | A merge grant for named PRs lasts through notifications | Superseded by 0043 |
| [0040](0040-a-reflect-scan-of-all-projects-needs-the-exact-owner-words.md) | A reflect scan of all projects needs the exact owner words, and prints no text | Accepted |
| [0041](0041-each-proof-run-prints-every-stop-and-proof-init-writes-the-skeleton.md) | Each proof run prints every stop that it can find, and proof init writes an unfinished skeleton | Accepted |
| [0042](0042-the-antigravity-hooks-deny-each-call-that-astack-cannot-read.md) | The Antigravity hooks deny each call that astack cannot read, and each merge | Accepted |
| [0043](0043-repos-select-checks-and-hosts-enforce-merges.md) | Repos select checks and hosts enforce merges | Accepted |
| [0044](0044-a-mathematical-name-needs-laws-that-run.md) | A mathematical name needs laws that run, and each law test kills a planted bug | Accepted |
| [0045](0045-tlc-gives-the-code-its-step-table.md) | TLC gives the code its step table, and a chart shows the same table to a person | Accepted |
| [0046](0046-skill-text-is-an-algebra-behind-an-eval.md) | Skill text is an algebra behind an eval, and checks replace the rest | Accepted |
