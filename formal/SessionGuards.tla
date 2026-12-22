------------------------- MODULE SessionGuards -------------------------
EXTENDS Naturals, FiniteSets

Concerns == {"merge", "write", "git", "push"}

PRs == {1, 2}
Clauses == {"merge", "mergeOne", "negatedMerge", "fullSend", "negatedFullSend",
            "fullStop", "other"}
Prompts == {p \in SUBSET Clauses : Cardinality(p) \in {1, 2}}
Sources == {"user", "none", "frame", "machine", "verified", "automatic"}
Authorities == {"turn", "standing", "base"}
BaseAuthorities == Authorities \cup {"unread"}
Channels == {"gh", "mcp", "cocode"}
Runs == {"owner", "wake", "other"}
Modes == {"plain", "fullSend", "fullStop"}

OwnerCovers(said, n) == \/ {"merge", "fullSend"} \cap said # {}
                        \/ "mergeOne" \in said /\ n = 1
PersonTyped(source, attended) == \/ source \in {"user", "verified"}
                                 \/ source = "none" /\ attended
ProfileCovers(authority, n) == \/ authority = "standing"
                               \/ authority = "base" /\ n = 1

ClauseGrant(c) == CASE c \in {"merge", "fullSend"} -> PRs
                    [] c = "mergeOne" -> {1}
                    [] OTHER -> {}
HumanPrompt(source, attended) == IF source = "none" THEN attended ELSE source \in {"user", "verified"}
Withholds(p) == p \cap {"negatedMerge", "negatedFullSend", "fullStop"} # {}
PromptGrant(p) == UNION {ClauseGrant(c) : c \in IF Withholds(p) THEN p \ {"fullSend"} ELSE p}
ModeOf(p) == IF p = {"fullStop"} THEN "fullStop"
             ELSE IF "fullSend" \in p THEN "fullSend" ELSE "plain"
StartsFullStop(p, source) == source # "frame" /\ ModeOf(p) = "fullStop"
NamedPRs(p) == IF "mergeOne" \in p /\ p \subseteq {"merge", "mergeOne"} THEN {1} ELSE {}
EndsLasting(p) == \/ p \cap {"negatedMerge", "negatedFullSend", "fullStop"} # {}
                  \/ "mergeOne" \in p /\ NamedPRs(p) = {}
LastingAfter(held, p, source) == IF source # "verified" \/ EndsLasting(p) THEN {} ELSE held \cup NamedPRs(p)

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

VARIABLES concern, attended, baseAuthority, workingAuthority, said, saidBy, grant,
          mode, merged, unauthorized, stopMerged, mcpMerged, faultMerged,
          lasting, owed, run, stale,
          file, step, writeChecked, commitChecked, tree, broadLoss, falseDenial,
          repo, record, window, sessionDenied, green, recorded, acted, ungated, edited
lastingVars == <<lasting, owed, run, stale>>
mergeVars == <<attended, baseAuthority, workingAuthority, said, saidBy, grant, mode,
               merged, unauthorized, stopMerged, mcpMerged, faultMerged, lastingVars>>
writeVars == <<file, step, writeChecked, commitChecked>>
gitVars == <<tree, broadLoss, falseDenial, repo, record, window, sessionDenied>>
pushVars == <<green, recorded, acted, ungated, edited>>
vars == <<concern, mergeVars, writeVars, gitVars, pushVars>>

MergeStart == /\ said = {}
              /\ saidBy = "nobody"
              /\ grant = {}
              /\ mode = "plain"
              /\ merged = {}
              /\ unauthorized = FALSE
              /\ stopMerged = FALSE
              /\ mcpMerged = FALSE
              /\ faultMerged = FALSE
              /\ lasting = {}
              /\ owed = {}
              /\ run = "other"
              /\ stale = FALSE
MergeIdle == /\ attended = TRUE
             /\ baseAuthority = "turn"
             /\ workingAuthority = "turn"
             /\ MergeStart
WriteStart == step = "new" /\ writeChecked = FALSE /\ commitChecked = FALSE
WriteIdle == file = IdleFile /\ WriteStart
RepoIdle == repo = "none" /\ record = "none" /\ window = FALSE /\ sessionDenied = FALSE
GitIdle == tree = {} /\ broadLoss = FALSE /\ falseDenial = FALSE /\ RepoIdle
PushStart == recorded = FALSE /\ acted = FALSE /\ ungated = FALSE
PushIdle == green = FALSE /\ edited = FALSE /\ PushStart

Init == \/ /\ concern = "merge"
           /\ attended \in BOOLEAN
           /\ baseAuthority \in BaseAuthorities
           /\ workingAuthority \in Authorities
           /\ MergeStart
           /\ WriteIdle
           /\ GitIdle
           /\ PushIdle
        \/ /\ concern = "write"
           /\ MergeIdle
           /\ file \in Files
           /\ WriteStart
           /\ GitIdle
           /\ PushIdle
        \/ /\ concern = "git"
           /\ MergeIdle
           /\ WriteIdle
           /\ tree \in SUBSET Changes
           /\ broadLoss = FALSE
           /\ falseDenial = FALSE
           /\ RepoIdle
           /\ PushIdle
        \/ /\ concern = "push"
           /\ MergeIdle
           /\ WriteIdle
           /\ GitIdle
           /\ green \in BOOLEAN
           /\ edited \in BOOLEAN
           /\ PushStart

Prompt == /\ concern = "merge"
          /\ \E p \in Prompts, source \in Sources :
               IF HumanPrompt(source, attended)
                 THEN /\ grant' = PromptGrant(p)
                      /\ said' = p
                      /\ saidBy' = source
                      /\ mode' = ModeOf(p)
                      /\ lasting' = LastingAfter(IF stale THEN {} ELSE lasting, p, source)
                      /\ owed' = LastingAfter(owed, p, source)
                      /\ run' = IF source = "verified" THEN "owner" ELSE "other"
                      /\ stale' = FALSE
                 ELSE /\ mode' = IF StartsFullStop(p, source) THEN "fullStop" ELSE mode
                      /\ grant' = IF source = "automatic" THEN {} ELSE grant
                      /\ said' = IF source = "automatic" THEN {} ELSE said
                      /\ saidBy' = IF source = "automatic" THEN "nobody" ELSE saidBy
                      /\ lasting' = IF StartsFullStop(p, source) THEN {} ELSE lasting
                      /\ owed' = IF StartsFullStop(p, source) THEN {} ELSE owed
                      /\ run' = IF source = "automatic" THEN "other" ELSE run
                      /\ UNCHANGED stale
          /\ UNCHANGED <<concern, attended, baseAuthority, workingAuthority, merged,
                         unauthorized, stopMerged, mcpMerged, faultMerged, writeVars, gitVars,
                         pushVars>>

Wake == /\ concern = "merge"
        /\ grant' = {}
        /\ said' = {}
        /\ saidBy' = "nobody"
        /\ run' = "wake"
        /\ UNCHANGED <<concern, attended, baseAuthority, workingAuthority, mode, merged,
                       unauthorized, stopMerged, mcpMerged, faultMerged, lasting, owed, stale,
                       writeVars, gitVars, pushVars>>

Lapse == /\ concern = "merge"
         /\ lasting # {}
         /\ ~stale
         /\ stale' = TRUE
         /\ owed' = {}
         /\ UNCHANGED <<concern, attended, baseAuthority, workingAuthority, said, saidBy, grant,
                        mode, merged, unauthorized, stopMerged, mcpMerged, faultMerged, lasting,
                        run, writeVars, gitVars, pushVars>>

EditProfile == /\ concern = "merge"
               /\ workingAuthority' \in Authorities
               /\ UNCHANGED <<concern, attended, baseAuthority, said, saidBy, grant, mode, merged,
                              unauthorized, stopMerged, mcpMerged, faultMerged, lastingVars,
                              writeVars, gitVars, pushVars>>

Merge == /\ concern = "merge"
         /\ mode # "fullStop"
         /\ \E n \in PRs \ merged, channel \in Channels, fault \in BOOLEAN :
              /\ channel \in {"gh", "cocode"}
              /\ ~fault
              /\ \/ ProfileCovers(baseAuthority, n)
                 \/ n \in grant
                 \/ n \in lasting /\ run \in {"owner", "wake"} /\ ~stale
              /\ merged' = merged \cup {n}
              /\ mcpMerged' = (mcpMerged \/ channel = "mcp")
              /\ faultMerged' = (faultMerged \/ fault)
              /\ unauthorized' = (unauthorized \/ ~(ProfileCovers(baseAuthority, n)
                                   \/ (OwnerCovers(said, n) /\ PersonTyped(saidBy, attended))
                                   \/ (n \in owed /\ run # "other")))
         /\ stopMerged' = (stopMerged \/ mode = "fullStop")
         /\ UNCHANGED <<concern, attended, baseAuthority, workingAuthority, said, saidBy, grant,
                        mode, lastingVars, writeVars, gitVars, pushVars>>

Write == /\ concern = "write"
         /\ step = "new"
         /\ step' = "written"
         /\ writeChecked' = ~Scratch(file)
         /\ UNCHANGED <<concern, file, commitChecked, mergeVars, gitVars, pushVars>>

Commit == /\ concern = "write"
          /\ step = "written"
          /\ file.git
          /\ step' = "committed"
          /\ commitChecked' = TRUE
          /\ UNCHANGED <<concern, file, writeChecked, mergeVars, gitVars, pushVars>>

Settled == /\ concern = "write"
           /\ step # "new"
           /\ UNCHANGED vars

MakeRepo == /\ concern = "git"
            /\ repo = "none"
            /\ repo' \in {"none", "made"}
            /\ record' = "pending"
            /\ window' = TRUE
            /\ UNCHANGED <<concern, tree, broadLoss, falseDenial, sessionDenied, mergeVars,
                           writeVars, pushVars>>

Shell == /\ concern = "git"
         /\ record' = Settle(record, repo)
         /\ window' = FALSE
         /\ UNCHANGED <<concern, tree, broadLoss, falseDenial, repo, sessionDenied, mergeVars,
                        writeVars, pushVars>>

Appear == /\ concern = "git"
          /\ ~window
          /\ repo # "other"
          /\ repo' = "other"
          /\ UNCHANGED <<concern, tree, broadLoss, falseDenial, record, window, sessionDenied,
                         mergeVars, writeVars, pushVars>>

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
          /\ UNCHANGED <<concern, repo, mergeVars, writeVars, pushVars>>

GatesRun == /\ concern = "push"
            /\ ~acted
            /\ recorded' = (recorded \/ green \/ edited)
            /\ UNCHANGED <<concern, green, acted, ungated, edited, mergeVars, writeVars, gitVars>>

Push == /\ concern = "push"
        /\ ~acted
        /\ \E skips \in BOOLEAN, target \in Targets :
             /\ ~skips \/ (target = "head" /\ recorded /\ ~edited)
             /\ acted' = TRUE
             /\ ungated' = (skips /\ ~(target = "head" /\ green))
        /\ UNCHANGED <<concern, green, recorded, edited, mergeVars, writeVars, gitVars>>

Pushed == /\ concern = "push"
          /\ acted
          /\ UNCHANGED vars

Next == Prompt \/ Wake \/ Lapse \/ EditProfile \/ Merge \/ Write \/ Commit \/ Settled \/ MakeRepo \/ Shell
        \/ Appear \/ RunGit \/ GatesRun \/ Push \/ Pushed
Spec == Init /\ [][Next]_vars

TypeOK == /\ concern \in Concerns
          /\ attended \in BOOLEAN
          /\ baseAuthority \in BaseAuthorities
          /\ workingAuthority \in Authorities
          /\ said \in Prompts \cup {{}}
          /\ saidBy \in Sources \cup {"nobody"}
          /\ grant \subseteq PRs
          /\ mode \in Modes
          /\ merged \subseteq PRs
          /\ unauthorized \in BOOLEAN
          /\ stopMerged \in BOOLEAN
          /\ mcpMerged \in BOOLEAN
          /\ faultMerged \in BOOLEAN
          /\ lasting \subseteq PRs
          /\ owed \subseteq PRs
          /\ run \in Runs
          /\ stale \in BOOLEAN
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

GrantFromWords == \A n \in grant : OwnerCovers(said, n)
GrantFromPerson == grant # {} => PersonTyped(saidBy, attended)
MergeNeedsAuthority == ~unauthorized
McpMergeDenied == ~mcpMerged
GuardErrorDenies == ~faultMerged
FullStopNeverMerges == ~stopMerged
WriteChecksKept == step # "new" /\ (file.inProject \/ file.git \/ file.marked) => writeChecked
ScratchSkipped == step # "new" /\ ~file.inProject /\ ~(file.git \/ file.marked) => ~writeChecked
CommitSurfaceChecked == step = "committed" => commitChecked
BroadLossDenied == ~broadLoss
DenialNeedsLoss == ~falseDenial
HookSkipNeedsGates == ~ungated
SessionRepoPasses == ~sessionDenied
=============================================================================
