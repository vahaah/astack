# The type hook

When the repo enables type checks, the hook compares pattern counts before and after each change to a TypeScript file.
A higher deny count rejects the change, and the message gives the fix. Old findings never block.
`astack check-types --help` names each pattern.

The hook skips `*.d.ts`, `*.gen.ts`, `*.generated.*`, `generated/` paths and Supabase type output.
It also skips a file with `@generated` or "DO NOT EDIT" in its first 5 lines.
It skips a scratch file outside the project when no folder at or above it holds `.git` or `.astack/profile.json`.
A commit of a scratch file still gets the check.
Set further repo exceptions in `.astack/profile.json`:

```json
{
  "types": {
    "skip": ["legacy/**"],
    "allow": [
      { "paths": ["packages/kernel/src/fake.ts"], "kinds": ["cast"], "reason": "test fake" }
    ],
    "extendsAllow": ["^Base[A-Z]\\w*Error$"]
  }
}
```

`skip` contains globs for files that the hook leaves unread.
An `allow` entry requires paths, kinds and a reason.
The hook ignores an incomplete entry.
Kinds are `any`, `cast`, `non-null`, `ts-ignore`, `ts-nocheck`, `ts-expect-error`, `banned-type`, `enum` and `extends`.
Keep one kernel file per repo in `allow` for a `fake<T>()` test helper and DOM guards.
`extendsAllow` contains regular expressions for additional class bases.

For a manual check, use one of these commands.

```sh
astack check-types                 # the working tree, the staged and the untracked files against HEAD
astack check-types --staged        # the staged diff only
astack check-types --base main     # HEAD against its merge base with main
astack check-types --json          # the findings as JSON
```

The command exits 1 when a deny count rises in any file.
