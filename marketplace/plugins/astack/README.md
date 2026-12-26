# astack

Use astack skills with the existing tools and instructions of your repo.
The default hooks protect work and check outbound text. A repo can select other checks.
The user can run `/astack:mode` to find a playbook or `/astack:plan` for a structured plan.

## Install

Add the astack marketplace, then install the plugin:

```sh
claude plugin install astack@astack
```

To add shared instructions, link the rules you want from the repository root into `~/.claude/rules`.

```sh
ln -s <repository root>/rules/astack.md ~/.claude/rules/astack.md
ln -s <repository root>/rules/coding.md ~/.claude/rules/astack-coding.md
ln -s <repository root>/rules/comments.md ~/.claude/rules/astack-comments.md
ln -s <repository root>/rules/typescript.md ~/.claude/rules/astack-typescript.md
ln -s <repository root>/rules/postgres.md ~/.claude/rules/astack-postgres.md
```

The hooks need Node 22 or later, or [Bun](https://bun.sh). `bin/astack` looks for a runtime in a fixed order. It tries `$ASTACK_RUNTIME`, the path in `~/.local/state/astack/runtime`, and `bun` and `node` on `PATH`. Then it tries the install paths of Homebrew, `/usr/local/bin`, Bun, Volta and nvm, with Bun before Node. It runs the first runtime that it finds. When it finds no runtime, it writes one line to stderr and allows the tool call. When a hook fails on a Node older than 22, it does the same. `astack doctor` shows the runtime that it picks.

The astack skills read their reference files and run the `astack` CLI. Add these rules to `permissions.allow` in your user settings or in the repo's `.claude/settings.json`. Then those reads and calls do not prompt or fail in a subagent:

```json
["Read(~/.claude/plugins/**)", "Bash(astack:*)", "Edit(~/.local/state/agent-store/**)", "Write(~/.local/state/agent-store/**)", "Edit(~/.local/state/pstack/**)", "Write(~/.local/state/pstack/**)"]
```

Add `Read(~/.claude-<profile>/plugins/**)` for each extra Claude Code profile directory, and `Read(<marketplace dir>/**)` when the marketplace is a local directory. The two `agent-store` rules cover the store, where long-running playbooks keep decision trails, agent records and resume notes. The two `pstack` rules cover the old store path. Keep them while a run still uses an old file.

## Language review packs

The TypeScript pack covers `.ts`, `.tsx`, `.mts`, and `.cts` files.
The SQL pack applies only in a PostgreSQL repo.
The scoped builds keep file globs.
The portable rules and fragments state each section's scope.

`astack:code-review` holds the TypeScript and PostgreSQL checklists.
The optional `typescript-reviewer` and `postgres-reviewer` agents share those checklists.
Both inherit the selected model and allow only Read, Grep, and Glob tools.
They do not change files or run commands.
The parent runs executable proof.
A client without native agents can apply the checklist in its main review.

A hardening profile can select one through `reviewers.extra`.
Keep its existing selection and extra reviewers unless the owner changes them.
For example, add this item to its existing extra list:

```yaml
name: typescript-reviewer
invoke: the Agent tool with subagent_type astack:typescript-reviewer, using the pinned base and head
when: The diff changes TypeScript or TSX behavior
```

The default extra list stays empty.
Adding a rule pack does not start a reviewer.

## What the hooks check

The default guards protect work and check outbound text for leaks.
In `.astack/profile.json`, set `hooks.profile` to `strict` for all checks or `minimal` for workflow checks.
Enable or disable individual groups with `hooks.ste`, `hooks.types`, `hooks.comments` or `hooks.workflow`.
The table describes the checks with the strict preset.

`hooks/hooks.json` has one entry for each event: `SessionStart`, `UserPromptSubmit`, `PreToolUse` and `Stop`. Each entry runs `bin/astack hook claude-code <event>`. The `PreToolUse` matcher is `Edit|Write|MultiEdit|NotebookEdit|Bash|apply_patch|mcp__.*`, and the CLI sends each payload to the handlers that ask for it. An event with no handler exits at once. A handler stays silent, adds a note for Claude, or denies the tool call with a reason Claude can act on. A Bash command that chains several commits, writes and `gh` calls gets every one of them checked.

| Tool call | Check | Result |
|---|---|---|
| `Edit`, `Write` | Comments the edit adds to a source file | Deny proven junk. Add a note for comments that need a reason. |
| `Edit`, `Write`, `MultiEdit` on a `.ts`, `.tsx`, `.mts` or `.cts` file, a shell write into one, or a `git commit` | The count of each unsafe type pattern before and after the change | Deny when the count of `any`, unsafe casts, `!` or compiler suppressions rises. Add a note when the count of `enum`, banned types or class bases rises. |
| `Bash` running `git commit` | Comments each commit in the command adds, from the staged diff plus any `git add` or `commit -a` before it | Deny proven junk. Add a note for the rest. |
| `Bash` running `cat` or `tee` with a heredoc or here-string, `echo` or `printf` into a file, or a static `echo` or `printf` piped into `tee`, on a source file | Comments the write adds | Deny proven junk. Add a note for the rest. |
| `Bash` running `gh pr create` | Headings in the PR body, the `Part of` line and closing words | Deny when a heading is missing, when the profile asks for a `Part of` line that is not there, or when a ticket key follows a closing word. |
| `Bash` running `gh pr edit` | The `Part of` line and closing words in a new body or title | Deny as for `gh pr create`. |
| `Bash` running `gh pr create`, or the GitHub MCP tool `create_pull_request` | Open PRs of the same author for the same branch or the same `Part of` ticket | Deny a second PR. One plan is one PR. When `gh` cannot read the list, allow. |
| GitHub and CoCode MCP tools that create or update a PR | PR text | Use the same checks as for the corresponding shell command. |
| `Bash` running `supabase db reset` or a package script that runs it, `git push --force` to `main`, `master`, `develop`, `staging`, `production` or a `release` branch, or a hook skip on `git commit` or `git push` | The owner gates. A hook skip is `--no-verify`, `HUSKY=0`, `LEFTHOOK=0` or a `core.hooksPath` folder that does not hold the active hooks. Such a folder needs each active hook in HEAD as an executable file with the same bytes, and no working-tree change. A `core.hooksPath` with a `..` segment or a symlink is a hook skip too. Git config from the environment and an include key are hook skips, unless static `GIT_CONFIG_KEY_<n>` pairs set no hook key. So are an exported or a dynamic `HUSKY` or `LEFTHOOK` value | Deny, and ask the owner. A push of a HEAD that `astack gates run --base <ref>` recorded as green can skip the hooks. The record binds to the profile blob at the merge base, and a write into its folder gets a deny. |
| `Bash` running a git command that discards uncommitted work, such as `git reset --hard`, `git apply -R` from stdin or `git archive` piped to `tar -x` | The changes that `git status` shows | Deny when the command discards a change. Allow it on a clean tree, for a named file and in a repo or worktree that this session made. Each other gate stays there. |
| Each `Bash` step of the destructive guard | The plain form of the step | Read the command that a wrapper runs, such as `env`, `sudo`, `xargs`, braces, `if` or `bash -c`. Deny a guarded verb when a variable gives its program, a flag, an operand or its folder. |
| `Bash` running `gh issue create` | Headings in the issue body | Deny when a heading is missing. Add a note for email addresses. |
| A Linear MCP tool that writes an issue, such as `save_issue`, `CreateIssue` or `UpdateIssue` | Headings in the issue description | Deny a new issue with a missing heading. Add a note on an update. Add a note for email addresses. |
| `Edit`, `Write` on a Markdown file whose frontmatter has `plan:` | The plan rules of `astack check-plan` | Deny an added checkbox, an added `Status:` line, an added register table, or a plan over its cap (32 KB, or 16 KB for a programme index). Add a note for every other finding. |
| `Edit`, `Write`, `MultiEdit`, `apply_patch`, a `cat` or `tee` heredoc, or an `echo` or `printf` write on a Markdown file | New sentences, with the ASD-STE100 rules | Deny where the profile sets `ste.mode` to `deny`. Add a note in other repos. |
| `Bash` running `gh pr create`, `edit`, `comment` or `review`, `gh issue create` or `comment`, or `git commit` | The body, the comment, the title or the commit message, with the ASD-STE100 rules | Deny when STE is active. A title and a commit subject get the exact rules and the word list, with no length rule. `gh issue edit` gets a note. |
| A Linear or GitHub MCP tool that writes an issue, a PR or a comment, and the PR create and update tools of CoCode | The text, with the ASD-STE100 rules | Deny on a create, a new comment or a PR text. Add a note on an issue update or a Linear comment edit. |
| `Edit`, `Write` on a source file | A comment that the comment check keeps, with the ASD-STE100 rules | Deny a contraction, a long dash, a Latin short form, `and/or` or a word from the deny list. |

With STE enabled, `Stop` examines each reply with the ASD-STE100 deny rules, also a short reply. A reply that fails gets one rewrite. See Simplified Technical English below.


With workflow checks, `SessionStart` lists active, draft and paused plans.

### Comments

A comment counts as added when its text is not already somewhere in the file. Moving a comment inside a file therefore passes. When an edit touches a comment block that already held junk or was already too long, astack adds a note and does not deny. The edit did not write the junk.

astack denies a comment only when it falls in a class that no keep rule can cover:

- narration of a change or an earlier version, such as "now uses", "no longer calls", "used to be", "before this change", "red-first", "Added a ...", "Changed to ...", "Moved from ..." or a leading `Fix:`;
- provenance tags: ticket keys like `ABC-123`, plan and session codes like `B12/S3` or a leading `B14:`, and `PR #12`. Review rounds, dated measurements and a leading date such as `2026-10-16:` also count. So does a leading `Copied from` or `Adapted from` with no link;
- `file:line` references;
- a header that repeats the file's own path;
- section banners such as `// ─── Reads ───`;
- commented-out code;
- a comment whose words all appear in the code it sits on, such as `/** Table of contents configuration. */` above `ExportTableOfContentsConfig`;
- suppressions of correctness or safety checks: `@ts-ignore`, `@ts-nocheck`, `@ts-expect-error` outside test files, and `biome-ignore lint/correctness`, `lint/suspicious` or `lint/security`.

astack also denies an added comment block with more than 2 lines of text. A license header and a match for a repo keep pattern pass. Paragraphs split only by blank lines count as one block. Delete such a comment unless a keep rule covers it, and never shorten it just to pass. A kept comment fits in 2 lines, and the rest moves into a name, a type, a test or an ADR. A legal or license header keeps its full text and has no length limit. A doc comment on an exported declaration or a public member may run to 12 lines, and past that astack adds a note instead. astack cannot tell which exports are a public API, so `/astack:no-comments` still deletes a doc comment that defines no public API contract.

astack passes these comments silently:

- a comment with a license line. A license line is an SPDX tag, a copyright line, the title of a known license such as `MIT License`, or a license grant. It can also be a link to the licenses of apache.org, gnu.org, opensource.org or mozilla.org/MPL. It can also be a warranty disclaimer such as `WITHOUT WARRANTY OF ANY KIND` or `DISCLAIMS ALL WARRANTIES`. A license word in prose, such as `Driver License` or `without warranty`, is not a license line. Such a comment passes at any length. The standard headers of MIT, Apache-2.0, BSD-3-Clause, GPL, LGPL, ISC and MPL-2.0 pass, in one block or split by blank lines. Another license header that blank lines split passes only when each part holds a license line. A keep pattern never adds a length limit to it. The hook still denies a line beside a license line that it denies alone, such as narration or provenance;
- `prettier-ignore` and other formatter switches;
- a style-only lint suppression with its reason, such as `biome-ignore lint/style/...: reason`;
- a doc comment on an exported declaration that adds to its name;
- a link together with a constraint word such as "because", "must" or "requires";
- directives such as `/// <reference ... />`, `// @ts-check`, `@jsxImportSource` and `//go:build`;
- anything that matches a repo keep pattern.

Every other added comment gets a note: it survives only if it states a constraint the code cannot show. `/astack:no-comments` judges those comments before a PR.

The comment check reads TypeScript, JavaScript, JSX, SQL, Swift, Kotlin, Go, Rust, CSS, SCSS, Python and shell. It skips Markdown and any path under `fixtures/`, `__fixtures__/`, `vendor/`, `generated/` or `node_modules/`, and any `*.generated.*` file. In SQL, `comment on ... is '...'` is data, not a comment.

### Types

The type check reads TypeScript files with a tokenizer, so text in strings, templates, regular expressions, comments and JSX does not count. It counts each pattern in the whole file before and after the change, and it denies only when a count rises. A line that you move, rename or reformat keeps the count, so old code never blocks an edit. The deny names the new lines and says how to fix them.

| Pattern | Result |
|---|---|
| `any` in a type position | Deny |
| `as T`, `as unknown as T`, and `<T>value` in a `.ts` file. Not `as const` or a bare `as unknown` | Deny |
| `value!` and `let value!: T` | Deny |
| `@ts-ignore`, `@ts-nocheck`, and `@ts-expect-error` outside a `*.test-d.ts` file | Deny |
| `Function`, `Object` or `{}` as a type, `enum`, and a class base outside the allowlist | Note |

The class base allowlist holds `Error` subclasses, React components and the Effect class helpers. The check skips `*.d.ts`, `*.gen.ts`, `*.generated.*` and `generated/` paths, a file with `@generated` or "DO NOT EDIT" in its first 5 lines, and Supabase type output. A repo adds skip globs, allow entries with paths, kinds and a reason, and more class bases in the `types` block of `.astack/profile.json`. `skills/types/SKILL.md` gives the format and the type conventions behind the check.

### Tickets and PR bodies

A new feature ticket needs these headings: Problem, Outcome, Acceptance criteria, Scope, Verification. A new bug ticket needs: Summary, Environment, Steps to reproduce, Expected, Actual, Acceptance criteria. astack treats an issue as a bug when a label contains "bug" or the title says bug, regression, crash or broken. A description with a Steps to reproduce heading, or with both Expected and Actual, also makes it a bug.

For `gh issue create`, astack uses the repo's `.github/ISSUE_TEMPLATE` headings when it can match a template to the issue, and the ticket headings otherwise. `astack check-ticket` checks the ticket headings plus the matching template's.

For `gh pr create`, astack uses the headings of the repo's PR template when it has one. The template is `PULL_REQUEST_TEMPLATE.md` or `pull_request_template.md` in `.github/`, the repo root or `docs/`, or a file under `.github/PULL_REQUEST_TEMPLATE/`. With several templates, it checks only the headings they all share, because `gh pr create` refuses `--template` beside a body. A heading that ends in "(optional)" or "(if any)" is not required. Without a template, the body needs: Why, What changes, Verification, Risk and rollback.

astack reads the body from `--body`, `--body-file` (including `-` with a heredoc) and the common `--body "$(cat <<'EOF' ... EOF)"` form. When the body comes from a variable, `--fill` or `--web`, astack cannot see it and stays silent. With a `--repo` that is not origin, astack only adds a note, because the target repo's templates can differ. A `--repo` that names origin, in any case and with or without its host, gets the rules of this repo.

astack reads a `--body-file` or a `git commit -F` file as the earlier steps of the same command leave it. So `cat > body.md <<'EOF'` and then `gh pr create --body-file body.md` in one call get the new text. A write that can skip makes the body unread, such as a write after `||` or inside `if`. A step that astack cannot read, such as `sed -i` or a python heredoc, does the same. Then astack judges the file on disk, and the STE check adds one note that starts with "could not read".

No step of a denied Bash call runs. When the call has 2 or more commands, the reason starts with one line that says so, such as `Nothing in this command ran. It had 2 steps. git, git.`

The `astack:write-ticket` and `astack:write-docs` skills hold the templates and the reasons behind them.

### PR links

When `.astack/profile.json` sets `tracker.requirePartOf`, the first line of a PR body must be `Part of <key>`. One line can name more tickets, as in `Part of ABC-1, ABC-2`, or `Part of #12` for a GitHub issue. In every repo, astack refuses a closing word such as `Closes`, `Fixes` or `Resolves` before a ticket key, `#n` or an issue link. This applies to the body and to the title. "Closes the gap in the export" passes. A closing word in a code span or a code block passes.

```json
{
  "tracker": { "kind": "linear", "team": "ABC", "requirePartOf": true }
}
```

### Merges

Follow the task and the repo rules in `AGENTS.md`. Use the native merge tool.
Read `.astack/profile.json` on the PR base branch. No merge section means no extra restriction.
The host enforces branch protection. No astack hook approves or denies the merge.

This example asks the agent to get approval for each merge except a merge into `develop`.
It also requires passing checks on the current head.

```json
{
  "merge": { "authority": "turn", "standingBases": ["develop"], "requireChecks": true }
}
```

Use `standing` for all bases when only the other repo rules and the task limit the merge.

### Plans

`/astack:plan` keeps one plan file per effort under `docs/plans/`. A programme keeps an index and one brief for each block under `docs/plans/<slug>/`. `astack check-plan` proves the structure. It examines the frontmatter, the section order, the decision rows, and the sessions with their steps tables. It holds the rule of one editor for each hot-file region in a wave. It also examines the milestones, the gates, the caps and the ledger rules. The hook checks only files whose frontmatter has `plan:`, so older plans and ledgers in a repo stay editable.

`astack session` starts, checkpoints, hands off and resumes one session. `astack board` prints the startable frontier of a plan. `astack plan keys` writes tracker keys back into plan files in one commit. The CLI never calls a tracker.

Set the plan directory, the glossary file and the ADR directory in `.astack/profile.json` when a repo keeps them elsewhere:

```json
{
  "plan": { "dir": "docs/plans", "glossary": "CONTEXT.md", "adr": "docs/adr" }
}
```

Each value is a path inside the repo. Without the block, astack uses `docs/plans`, the repo's `CONTEXT.md` or `GLOSSARY.md`, and `docs/adr`.

### Simplified Technical English

astack examines prose with STE rules based on ASD-STE100. The NOTICE file says what that means. Only the rules with proven precision deny:

- a contraction, a semicolon that joins two clauses, a long dash or an en dash outside a number range, `e.g.`, `i.e.`, `etc.`, `cf.` and `and/or`.
- a sentence of more than 20 words in an instruction, or of more than 25 words in a description.
- a short list of words with a plain replacement, such as "ensure" for "make sure", and the phrases "in order to" and "due to the fact that".

The other rules give only a note. They are the broad word list, the perfect and progressive tenses, modal verbs and the passive. Paragraph length and one instruction in each sentence also give a note. `astack check-ste` also shows -ing forms and noun clusters.

- astack skips front matter, code, URLs, paths, quotes, tables, HTML and block quotes. Each code span, path, flag, key or identifier counts as one word.
- Only new sentences count. A sentence that is also in the old text never fails.
- A heading gets only notes. A commit subject and a PR, issue or Linear title get the exact deny rules and the word list. They get no length rule. A field label such as `Exit.` or `Proof.` at the start of a line is exempt.
- astack skips a file or a message when most of its letters are not Latin letters. A chat reply gets no skip. See the chat replies below.
- astack always skips `LICENSE*`, `NOTICE*`, `**/content/**`, `apps/**/*.mdx`, `app/**/*.mdx`, `**/public/**`, `**/locales/**`, upstream snapshots, vendored files, fixtures and CHANGELOGs.
- When the same sentence-length or word-list finding gets a deny two times in one session, astack gives a note for it after that. The exact rules never change to a note. They are contraction, semicolon, dash, Latin short forms and `and/or`.

Set the STE rules of a repo in `.astack/profile.json`:

```json
{
  "ste": {
    "mode": "deny",
    "technicalNouns": ["Verified email"],
    "technicalVerbs": ["check"],
    "exclude": ["docs/legacy/**"],
    "headerFields": ["docs/adr/*.md"]
  }
}
```

`mode` is `deny` or `advise`, and `advise` is the default. It controls only docs, plans and ADRs. A technical noun, a bold term of the glossary file and a technical verb never fail the word list. `headerFields` lists the files whose header has field lines, such as an ADR header. A field line is a list item that starts with a bold label and a colon, such as `- **Amends:**`, before the first `##` heading. A long dash in a field line passes. A semicolon in a field line separates its entries, and each entry counts as one sentence. So an entry that an edit appends is new, and the old entries stay old. Every other rule still applies to each entry.

When the repo enables STE, chat replies get a strict check on `Stop`:

- With `hooks.ste` enabled, astack runs the deny rules on each reply, also a short and simple reply and an interim reply while background work runs. When the reply fails, astack asks for one rewrite with up to 8 findings. The request ends with "Send the full reply again in ASD-STE100. Keep every fact, number, path, link and command. Keep quote blocks and code as they are. Do not call tools."
- A reply must be in ASD-STE100 English. A reply gets one `language` finding when more than 30% of its letters are not Latin letters. It also gets it when it has 2 or more common words of another language, such as German or French, and fewer common English words. Text in another language can stay in double quotes or backticks.
- astack claims each reply with a file that it opens with the `wx` flag. The file name comes from the chain id of the Stop input and the reply text. The chain id is `prompt_id` on Claude Code and `turn_id` on Codex. So a reply gets one rewrite at most, also with two copies of the plugin. A reply that repeats in a new chain and fails gets its own rewrite.
- The rewrite itself never gets a second rewrite. A second reply in the same turn gets its own rewrite. A Stop block of another plugin does not use the rewrite.
- When the rewrite still fails, the stop goes through. The next prompt gets one line with the count.
- Another plugin with a Stop hook runs on the first reply too. Warp notifies on the first reply, before the rewrite exists. `astack doctor` lists these plugins.
- These replies pass with no check:
  - a reply that is JSON or YAML, or one fenced block of code. A fence marked `md`, `markdown` or `text` is prose, so it gets the check.
  - a reply in a headless or SDK session, such as `claude -p`.
  - a reply of a subagent or a workflow worker. astack does not register `SubagentStop`.
- `ASTACK_STE_TEST_INTERACTIVE=1` makes a headless session strict. Use it only in tests.
- The state is in `$ASTACK_STATE_DIR`, else `$XDG_STATE_HOME/astack`, else `~/.local/state/astack`. Without a state dir, the reply passes.

## Allow a repo's own comment forms

Some repos require comment forms that the default policy denies, such as a vendor quirk marker or a migration header. List them as regular expressions in `.astack/profile.json` at the project root:

```json
{
  "commentKeep": ["^// VENDOR-QUIRK:", "^-- migration:"]
}
```

astack tests each pattern against every line of a comment, both as written in the source (with `//`, `--` or `#`) and without the comment marker. A match keeps the whole comment. astack ignores a pattern that is not a valid regular expression. The hooks read the file from `CLAUDE_PROJECT_DIR`, and the commit check also reads it from the repo root. `/astack:no-comments` and the comment gate in `astack:pr-review-hardening` honour the same patterns, as `skills/pr-review-hardening/references/comments.md` describes.

## Change the comment length limit

Set `maxCommentLines` in the same file to change the longest comment block astack allows:

```json
{
  "maxCommentLines": 5
}
```

The value is a whole number of 1 or more, and astack ignores anything else. The doc comment limit stays at 12 unless `maxCommentLines` is higher.

## Failure handling

The hooks fail open. When something goes wrong, the tool call goes ahead as if astack were not installed:

- A hook of `bin/astack` exits 0 when it finds no Node or Bun runtime, or when it fails on a Node older than 22. It writes one line to stderr that says so. Each other command exits 1.
- To deny, astack exits 2 and writes the reason to stderr. To add a note, it exits 0 and prints JSON. Otherwise it exits 0 and prints nothing.
- A handler that fails gives no verdict. The verdicts of the other handlers still apply.
- Unreadable input, a file it cannot tokenize, an `Edit` whose `old_string` does not match, and any internal error all pass silently.
- The outbound guard refuses a GitHub text write when it cannot check the text against the deny list.
- Each hook has a 10-second timeout, and Claude Code lets a timed-out `PreToolUse` hook through.

A typical edit takes about 30 ms under Node and about 10 ms under Bun. Most of that time is runtime startup.

The hooks cover Claude's `Edit`, `Write` and `Bash` tools. They do not see files that other tools or people write, so run `astack check-comments` and `astack check-types` in CI when you need a guarantee.

## Run the checks yourself

`bin/astack` is on the Bash tool's `PATH` while the plugin is enabled. Outside Claude Code, run it by path. `astack check <name>` and `astack check-<name>` run the same check. Add `--help` or `-h` to a command or a check to print its usage and summary.

```sh
astack check-comments                 # working tree, staged and untracked files against HEAD
astack check-comments --staged        # the staged diff only
astack check-comments --base main     # HEAD against its merge base with main, for CI
astack check-comments --json          # machine-readable findings
astack check-types                    # the count rule of the type hook, on the same changes as check-comments
astack check-types --base main        # HEAD against its merge base with main, for CI
astack check-ticket ticket.md         # or - for stdin; --bug or --feature forces the type, --template <name> picks the repo template, --no-template skips it
astack check-pr body.md               # uses the repo's PR template when there is one; --template <name> picks one of several
astack check-plan docs/plans/x.md     # add --base main in CI, --strict before a plan goes active
astack check-plan --all               # every plan, plus the ones that are stale or ready to delete
astack check-plan --template          # a plan to start from; --template=programme or --template=brief
astack check-plan --as docs/plans/x.md -               # plan-mode text on stdin, checked under the path it gets after approval
astack plan-ticket docs/plans/x.md S1                  # the tracker body of a unit: umbrella, S1, B07/S2, Q3, or --frontier --out [<dir>]
astack plan trail x start "<decision>" "<why>" "<evidence>" "<result>"
astack plan draft x "<title>" "<why>" # an out-of-scope finding for the owner to file
astack plan delegate docs/plans/x.md on                # the delegation grant: delegate on, checkpoints report
astack plan keys docs/plans/x.md < keys.json          # write filed tracker keys back into the plan
astack plan attended                  # attended, or unattended in a headless or SDK session
astack session start docs/plans/x.md  # then checkpoint, handoff, resume
astack board docs/plans/x/index.md    # drain first, the startable frontier, the WIP cap
astack skill-path astack:arena        # the SKILL.md path of an installed plugin skill
astack check-ste docs/x.md            # or - for stdin; --mode advise, --json, --profile <file>, --surface commit, --old <file>
astack check-migrations supabase/migrations --db <url> --reset "supabase db reset" --allow-pending   # the stack against the files of the branch
astack doctor                         # the runtime, the copies of each tool, Codex trust, duplicate skills, the profile and 7 days of hook findings
astack print codex-agents ~/.codex/AGENTS.md           # that file with the astack block in it; also print cursor-install
```

`check-comments` prints one line per finding and exits 1 when any finding is a deny. `check-types` prints each rise with its new lines and exits 1 when a deny count rises.

`check-ticket` and `check-pr` exit 1 when a heading is missing. `check-plan` prints `file:line: message` per problem and exits 1 on errors, and on warnings under `--strict`. A note, such as the size of a plan or the step count of a session, never fails. `plan-ticket` prints ticket bodies that `check-ticket --no-template` accepts, and `--out` with no directory writes them under the git common directory. `plan trail` appends a row to the plan's decision trail under the git common directory, which every worktree shares. `skill-path` exits 1 when the skill is not installed. When the skill does not hold the file, it prints the one `.md` file of its `references/` or `playbooks/` folder with the same base name. It exits 3 when no single file matches, and lists the `.md` files of those folders. `check-ste` exits 1 when a deny rule fires. `check-migrations` reads `supabase_migrations.schema_migrations` through `psql`. It exits 1 when an applied body differs from its file. It also exits 1 on a version with no recorded statements, and on an applied version with no file. Without `--allow-pending`, a file that the stack did not apply also fails. It prints the `--reset` command for the owner and never resets the stack.

## Build

The CLI source is in `src/astack/` in the astack source repo. `bun run bundle` writes `bin/astack.js` for Node, and Bun also runs it. `bin/astack` is a small POSIX launcher that finds a runtime and runs the bundle.
