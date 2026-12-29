# The type hook

When the repo enables type checks, the hook compares pattern counts before and after each change to a TypeScript file.
A rise of one deny kind in a file rejects the change, even when another falls. The message gives the fix. Old findings never block.
`astack check-types --help` names each pattern.

The hook skips `*.d.ts`, `*.gen.ts`, `*.generated.*`, `generated/` paths and Supabase type output.
It skips a file with `@generated` or "DO NOT EDIT" in its first 5 lines.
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

The hook skips files that match `skip` globs.
An `allow` entry requires paths, kinds and a reason.
The hook ignores an incomplete entry.
Kinds are `any`, `cast`, `non-null`, `ts-ignore`, `ts-nocheck` and `ts-expect-error`, which deny, and `banned-type`, `enum` and `extends`, which only advise.
Keep one kernel file per repo in `allow` for a `fake<T>()` test helper and DOM guards.
`extendsAllow` contains regular expressions for additional class bases.

To check manually, run one of these:

```sh
astack check-types                 # the working tree, the staged and the untracked files against HEAD
astack check-types --staged        # the staged diff only
astack check-types --base main     # HEAD against its merge base with main
astack check-types --json          # the findings as JSON
```

The command exits 1 when a deny kind rises in any file.
