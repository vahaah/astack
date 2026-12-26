---
name: "astack-setup"
description: "Configure requested tracker, label, domain or model settings without changing unrelated preferences."
license: "MIT"
metadata:
  astack-version: "0.6.5"
  source: "astack"
  disable-model-invocation: "true"
---

# Set up astack

For `/astack-setup models`, a model choice or a budget change, follow [references/models.md](references/models.md) in place of this process.

Setup is optional. Configure only the requested parts.
Prefer native settings and existing repo workflows. Keep user edits, credentials and unrelated settings intact.

## Process

### 1. Explore

Inspect the repo's existing configuration:

- Check `.claude/rules/*/agent-skills.md`. A generator can place this file beside `docs/agents/`. If it exists, report its configuration and stop.
- Read `git remote -v` and `.git/config` to identify the repository host and repo.
- Inspect root `AGENTS.md` and `CLAUDE.md`. Check for an existing `## Agent skills` section.
- Inspect root `CONTEXT.md` and `CONTEXT-MAP.md`. A repo that already has `GLOSSARY.md` and `GLOSSARY-MAP.md` instead keeps those names.
- Use `CONTEXT.md` as the glossary only when it holds domain terms. If it holds agent context, ask for another glossary name. Draft `docs/agents/domain.md` with that name, and set `plan.glossary` in `.astack/profile.json` to it.
- Inspect `docs/adr/` and `src/*/docs/adr/`.
- Inspect `docs/agents/` for earlier setup output.
- Inspect `.scratch/` for an existing local Markdown tracker convention.
- Look for separate models and rules. A shared noun alone does not establish separate contexts.

### 2. Resolve open choices

Use the repo conventions. Ask only for choices the user needs to make.

#### Section A: Issue tracker

For requested tracker setup, use the existing tracker. Ask for a choice only when it is unclear.

Recommend GitHub when a remote points there.
Recommend GitLab for `gitlab.com` or a self-hosted GitLab remote.
Recommend Linear when the user tracks this repo in Linear.
Otherwise offer these choices, including the user's preferred alternative:

- GitHub uses the repo's GitHub Issues through `gh`.
- GitLab uses the repo's GitLab Issues through [`glab`](https://gitlab.com/gitlab-org/cli).
- Linear uses a team through the Linear MCP tools.
- Local Markdown uses `.scratch/<feature>/`. It suits solo work or a repo with no remote.
- Other trackers, such as Jira, need a one-paragraph workflow from the user. Record that workflow as prose.

Record the choice in `docs/agents/issue-tracker.md`.
The GitHub and GitLab templates include a "PRs as a request surface" flag.
Leave its default off.
Do not raise that choice during setup.
The user can enable external PR discovery later by editing the file.

#### Section B: Triage label vocabulary

Reuse the repo labels. Suggested roles include `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human` and `wontfix`.
An existing label such as `bug:triage` can replace `needs-triage` without creating a duplicate.

#### Section C: Domain docs

Use one root glossary and `docs/adr/` by default.
Write that choice without asking.
Offer multiple contexts only when the inspection found more than one.
That layout uses a root `CONTEXT-MAP.md` with links to per-context `CONTEXT.md` files.
Confirm the layout when you offer that choice.

### 3. Choose the files

Use the instruction file the repo maintains. Avoid duplicate instructions.
When the user asks for a draft only, show the relevant sections and stop.

### 4. Write

Update an existing `## Agent skills` block in place.
Preserve user edits in the surrounding sections.

Include only configured sections from this example.

```markdown
## Agent skills

### Issue tracker

[one-line summary of where issues are tracked]. See `docs/agents/issue-tracker.md`.

### Triage labels

[one-line summary of the label vocabulary]. See `docs/agents/triage-labels.md`.

### Domain docs

[one-line summary of layout: "single-context" or "multi-context"]. See `docs/agents/domain.md`.
```

Create labels only on request, through the existing tracker tools.
For programme maps, the labels are `wayfinder:map`, `wayfinder:research`, `wayfinder:prototype`, `wayfinder:grilling` and `wayfinder:task`.

Choose the seed documents for the requested settings.

- [issue-tracker-github.md](./issue-tracker-github.md) for GitHub.
- [issue-tracker-gitlab.md](./issue-tracker-gitlab.md) for GitLab.
- [issue-tracker-linear.md](./issue-tracker-linear.md) for Linear.
- [issue-tracker-local.md](./issue-tracker-local.md) for local Markdown.
- [triage-labels.md](./triage-labels.md) for label mapping.
- [domain.md](./domain.md) for the domain layout and its consumer rules.

For another tracker, write `docs/agents/issue-tracker.md` from the user's workflow description.

### 5. Done

Verify the saved configuration. Report changes and any unresolved choices.
