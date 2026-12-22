# astack for Grok Bot

This folder holds 30 skills for Grok Bot, including `astack-rules` and `astack-sync`.

Grok Bot gets no hooks. Grok Bot has no hook support, and this plan has no team marketplace. So nothing enforces the astack rules in Grok Bot. Git hooks and CI that run the astack CLI are the only gates for its work.

## Install

The `astack-sync` skill installs and refreshes the skills from the public repository.

1. In a chat with the bot, paste the text of `skills/astack-sync/SKILL.md`. Ask the bot to save it as a private skill.
2. Run `/astack-sync`. The bot saves each skill in this folder as a private skill.
3. Run `/astack-sync` again after each release. Check each skill and its reference files even when the version matches.
4. Enable the saved skills for this Bot under `Connect apps` and `Private skills`.
5. Read one imported reference file and run the CLI before you report a complete install.

`skills/astack-rules/SKILL.md` holds the astack rules. Ask the bot to add its text to the bot memory too. Then the rules apply when no skill runs.

The skills run the `astack` CLI. The bot can run it from the published package:

```sh
bunx github:vahaah/astack#v0.6.4 --help
```

Version: 0.6.4.

Source: https://docs.x.ai/grok-bot/skills-routines-and-automations
