# Select automatic checks

With no profile, astack protects work and checks outbound text for leaks.
This includes shared branch history, database resets, local edits and the state records that protect them.
Outbound checks use the local deny list. Run `bun run deny sync` to install that list from the companion.

The agent follows `AGENTS.md` and any explicit merge policy on the target branch.
No preset adds a merge hook. Use host branch protection to enforce mandatory reviews and checks.

## Select a profile

Set only the groups that the repo needs in `.astack/profile.json`.
For example, this repo adds only the type check.

```json
{
  "hooks": { "types": true }
}
```

| Key | Scope |
|---|---|
| `profile` | `strict` enables all groups. `minimal` enables only workflow checks |
| `workflow` | Plan pointer, plan edits, PR and ticket structure, duplicate PRs and skipped git hooks |
| `ste` | Artifact text, reply rewrites and the language of kept comments |
| `types` | Type patterns and compiler suppressions |
| `comments` | Comment checks, including any nested STE check |

A boolean flag overrides the preset. Without a preset, each omitted flag is off.
A missing or invalid `hooks` section leaves only the default protections.
Validation names the invalid field. Apply refuses an invalid companion config before it writes files.
Keep the same `hooks` object in the companion project config to preserve it through apply.

## Upgrade

To retain the previous quality and workflow checks, set `hooks.profile` to `strict`.
A group override alone no longer enables the other groups.
The `ste.mode` setting selects the response to a text finding when the STE hook runs.
An existing `merge.authority` of `turn` still asks the agent to get approval.
Remove it from the base branch and the companion config if the repo needs no extra approval.

## Know the overlap

The comment module also checks the STE of kept comments.
Set `ste` to `false` to skip that nested check while keeping ordinary comment checks.
Set `comments` to `false` to skip the whole comment module, including its nested STE check.

The comment and type modules both cover compiler suppressions.
When the type module is enabled, the comment module leaves those suppressions to it.
When types are disabled, the comment module still enforces its own suppression rule.
When types are re-enabled, an unresolved comment suppression keeps its original baseline during handoff.
The type module then applies its current policy and explicit kernel permissions.
Disable both groups to skip both checks.

Turn state supports the workflow and STE groups. Cursor saves reply text only for the STE group.

## Know which files the hooks skip

The type, comment, and doc STE hooks skip a write or an edit of a scratch file.
A scratch file is outside the project, and no folder at or above it holds `.git` or `.astack/profile.json`.
Enabled commit, PR, ticket and tracker comment checks still examine their text.
To examine the files of a folder outside a repository, select the required checks in a profile in that folder.

## Understand Cursor records

Cursor retains one record for each blocked file and handler in its session and workspace.
Each record keeps the original before text until the current file passes that handler.
A later edit or completed stop reads the current file against that original baseline.
This refresh does not add a ledger attempt or claim a reply rewrite.

Disabled quality records stay dormant with their baselines.
Re-enable the group to examine the current file again.
The comment module also retains its baseline while nested STE is disabled.
It reports only the checks that still run.
Disabled workflow records also stay dormant until the repo enables them.
Deleted files resolve active records.
An unreadable file or unavailable handler produces a verification-limit report.

The state folder can hold before text from blocked source files.
Keep that folder private.
By default, it lives outside the checkout under the astack local state folder.
`ASTACK_STATE_DIR` overrides that location.

## Run checks directly

CLI, git, and CI quality checks remain independent of the hook profile:

```sh
astack check-types
astack check-comments
astack check-ste docs/example.md
```

These commands still examine their inputs when the corresponding hook group is disabled.
