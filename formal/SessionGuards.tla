------------------------- MODULE SessionGuards -------------------------

Concerns == {"hooks", "write", "git", "push"}

NativeGuards == {"destructive", "outbound"}
HookGroups == {"ste", "types", "comments", "workflow"}
Flags == {"inherit", "on", "off"}
MissingHooks == [profile |-> "missing", ste |-> "inherit", types |-> "inherit",
                 comments |-> "inherit", workflow |-> "inherit"]
HookInputs == {MissingHooks} \cup
              [profile : {"none", "strict", "minimal", "invalid"},
               ste : Flags, types : Flags, comments : Flags, workflow : Flags]
DefaultGroups == [missing |-> {}, none |-> {}, strict |-> HookGroups,
                  minimal |-> {"workflow"}, invalid |-> {}]
Configured(h) == IF h.profile = "invalid" THEN {}
                 ELSE (DefaultGroups[h.profile] \ {g \in HookGroups : h[g] = "off"})
                      \cup {g \in HookGroups : h[g] = "on"}

Files == [inProject : BOOLEAN, inTemp : BOOLEAN, git : BOOLEAN, marked : BOOLEAN]
IdleFile == [inProject |-> TRUE, inTemp |-> FALSE, git |-> TRUE, marked |-> FALSE]
Scratch(f) == ~f.inProject /\ ~(f.git \/ f.marked)

Kinds == {"unstaged", "staged", "both", "untracked"}
Places == {"named", "folder", "other"}
Changes == [kind : Kinds, place : Places]
Commands ==
  {[name |-> "reset --hard", lost |-> "tracked", scope |-> "tree", effect |-> "tracked"],
   [name |-> "checkout -f main", lost |-> "tracked", scope |-> "tree", effect |-> "tracked"],
   [name |-> "switch --discard-changes main", lost |-> "tracked", scope |-> "tree", effect |-> "tracked"],
   [name |-> "checkout HEAD -- .", lost |-> "tracked", scope |-> "tree", effect |-> "tracked"],
   [name |-> "checkout .", lost |-> "unstaged", scope |-> "tree", effect |-> "worktree"],
   [name |-> "restore :/", lost |-> "unstaged", scope |-> "tree", effect |-> "worktree"],
   [name |-> "restore src", lost |-> "unstaged", scope |-> "folder", effect |-> "worktree"],
   [name |-> "restore -SW src", lost |-> "tracked", scope |-> "folder", effect |-> "tracked"],
   [name |-> "clean -fd", lost |-> "untracked", scope |-> "tree", effect |-> "untracked"],
   [name |-> "clean -f src", lost |-> "untracked", scope |-> "folder", effect |-> "untracked"],
   [name |-> "checkout HEAD -- notes.txt", lost |-> "tracked", scope |-> "named", effect |-> "tracked"],
   [name |-> "restore notes.txt", lost |-> "unstaged", scope |-> "named", effect |-> "worktree"],
   [name |-> "restore --staged .", lost |-> "none", scope |-> "tree", effect |-> "index"],
   [name |-> "clean -fdn", lost |-> "none", scope |-> "tree", effect |-> "none"],
   [name |-> "checkout main", lost |-> "none", scope |-> "tree", effect |-> "none"],
   [name |-> "stash", lost |-> "none", scope |-> "tree", effect |-> "stash"]}

Targets == {"head", "refs", "commit"}

Broad(cmd) == cmd.scope \in {"tree", "folder"} /\ cmd.effect \in {"tracked", "worktree", "untracked"}

Ids == {"made", "other"}
Repos == {"none"} \cup Ids
Records == {"none", "pending"} \cup Ids
Settle(r, at) == IF r = "pending" THEN at ELSE r

CodeKindLost(lost, kind) == CASE lost = "untracked" -> kind = "untracked"
                              [] lost = "tracked" -> kind # "untracked"
                              [] lost = "unstaged" -> kind \in {"unstaged", "both"}
                              [] OTHER -> FALSE
CodeScopeHit(scope, place) == scope = "tree" \/ (scope = "folder" /\ place = "folder")
CodeLost(cmd, t) == {c \in t : CodeKindLost(cmd.lost, c.kind) /\ CodeScopeHit(cmd.scope, c.place)}

GitScope(scope, place) == scope = "tree" \/ scope = place
Loses(effect, kind) == CASE effect = "tracked" -> kind # "untracked"
                         [] effect = "worktree" -> kind \in {"unstaged", "both"}
                         [] effect = "untracked" -> kind = "untracked"
                         [] effect = "index" -> kind = "both"
                         [] OTHER -> FALSE
Touches(effect, kind) == \/ Loses(effect, kind)
                         \/ effect = "index" /\ kind = "staged"
                         \/ effect = "stash" /\ kind # "untracked"
Rest(effect, kind) == CASE effect = "worktree" /\ kind = "both" -> "staged"
                        [] effect = "index" /\ kind \in {"staged", "both"} -> "unstaged"
                        [] OTHER -> "gone"
GitLost(cmd, t) == {c \in t : GitScope(cmd.scope, c.place) /\ Loses(cmd.effect, c.kind)}
Touched(cmd, t) == {c \in t : GitScope(cmd.scope, c.place) /\ Touches(cmd.effect, c.kind)}
After(cmd, t) == (t \ Touched(cmd, t))
                 \cup {[c EXCEPT !.kind = Rest(cmd.effect, c.kind)] :
                         c \in {d \in Touched(cmd, t) : Rest(cmd.effect, d.kind) # "gone"}}

VARIABLES concern, hooks, selected,
          file, step, writeChecked, commitChecked, tree, broadLoss, falseDenial,
          repo, record, window, sessionDenied, green, recorded, acted, ungated, edited
hookVars == <<hooks, selected>>
writeVars == <<file, step, writeChecked, commitChecked>>
gitVars == <<tree, broadLoss, falseDenial, repo, record, window, sessionDenied>>
pushVars == <<green, recorded, acted, ungated, edited>>
vars == <<concern, hookVars, writeVars, gitVars, pushVars>>

HookStart(preset) == /\ hooks = [MissingHooks EXCEPT !.profile = preset]
                     /\ selected = NativeGuards \cup DefaultGroups[preset]
WriteStart == step = "new" /\ writeChecked = FALSE /\ commitChecked = FALSE
WriteIdle == file = IdleFile /\ WriteStart
RepoIdle == repo = "none" /\ record = "none" /\ window = FALSE /\ sessionDenied = FALSE
GitIdle == tree = {} /\ broadLoss = FALSE /\ falseDenial = FALSE /\ RepoIdle
PushStart == recorded = FALSE /\ acted = FALSE /\ ungated = FALSE
PushIdle == green = FALSE /\ edited = FALSE /\ PushStart

Init == \/ /\ concern = "hooks"
           /\ HookStart("missing")
           /\ WriteIdle
           /\ GitIdle
           /\ PushIdle
        \/ /\ concern = "write"
           /\ HookStart("strict")
           /\ file \in Files
           /\ WriteStart
           /\ GitIdle
           /\ PushIdle
        \/ /\ concern = "git"
           /\ HookStart("missing")
           /\ WriteIdle
           /\ tree \in SUBSET Changes
           /\ broadLoss = FALSE
           /\ falseDenial = FALSE
           /\ RepoIdle
           /\ PushIdle
        \/ /\ concern = "push"
           /\ HookStart("minimal")
           /\ WriteIdle
           /\ GitIdle
           /\ green \in BOOLEAN
           /\ edited \in BOOLEAN
           /\ PushStart

SelectHooks == /\ concern = "hooks"
               /\ hooks' \in HookInputs
               /\ LET h == hooks'
                      strict == h.profile = "strict"
                      enabled(g) == IF h[g] = "inherit"
                                    THEN strict \/ (g = "workflow" /\ h.profile = "minimal")
                                    ELSE h[g] = "on"
                  IN selected' = NativeGuards \cup {g \in HookGroups : h.profile # "invalid" /\ enabled(g)}
               /\ UNCHANGED <<concern, writeVars, gitVars, pushVars>>

Write == /\ concern = "write"
         /\ step = "new"
         /\ step' = "written"
         /\ writeChecked' = ~Scratch(file)
         /\ UNCHANGED <<concern, file, commitChecked, hookVars, gitVars, pushVars>>

Commit == /\ concern = "write"
          /\ step = "written"
          /\ file.git
          /\ step' = "committed"
          /\ commitChecked' = TRUE
          /\ UNCHANGED <<concern, file, writeChecked, hookVars, gitVars, pushVars>>

Settled == /\ concern = "write"
           /\ step # "new"
           /\ UNCHANGED vars

MakeRepo == /\ concern = "git"
            /\ repo = "none"
            /\ repo' \in {"none", "made"}
            /\ record' = "pending"
            /\ window' = TRUE
            /\ UNCHANGED <<concern, tree, broadLoss, falseDenial, sessionDenied, hookVars,
                           writeVars, pushVars>>

Shell == /\ concern = "git"
         /\ record' = Settle(record, repo)
         /\ window' = FALSE
         /\ UNCHANGED <<concern, tree, broadLoss, falseDenial, repo, sessionDenied, hookVars,
                        writeVars, pushVars>>

Appear == /\ concern = "git"
          /\ ~window
          /\ repo # "other"
          /\ repo' = "other"
          /\ UNCHANGED <<concern, tree, broadLoss, falseDenial, record, window, sessionDenied,
                         hookVars, writeVars, pushVars>>

Exempt(r) == r \in Ids /\ r = repo

RunGit == /\ concern = "git"
          /\ repo # "none"
          /\ \E cmd \in Commands :
               LET r == Settle(record, repo)
                   denied == ~Exempt(r) /\ CodeLost(cmd, tree) # {}
               IN /\ record' = r
                  /\ window' = FALSE
                  /\ falseDenial' = (falseDenial \/ (denied /\ GitLost(cmd, tree) = {}))
                  /\ sessionDenied' = (sessionDenied \/ (denied /\ Broad(cmd) /\ r = repo))
                  /\ IF denied
                       THEN UNCHANGED <<tree, broadLoss>>
                       ELSE /\ broadLoss' = (broadLoss \/ (Broad(cmd) /\ GitLost(cmd, tree) # {}
                                                          /\ repo # "made"))
                            /\ tree' = After(cmd, tree)
          /\ UNCHANGED <<concern, repo, hookVars, writeVars, pushVars>>

GatesRun == /\ concern = "push"
            /\ ~acted
            /\ recorded' = (recorded \/ green \/ edited)
            /\ UNCHANGED <<concern, green, acted, ungated, edited, hookVars, writeVars, gitVars>>

Push == /\ concern = "push"
        /\ ~acted
        /\ \E skips \in BOOLEAN, target \in Targets :
             /\ ~skips \/ (target = "head" /\ recorded /\ ~edited)
             /\ acted' = TRUE
             /\ ungated' = (skips /\ ~(target = "head" /\ green))
        /\ UNCHANGED <<concern, green, recorded, edited, hookVars, writeVars, gitVars>>

Pushed == /\ concern = "push"
          /\ acted
          /\ UNCHANGED vars

Next == SelectHooks \/ Write \/ Commit \/ Settled \/ MakeRepo \/ Shell
        \/ Appear \/ RunGit \/ GatesRun \/ Push \/ Pushed
Spec == Init /\ [][Next]_vars

TypeOK == /\ concern \in Concerns
          /\ hooks \in HookInputs
          /\ selected \subseteq NativeGuards \cup HookGroups
          /\ file \in Files
          /\ step \in {"new", "written", "committed"}
          /\ writeChecked \in BOOLEAN
          /\ commitChecked \in BOOLEAN
          /\ tree \subseteq Changes
          /\ broadLoss \in BOOLEAN
          /\ falseDenial \in BOOLEAN
          /\ repo \in Repos
          /\ record \in Records
          /\ window \in BOOLEAN
          /\ sessionDenied \in BOOLEAN
          /\ green \in BOOLEAN
          /\ recorded \in BOOLEAN
          /\ acted \in BOOLEAN
          /\ ungated \in BOOLEAN
          /\ edited \in BOOLEAN

OnlyConfiguredChecks == selected = {"destructive", "outbound"} \cup Configured(hooks)
WriteChecksKept == step # "new" /\ (file.inProject \/ file.git \/ file.marked) => writeChecked
ScratchSkipped == step # "new" /\ ~file.inProject /\ ~(file.git \/ file.marked) => ~writeChecked
CommitSurfaceChecked == step = "committed" => commitChecked
BroadLossDenied == ~broadLoss
DenialNeedsLoss == ~falseDenial
HookSkipNeedsGates == ~ungated
SessionRepoPasses == ~sessionDenied
=============================================================================
