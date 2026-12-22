---
name: "astack-leaving-pr-comments"
description: "Format each GitHub comment that an agent posts for the owner. Use before you post a PR comment, an inline review comment, a reply to a reviewer or a bot, or a dismissal reason."
license: "MIT"
metadata:
  astack-version: "0.6.3"
  source: "astack"
---

# Leaving PR comments

Use this skill for each comment that you post on GitHub for the owner, as the description lists.
Do not use it for a PR body or a commit message.
Do not use it for text that the owner gives word for word with no attribution.
Do not use it for a comment in a machine format that another skill or a tool defines.
An example is the `proof.pr_comment` comment of `astack-pr-review-hardening`, which starts with its heading.

This skill gives no permission to post.
The owner gates of the rule card still apply, such as a message to a client.

## Start with the attribution note

Put this GitHub note callout at the top of each comment:

```md
> [!NOTE]
> 🤖 **<model> responding on behalf of <login>**

<reply>
```

- `<model>` is the human-readable name of the model that wrote the comment. Take it from the harness, the runtime info or the model catalog. Never use a raw model id.
- A model name that the harness reports is public, also when it is new to you. Never leave it out or change it.
- Use the name of the harness only when no model name exists. Never guess a model name, and never write the name of another model.
- `<login>` is the GitHub login of the owner. Read it at run time with `gh api user --jq .login`.
- Never write a login from memory, and never store it in a file of the repo.
- Keep the attribution inside the note and the reply outside it.
- Start the context line with the robot emoji.
- Add no rule, heading, signature or second attribution.

The note is part of the posted comment, not astack text.
So the astack rule against emoji and bold labels does not apply to it.

## Write the reply

- Give the conclusion first.
- Cite the code, the behavior, the check or the reproduction that supports it.
- Keep it short. Leave out thanks, filler and status reports.
- Keep verified facts apart from judgment.
- Write it in STE. Follow Replies of `astack-mode`.

## Post it

1. Examine the full comment for secrets and private details. Include quoted text and attachments.
2. Make sure that the quote lines and the blank lines of the final Markdown render as you expect.
3. Write the final Markdown to a file. Run `astack check ste <file> --surface pr` on it. Fix each deny finding. No hook examines the `gh api` calls below.
4. Write the comment to a JSON file with one `body` string. Never put comment text in a shell command.
5. Post a top-level PR comment with `gh api --method POST repos/<owner>/<repo>/issues/<pr>/comments --input <file>`.
6. Post a reply on a review thread with the reply call in `playbooks/babysit.md` of `astack-mode`.
7. Make sure that GitHub returned the `html_url` of the comment.
8. Resolve a review thread only after its reply posted.
