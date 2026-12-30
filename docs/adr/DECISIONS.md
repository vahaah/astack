# Decisions

Each entry is one rule that holds today, in astack language: each line is notation or one STE sentence. `why` gives the reason, `over` the rejected choices, and `by` what holds the rule.
`by review` means that no check holds it. A `gone` line names the successor. The numbered files in this folder are history.
The [decision format](../../marketplace/plugins/astack/skills/domain-modeling/ADR-FORMAT.md) says how to add or change an entry.

## Repo

```adr
0001.D1 plugins marketplace == {astack}
    Each kept item is `astack:<name>`, and astack owns its text.
    call retired namespace {`pstack:`, `flow:`} => validate fails, joined string name too
    scanned = all Markdown in plugin <> rules/   -- no script, no docs/
    legal = {upstream names in credits, plain word flow}
  why full rewrite leaves no upstream text to patch
  over fold pstack only, two systems stay | overlays on ports, each upstream update breaks them
  by tests/old-names.test.ts, scripts/validate.ts#checkOldSkillNames
0001.D2 adopt upstreamChange = handCopy >=> normal astackChange
    No script syncs or ports upstream text.
    An adoption adds the row of 0038.D5 and leaves the snapshot and its pin unchanged.
  why full rewrite leaves nothing patch or overlay applies to
  by tests/frozen-upstream.test.ts
0001.D3 upstream/ = frozen pinned snapshots, never edited
    pin = {repo, path, commit} in `upstream/lock.json` == same fields in UPSTREAMS
    UPSTREAMS = lock sources \\ {cursor-plugin-schemas}
    new lock source => scanned by notice test xor UNSCANNED_UPSTREAMS row holds reason
    file reads upstream/ => file in tests/   -- `upstream/lock.json` too
    scanned = {js, ts, sh, py, `package.json`, shebang file}
    Exception: `scripts/dist.ts` reads `upstream/cursor-plugin-schemas` as dist input.
    The Cursor schemas stay frozen too, and `dist/` never ships them.
  why notice test needs upstream text to find items keeping substantial part
  over delete snapshots
  by tests/frozen-upstream.test.ts, tests/upstreams.test.ts
0002.D1 history publicRepo = new root commit
    privateCommit `notElem` publicRepo
    The private repo keeps its full history and never gets the public remote.
    publicTree = source <> generated install builds
    fixtures {project, machine} = synthetic
    {clientName, localPath, sessionId} `notElem` publicTree
    `bun run neutral` = scan all tracked files, deny list <> LEAK_RULES
    finding = listed name | leak | binary outside upstream/ | unreadable file
    upstream/ skips only leak rules {session-url, session-id}
    exit | finding || deny list {missing, empty} = 1 | wrong argument || no companion folder = 2
    companion = `--companion <dir>` <|> ASTACK_COMPANION_DIR <|> `examples/companion`
    A scan with the example companion reads no owner value, so it clears no public tree.
    Root marketplace manifests point to `dist/`.
  why private history holds client names, local paths, session ids
  over git filter-repo, one missed name stays in each clone | publish private repo
  by tests/neutral.test.ts, tests/source-install.test.ts, docs/runbooks/publish.md
0002.D2 agent = prepareTree >=> scanTree >=> wait
    Only the owner creates public repo and pushes first commit.
    The owner also makes that commit, and the agent only stages the tree.
    candidate = new folder outside source checkout, no old `.git`, no {symlink, gitlink}
    scanTree = {check:drift, check, neutral, secrets}, given real companion
    first commit: parents == 0 && tree == scannedTree
    file edit after scan => scan again
    The file scans read no commit message, author email or tag, so the owner reviews them.
    A clean scan gives the agent no permission to publish.
  why public repo creation = account step
  by docs/runbooks/publish.md
0003.D1 licence astackRepo = MIT   -- owner code, owner text
    Upstream text in an item keeps its own notice, as 0003.D2 says.
  why MIT upstreams need notices anyway; reader meets one licence type
  over other licence, mix harder to read
  by marketplace/plugins/astack/LICENSE, package.json
0003.D2 item keeps substantialPart upstream => `NOTICE` lists item under upstream credit
    credit = copyright line <> MIT licence
    scope = all upstreams astack copies
    substantialPart {skill, agent, rule} = shared run >= 8 words
    substantialPart {src/astack module} = shared run >= 24 words
    SHARED_BOILERPLATE runs {skill, agent, rule} = ignored
    Origins live in `scripts/lib/upstreams.ts`, not in skill text.
    origin | skill = SKILL_ORIGINS | agent = AGENT_ORIGINS | rule || module = PATH_ORIGINS
    forall upstream u. shared run u && u `notElem` origin => test fails
    u `elem` origin && no shared run u => note only
    `bun run build` writes `NOTICE`.
    flat skill `LICENSE.txt` = astack licence <> copyright lines, all origins
    No loaded skill, rule or fragment text holds a credit.
    file rendered by apply holds upstream text => `.astack/NOTICE` in target repo
    npm package in CLI bundle => `NOTICE` holds package licence
    package lacks {version, license, LICENSE file} => build fails
  why MIT asks each substantial copy to keep copyright and permission notices
  by tests/notice.test.ts, tests/dist/real.test.ts, scripts/lib/upstreams.ts#PATH_ORIGINS
0003.D3 copyright {code, text} astack = owner only
    No employer or client has a claim.
  why owner can grant MIT licence only without other claim
  by review
0004.D1 skill = one nonempty H1, first visible block, then substantive body
    H1 = `#` | Setext `===`, outside {fence, HTML comment}
    HTML comment before H1 = legal
    substantive /= {heading, HTML comment, separator, empty fence}
    count H1 == 1; count scannedSkills == 0 => validate fails
    Builds derive from one source catalog.
    catalog = marketplace/plugins/astack <> rules/
    Skill and agent text passes STE deny rules.
    cap steExemptions == 0, never rises
    verbatim = {4 quoted sections `rules/comments.md`, licence text}
    quoted sections = {"Keep clauses", "Suppressions", "Claims that a comment must stay", "Long justifications"}
    quoted section missing || repeated => validate fails
    A quoted section never gets an STE fix.
  why each client build needs full skill body, references, credits
  by tests/skill-shape.test.ts, tests/ste-own.test.ts, tests/build.test.ts
0009.D1 upstream/tstack = commit 11e37a74d0a6868c121cd0910ab2b3bd9873b92a, frozen, pin `upstream/lock.json`
    sync = never
    readers = tests
    later tstack change = handCopy >=> adoptions row, pin unchanged   -- 0001.D2, 0038.D5
    astack rewrites skill text in its own style.
    credit = SKILL_ORIGINS <> `NOTICE`
  why tstack repeats astack machinery, uses one harness, names vendor models
  over install tstack beside astack, two rule sets on same PR
  by tests/upstreams.test.ts, tests/frozen-upstream.test.ts, scripts/lib/upstreams.ts#SKILL_ORIGINS
0009.D2 keptTstackNames userOnly = {council, full-send, full-stop, `sol-loop`, catch-up}
    keptTstackNames modelStarts = {leaving-pr-comments}
    userOnly => `disable-model-invocation: true`
    Skills read a userOnly skill by path with `astack skill-path`, never with the Skill tool.
    text tells model run userOnly skill => validate fails
    folded skill -> mode file
      | babysit-pr = playbooks/babysit.md
      | file-pr = references/create-pr.md
      | takeover = playbooks/session-pickup.md
      | modernize = references/refresh.md
  why owner gets tstack trigger words under astack gates
  by control:sc-folded-gone, control:sc-catch-up, scripts/validate.ts#checkPluginNames
0009.D5 modelName skillText = family alias | seat value, never versioned   -- 0038.D6
    seats council = userNamed <|> role `council members` <|> native
    no independent reviewer => local review, names gap, claims no consensus
    reviewer `sol-loop`, count == 1
    | external on request || repo setting = userNamed <|> first value role `sol-loop reviewer`, family /= family sessionModel
    | otherwise = native
    twoProviderPreset, role line absent => reviewer = `claude` if session OpenAI, else `codex`
    external seat => follow `arena/references/external-seats.md`
    missing seat || no otherFamily value => report blocker, `sol-loop` stops
    Never put another model in its place.
    {timeout, error, no reply} /= approval
  why model rename makes skill text wrong; role lines hold choice
  over vendor model names in skills
  by control:sc-model-id, marketplace/plugins/astack/skills/arena/references/external-seats.md, marketplace/plugins/astack/skills/sol-loop/SKILL.md
0009.D6 attribution agentPrComment = requiredBy user <|> requiredBy repo <|> requiredBy host <|> none
    agentPrComment = comment | inlineReview | reply | dismissalReason
    Agents never guess identity or model.
    default = draft; post => userAuthorizes
    Supplied wording stays unchanged.
  why repo can treat PR comment as client message, so repo rule decides
  by marketplace/plugins/astack/skills/leaving-pr-comments/SKILL.md
0013.D1 keep part = uses30d part > 0 || liveDependent part   -- skill, agent, command, module
    liveDependent part = (code | route | test | acceptedAdr) needs part
    Tests of the part itself do not count as dependents.
    uses30d counts Claude Code and Codex history.
    uses30d == 0 => positiveControl: known used part, count > 0, same {window, history}
    mayFold skill = home already routes work && uses30d <= (3 if wrapper, else 2)   -- not wrapper: 0038.D1
    fold => home takes needed rules
    cut || fold => routes name home
    (cut || fold) skill, origin mattpocock/skills => scripts/lib/duplicate-skills.ts: name in `cutSkills` && `flowSupersedes` name = [home]
    home == Nothing => `flowSupersedes` name = [name], report "astack ships no successor"
    verdict cutSkill == not-in-flow, all sources => no removal command
  why 61 skills held 150701 words; 11 skills had 0 use yet cost review, tests and words
  over keep until person asks: no person asks
  by control:wb-successor, control:sc-no-stale-name
0013.D2 `bun run budget` fails <=> count > cap || skill lacks cap || longestLine file > lines cap
    caps = scripts/lib/budget.json {total, skills, lines}
    count = `wc -w` marketplace/plugins/astack/skills/<skill>/**/*.md, per skill && total
    `lines` names only `AGENTS.md`, and its unit is characters.
    fail => exit 1, names {skill, total, file}
    count < cap || cap names gone skill => note && pass
    `bun run check` runs the gate.
    The last commit of a cut PR runs `bun scripts/budget.ts --lower`.
    `--lower` only lowers caps, also line caps, and drops gone skills.
    `--lower` && (count > cap || skill lacks cap) => still exit 1
    new skill || raise cap => hand edit budget.json
    raise cap skill => same PR moves text in && total falls > raise   -- reviewer enforces
    Total cap never rises.
    The budget judges size only, and a judgment edit also needs 0046.D3.
  why no gate stopped growth of skill text
  over lint warning on size | total cap only: one skill grows while another shrinks | fail on cap above count: each commit edits cap
  by control:wb-total-over, control:wb-lower, control:wb-no-cap, control:wb-line-over, model:WordBudget.PassWithinCaps
0013.D3 cutSkills = {wait-what, wizard, blast-radius, correct, create-verification-skill, maintain-verification-skill, to-spec, to-questionnaire, implement, implement-spec, triage}
    cutParts = {researcher agent, astack orch, `migration.ts`, `docs/migration.md`, plan move, plan import, hook tool codex, hook tool grok-build}
    home | {to-spec, triage} = write-ticket
      | implement = mode
      | implement-spec = plan
      | correct = mode playbooks/reflect.md `## Correct`
      | other cutSkill = Nothing
    folded -> home, verdict == not-in-flow too
      | research = plan S1
      | improve-codebase-architecture = codebase-design `## Survey`
      | prototype = mode playbooks/prototype.md `## Person-judged prototype`
      | writing-for-agents = mode playbooks/authoring-a-skill.md
      | to-tickets = plan S5
      | wayfinder = plan references/programme.md
    Label `wayfinder:map` and `astack plan keys` stay.
    Codex and Grok Build run `astack hook claude-code`.
    `astack hook` {codex, grok-build} => exit 0, no check
    other cut command => exit 2
    delete `astack orch` store on ownerDisk => ownerAsks
    Only `bun run dist` runs `claude plugin validate`, with `--strict`.
    claude `notElem` PATH => {dist, validate} print SKIP && exit 0, never PASS
  why each part had 0 use in 30 days or no caller
  by control:wb-validate-skip, control:wb-successor, tests/astack/registry.test.ts, scripts/dist/external.ts#claudeValidate
0023.D1 heavyTestFile = 1 template repo per distinct seedInput, built on first use, own folder
    helper = tests/git-template.ts {buildTemplate, copyRepo, commitTree, removeTemplate}
    new fixture clones || pushes => use helper
    build = own mkdtemp folder: write `build` >>= rename `template`
    build throws => no template, no build folder
    test copy = copy {files, links, modes} >>= point git config at copy >>= refresh index
    `repos` in spec == all repos, bare origin too => test pushes stay in copy
    unlisted repo keeps dead build path => push fails, index not refreshed
    new copy => `git diff-index --quiet HEAD` passes
    commits differ per test => 1 `git fast-import` stream >>= `git checkout -f`
    Commits have fixed past dates, so equal specs give equal commit ids.
    A copy never changes template, template origin or another copy.
    The test file removes its template.
    proofRepo = exempt   -- change-proof fixture, TLC sets test time
  why ci-pins files spawned git 6 or 7 times per fixture repo, 174 repos per run
  over `git clone --shared`, shares objects | one repo per file, shares commits | add and commit per branch, 53 to 71 ms | object writes in process, need git library
  by control:fx-isolate, control:fx-atomic, control:fx-index, control:fx-tree, control:fx-own-dir, model:FixtureIsolation.TemplateUnchanged
0023.D2 checkCompanion :: Args -> ScanRunner -> Report   -- scripts/check-companion.ts, Report = {code, out, err}
    realScan tests = {scan findings, overlay reset}: run script, take heavyTestTimeout
    Other tests call `checkCompanion` in process with a stub scan.
    exit | usage error || companion not found = 2
    | problems /= [] || ProjectConfigError = 1
    | otherwise = 0
    ProjectConfigError => caught, out == [], message in err; other error => rethrown
    real scan fails, prints no `(fail)` line => 1 problem, exit 1
    0 project configs => problem, exit 1
    No environment switch skips the scan.
  why test file started nested profile scan 8 times; user can set env switch
  over environment switch that skips scan
  by control:fx-real-scan, tests/check-companion.test.ts, scripts/check-companion.ts#checkCompanion
0023.D3 timeout {test, hook} = bun default 5 s
    `package.json` `test` and `check:fast` pass no `--timeout`.
    test takes heavyTestTimeout (20 s) <=> runs TLC || scans whole tree || builds whole tree || starts nested `bun test`
    heavyTestTimeout = 1 shared budget, import tests/heavy-test.ts, passed per test
    other slow test => make faster, never raise timeout
    real gitleaks tests in tests/secrets.test.ts = 120 s
    test copies whole tree => removes copy in test, not `afterAll`   -- hook limit 5 s
    test runs many CLI cases => 1 test per case
  why raised timeout hides slow test
  over file-wide `setDefaultTimeout` | budget per slow test, each hides different slow test
  by tests/heavy-test.ts#heavyTestTimeout, tests/secrets.test.ts#realScanTimeout, package.json
0024.D1 programmeState = {plan, `astack board <index>`, tracker, git}
    Orchestrate keeps no store, status or orders file, and its text names none.
    words orchestrate.md <= 400
    loop = [board,openPrs,briefs,start,merge,board]
    brief complete before session start; missing field => silent failure
    start = `astack session start <plan> <session>`; sessions <= 5
    workers => userAsks && hostPermits, else sequence
    completion = queueEvent; current {brief,merge,gate} finishes first
    writers == 1 per branch, per worktree
    Never resume agents to probe them.
    2 retries => abandon unit, plan around
    scope verdict = 1 prHead; new head cancels verdict
    greenCI = verdictInput only
    findingOutsideFrontier => `astack plan draft <plan> <title> <why>`; fix <=> blocks frontier
    escalate = {irreversible,productCall,deadEnd,ownerGate}, never {rebase,retry,flakyCI,reviewThread,formatFix}
    irreversible = {sharedForcePush,deploy,deletion}; productCall = noExperimentSettles; deadEnd = staysAfterReplan
    ownerGate => route other work around, continue
    stableOrder => {briefTemplate,repoProfile,decision}
    new {trail,agentRecord,resumeNote} => ~/.local/state/agent-store/<slug>/
    read = agent-store <|> ~/.local/state/pstack/<slug>/
    oldFile => appendInPlace
    astack moves and deletes no store data.
    Apply permits edits in both store folders.
  why orders file grew to 1077 items, 751891 bytes, and no session read playbook
  over keep store text | delete playbook, as pstack did
  by control:or-no-store, control:or-kept-rules, tests/supervision-text.test.ts, scripts/lib/settings.ts#sharedAllowRules
0024.D2 ask `elem` {"status", "where are we", "what waits on me"} => Status part, mode resume.md
    card row = {"status", "what waits on me"}; "where are we" = routes.md only
    A status ask only reads, starts no work, and changes no file, branch, PR or ticket.
    first run commands under "Read the state", resume.md
    programme => also `astack board <index>`
    waitingItem = ownerOnlyCall, such as {unapprovedPr,openQuestion,draftFinding,ownerGate}
    unapprovedPr = PR lacks required approval; draftFinding = printed by `astack plan draft <plan>`
    reply = opener {somethingWaits,nothingWaits} <> 1 line per item {link,call,pick,risk,evidence}
    items share call => call, pick once, then 1 line per item, riskiest first
    failedRead {gh,board} => own line, no stop
    unreadFact = "unknown"
    Never replace an item with count or link, and never drop one in silence.
    {"catch up", "catch me up"} => astack:catch-up   -- 0038.D3
    `astack session handoff` prints no question count (0037.D5).
  why status asked 11 times, no route matched, and resume started work; question count hid waiting PRs
  over new card row: card holds 40 of 40 lines | link to PR comment | new skill: resume reads give each fact
  by control:cu-list, model:OwnerCatchUp.CatchUpListsEach, control:handoff-names-no-count
0024.D3 checkpointReply programme = result <> nextStep <> waitingItems, in order
    waitingItems
    | count <= 3 = name all
    | count > 3 = count <> pointer "status", no names
    home = mode SKILL.md "Checks and replies"; orchestrate.md points at home, repeats no item rule
    orchestrate checkpoint = checkpointReply <> boardCounts
    statusAsk => Status list 0024.D2, all items, no cap
  why count alone hides each PR that waits on owner
  by control:cu-checkpoint, model:OwnerCatchUp.CheckpointHidesNothing
0025.D2 scan texts = {plugin *.md, rules/*.md, companion hardening profiles}
    readsPr line = {`gh pr view`, `gh pr list`, `gh pr status`, `gh pr checks`, `gh pr diff`} | `gh api` <> `pulls` | `headRefOid`
    `gh pr create` || `gh pr merge` alone => no PR read
    readsPr text || runs headCheck text => headLine in text
    readsPr text => {manualCheck, old no-PR rule} notElem text
    {`gh pr view`,`gh pr status`} in text => failureLine after headLine
    runs headCheck text => named results `subset` {`ok:`, `no_pr:`, repair}
    babysit.md holds repair = True
    `gh pr list` text => listRule in text, copy `noPrListRule` verbatim, same test file 0025.D1
    listRule
    | exit 0 && empty = no PR
    | failure = print error, stop
    exempt = {engine SKILL.md, engine gate.md, setup seed}, reasons in scan
    line only describes read => row {path, line, reason} in `describesOnly`, companion `profile-scan.json`
    row line notElem file => scan fails
  why check changed in 16 places, and each copy can drift from command
  by control:ph-line, control:ph-later, control:ph-list, control:ph-pair
0031.D9 home decisionFormat = domain-modeling/ADR-FORMAT.md
    `write-docs` links to it, with no copy.
    repo lacks log, holds ADR files => prose shape = newest ADR   -- log move: 0047.D4
    repo holds neither => new log
    astack ships no prose ADR template.
  why two ADR templates existed, one in write-docs and one in domain-modeling
  by marketplace/plugins/astack/skills/domain-modeling/ADR-FORMAT.md, marketplace/plugins/astack/skills/write-docs/SKILL.md
0036.D1 reads (mode, no argument) = [mode/SKILL.md]
    reads routedRequest = [mode/SKILL.md, references/routes.md]
    reads (delegate || unclear role) = [mode/SKILL.md, references/worker.md]
    words (reads delegate) <= 2000 && words mode/SKILL.md <= 1700   -- source words, split at whitespace
    defaults = references/card.md, linked in SKILL.md
    The caps count only the listed files, so `card.md` is not in the count.
    A word count proves nothing about tokens or the behavior of a model.
    compare 2 delegate sets => Briefs A..D in docs/runbooks/skill-load-measurement.md, 3 runs per side
    branch passes <=> all runs keep 4 fixed items && total >= main - 4   -- maximum 72
    fixed item dropped => add rule in worker.md >=> 1 rerun; second miss => stop, ask owner
    `agents/delegate.md` names no other file of the mode folder.
    brief astackDelegate => parent gives mode folder   -- references/subagents.md
    No card row holds all owner words of one `routes.md` row.
    The Fallbacks section of `routes.md` names no mode playbook.
  why each delegate loaded 9 files, 7190 words
  over keep 9-file read set | SKILL.md alone, no worker card
  by control:mr-delegate-set, control:mr-routes-add, control:mr-worker-rule, scripts/skill-load-report.ts#scenarios
0036.D2 mode/SKILL.md holds {routes, playbook table, replies, principle index}
    deleted = {non-negotiables, autonomy, writing-the-reply, delegation, playbooks, comments-triage}.md
    staleName = basename deleted file, all folders || text {"Non-negotiables", "Writing the reply"}, also in prose
    staleName `notElem` tracked {*.md, *.json}
    exempt = {docs/adr/, docs/plans/, upstream/, dist/, CHANGELOG.md}
    deleted rule => home phrase || cut reason   -- 1 row in RULE_HOMES, tests/mode-router.test.ts
    phrase = 3..12 words, exact text in home file
    A change of a home phrase also changes its row in `RULE_HOMES`.
    `mode/SKILL.md` names each file of `playbooks/` one time by its bare name, such as `babysit.md`.
    The form `playbooks/babysit.md` does not count.
    No mode file calls a transcript or a prior trail authoritative.
    {subagents.md, paths-and-wakeups.md} = separate, read only via pointer
  why five files repeated rules one short router can hold
  by control:mr-no-stale-name, control:mr-no-lost-rule, control:wb-facts-playbooks
0036.D3 words worker.md <= 300
    rule 1 = {user <> repo instructions, host permissions, assigned scope, native tools, proof condition, protection, money <> legal limit}
    A rule 1 that loses the scope, native tools, proof, money or legal text fails the check.
    Protect unrelated work, secrets and private data.
    Never spend money or give legal sign-off for the user.
    ChangeProof || STE => user asks || repo requires
    publish || merge || start worker => brief permits && host permits
    merge => 0043.D1
    outcome = brief scope
    Add no extra review round and no tracker work.
    Keep evidence of failures, and separate existing defects from regressions.
    return parent = {changes, results, unresolved decisions}
    assignedProof => cite {record, commands, outcomes, open obligations}
    A summary alone proves nothing.
  why small read set safe only if each delegate keeps fixed limits
  over pstack worker card verbatim, lacks astack limits
  by control:mr-worker-rule, marketplace/plugins/astack/skills/mode/references/worker.md
0036.D4 home principleIndex = mode/SKILL.md
    1 bullet <-> 1 file in principles/references/
    count principles == 24
    count (`<name>` in mode/SKILL.md) == 1   -- whole file, not only index
    A new principle file needs its bullet and a new count in the test.
    `principles/SKILL.md` names no principle.
    It points to mode index and `astack skill-path astack:principles references/<name>.md`.
  why two copies drift and add words
  over two index copies plus tie test
  by control:mr-principle-index
0036.D5 commentTriage = playbooks/babysit.md mode `triage`
    {"comments", "check github comments", "fix CI"} => `triage`
    {"babysit this", "watch this PR", "monitor this PR", "get it green", "merge-ready"} => `drive`
    "address the review-bot comments" => `threads-only`
    {"check on X", "is it green"} => `check`, 1 status pass
    plan still executes => `background` = triage beside plan
    steps `triage` = [5, 7, 8], no `/loop`   -- read PR, classify CI failure, close threads
    pr `triage` = named number, in all commands | pr current branch
    read-only ask => inspect only
    mergeConflict => report, stop, no CI work
    staleBase | `triage` = references/refresh.md
    | otherwise = report
    bytes dist/codex/AGENTS.fragment.md <= 10240
  why triage reference and babysit overlapped heavily
  over fold babysit into triage, breaks babysit.md anchor and drive mode
  by control:mr-no-lost-rule, scripts/dist/targets/codex.ts#FRAGMENT_LIMIT
0049.D1 openSkill :: Work -> [Skill]   -- card table, references/card.md
    open before (first edit <|> answer)
    openSkill {plainQuestion, command, rename, oneLineEdit} = []
    An open skill gives rules and adds no workflow, as 0043.D3 says.
    invocable skill \\ {coding-guide} => row in card
    description skill = "Read before|when|first|for" <> visible work
    changed {card table, description} => rerun evals/discovery; rightSkill < 80% => old text stays
  why right skill open: 99% right acts, none open: 51%; old text opened 18%
  over descriptions alone | card table alone | hook that forces skill
  by control:mr-card-map, evals/discovery/README.md
0038.D1 count skills == 28
    fold nonWrapper => uses <= 2 in 30 days outside astack repo && home already routes work   -- wrapper: 0013.D1
    Home gains missing rules and keeps route words.
    homes folded, mode = {babysit-pr -> babysit.md, file-pr -> create-pr.md, takeover -> session-pickup.md, modernize -> refresh.md, figure-it-out -> autonomous-run.md, show-me-your-work -> decision-trail.md, reflect -> reflect.md}
    homes folded, other = {sharpen -> plan, in-your-own-words -> plan, benchmark-checklist -> principles, recall -> why, architect -> codebase-design, swarm -> arena, interrogate -> pr-review-hardening, setup-models -> setup, control-cli -> control-ui}
    kept = {deslop, leaving-pr-comments, coding-guide, full-stop}   -- more uses || code reads name
    A typed folded command, such as `/astack:architect`, finds no skill.
    staleName = `astack:<folded>` | `astack-<folded>` | `skills/<folded>/`
    staleName `notElem` tracked {md, json, ts, allow, mmd, yaml, yml, sh, py}
    exempt = {docs/adr/, docs/plans/, .astack/proof/, upstream/, dist/, tests/, CHANGELOG.md}
    Role names such as `architect runners` and `swarm workers` stay legal.
  why 22 skills showed 0 uses, 6 more showed 1 or 2, and owner asked fewer
  over keep each skill until person asks to cut it
  by control:sc-code-model, control:sc-folded-gone, control:sc-no-stale-name
0038.D2 start catch-up => person types trigger 0038.D3 || `/astack:catch-up`
    {brief,relay,subagentResult} => never Drop
    Drop || Continue => request permits, else recommend
    The words "catch up" alone permit only a recommendation.
    failed PR read => print, stop
    own = thisWork && author == login `gh api user`
    otherItem => never {close,edit,push}
    comments = {closeReason,1 note on replacementPr}, no other
    post comment => astack:leaving-pr-comments, JSON body file, never `--comment`
    Drop => own && linked obsoleteEvidence; unclear => keep work
    Drop = reasonComment >=> close
    clientMessage comment => ownerItem instead
    Drop keeps {branches,issueReplacedByTeammate,database,paidTunnel,sharedData,uncommittedFiles}
    Drop skips {checkout,headCheck}
    stopProcess => recordedHandle {taskId, PID && command line read first}, never {pkill,killall,port}
    Continue => own && fitsGoal; codeMisfit => push nothing
    Continue = newWorktree >=> `astack check pr-head` >=> merge origin/base >=> verifyIntent >=> greenGates >=> push
    never {mergePr,autoMerge,mergeQueue,`--admin`,rebase,forcePush,`--delete-branch`}
    settleThread => Drop && hostTool && closesSucceeded && commentsSucceeded
    current worktree untouched, no stash
    remove worktree => gates worktree-cleanup.md
  why owner asked it; old own work needs close or update, not only status
  over fold into modernize, model starts it and it rebases | Drop steps inside read-only status reply
  by control:sc-catch-up, marketplace/plugins/astack/skills/catch-up/SKILL.md
0038.D3 route {"status", "where are we", "what waits on me"} = Status part mode/references/resume.md
    Status part only reads and starts no work.
    route "resume" = whole resume.md, continues next step in scope
    route {"catch up", "catch me up"} = astack:catch-up
    `resume.md` has the heading `## Status` and no heading `## Catch up`.
    reply form = 0024.D2
  why name Catch up meant read-only reply, and tstack skill took same name
  by control:sc-status, control:cu-list
0038.D4 council /= `sol-loop`, both stay   -- council: n seats, `sol-loop`: 1 reviewer
    lowValue || redundant test => flag, fix = delete | trim | fold
    reviewer asks test => names realistic defect
    nit || low score => add no test, no helper
    fixes && configured growthCheck => `astack check review-growth`
    {`--base`, `--first-reviewed`} = full SHA, recorded before round 1; ref name || short SHA => fails
    uncommitted work => compare `git diff --shortstat <BASE_SHA>` instead
    A growth warning still exits 0, so read the output for `warn:`.
    warns => cut scope
    still warns => stop, ask owner
    `council N` => target score N
    agrees seat <=> score >= N || no open finding
    `sol-loop` approval = `APPROVE` on current diff && no open {`blocker`, `should`}, never {timeout, error, no reply, spent budget}
    0046.D5 sets rounds and blocking.
    seat name in output = configured value
  why review fixes grow PR, and tests added only clear nits
  over merge sol-loop into council, owner named both commands
  by marketplace/plugins/astack/skills/council/SKILL.md, marketplace/plugins/astack/skills/sol-loop/SKILL.md, tests/skill-consolidation.test.ts
0038.D5 upstream/tstack = frozen pin, 0009.D1
    adopt upstream path => row {path, commit} in UPSTREAMS adoptions   -- {pstack, mattpocock-skills, tstack}
    1 path, n adopted commits => n rows
    new row => `bun run build` writes NOTICE && update tests/upstreams.test.ts
    outSkills = {statechart, create-formal-verification-skill, maintain-formal-verification-skill, ketchup-video, no-prose, reframe, teach}
    statechart compiler = out
    outBehavior = {sharpen returns only prompt, rebase || forcePush by default, delete repro tests}
    outSkill rule taken => existing file, row still allowed   -- 0045.D4, 0046.D2
    reviewed = {full commit SHA, date YYYY-MM-DD} last upstream review
    Next upstream review starts at out lists and at `reviewed.commit`.
  why tstack added catch-up and cut council after astack pin
  by tests/upstreams.test.ts, scripts/lib/upstreams.ts#UPSTREAMS
0038.D6 modelName skillText = alias {opus, sonnet, haiku, fable} | seat {codex[:<model>], gemini[:<model>], cursor-agent:<model>}
    default role = host model, 0043.D3
    Only the `sol-loop` reviewer also takes a `claude` or `claude:<model>` seat.
    seat => role `elem` {arena runners, architect runners, interrogate reviewers, council members, `sol-loop` reviewer, arena cross-judge pool}
    versioned id in Markdown {plugin, rules, templates} => validate fails
    versionedId = id || family <> number, also in seat value, such as "Opus 5.5" || `codex:gpt-6.3-astra`
    The literal text `codex:<model>` passes, and the check reads no other folder.
    setup codex
    | configPinsModel = `codex:<slug>`, first listed by `codex debug models`   -- visibility `list`, by `priority`
    | otherwise = `codex`
    gemini reviewer || judge = `gemini`   -- plan mode picks Pro
    offer `gemini:<model>` => loginPasses && newerProGeneration listed
    A failed Gemini login lists a default catalog, so check the login first.
    rules/pstack-models.md => doctor warns, names `/astack:setup models`, new name rules/astack-models.md
  why model release makes pinned id wrong; host maps alias => newest
  over pin newest ids in skill text, as pstack does
  by control:sc-model-id, marketplace/plugins/astack/skills/setup/references/models.md, control:doctor-model-rule-name
0046.D1 designSkills share core = {parse, step, run, >=>, traverse}
    home core = `astack:types`, Haskell notation; other designSkills cite home
    languages core = {TypeScript, Python, Rust, Go, Swift} in SKILL.md <> {Postgres, Kotlin} in references/languages.md
    How callers use a value picks its structure.
    equations `notElem` skills   -- 0044.D4
    small change => small diff, no new {structure, law, file}
  why owner repos: TypeScript, then SQL, then Swift; notation = shortest rule
  over long guide per language | equations inside skills
  by marketplace/plugins/astack/skills/types/SKILL.md, marketplace/plugins/astack/skills/types/references/languages.md
0046.D2 decide = principles >=> goals >=> evidence
    home = astack:principles
    goals live in {plan, programme index}; evidence steps live in plan references/sharpen.md
    conflict | invariant, goal = invariant wins | 2 equal goals = owner decides
    evidence = primarySource >=> smallest failable trial
    No new skill holds these questions (0038.D1).
    `/reframe`, `/correct` and `/no-prose` live in existing files.
    home
      | `/reframe` = plan references/sharpen.md
      | `/correct` = mode playbooks/reflect.md, part Correct
      | `/no-prose` = mode playbooks/authoring-a-skill.md
      | formalCheck maker = mode references/formal-subsystem.md
  why each new skill costs context on each turn
  over 3 new skills
  by tests/skill-consolidation.test.ts, marketplace/plugins/astack/skills/principles/SKILL.md, marketplace/plugins/astack/skills/mode/references/routes.md
0046.D3 ship skillText = inventory >=> enforce >=> delete >=> compress >=> prove >=> (ship || drop)
    skillText = skill | AGENTS.md | CLAUDE.md | other agentText
    enforce claim = check red on real violation >=> delete claim
    {operational, security} rule: delete text only after check exists
    changedJudgment => frozenEval
    pilot oldText 1 time, unscored >=> freeze {arms,tasks,score,exclusions,keepRule} >=> scored runs
    arms include {oldText,newText,noText}
    newCheck => add arm (newCheck,noText)
    tasks = 2+ real <> 1 negativeControl; runs >= 3 per {task, arm, model}
    returned trials < started trials => run fails
    newArm never opens newText => no verdict, no ledger entry
    gap inside spread = inconclusive = tie
    verdict
      | wins by fixed margin && no task falls = promote
      | tie && shorter = trim
      | loses = reject
      | otherwise = old text stays
    noText ties both => propose cut whole skill, owner decides
    {staleFact,brokenLink,cutDuplicate} => no eval, reason in ledger as `mechanical`
  why unfrozen score bends to result
  by marketplace/plugins/astack/skills/mode/playbooks/eval.md, marketplace/plugins/astack/skills/mode/playbooks/authoring-a-skill.md
0046.D4 ledger evals/skills/ledger.json :: [{skill, tree, date, verdict, evidence}]
    tree = hash all `*.md` files in skill folder, no other file
    add entry: `--record <skill>,... <verdict> <evidence>`, computes {tree, date}
    reason = 1 quoted argument, else cut after first word
    verdict = promote | trim | mechanical; reject => no entry
    evidence | mechanical = reason | otherwise = file in evals/skills/results/
    hash now /= hash last entry || no entry => finding
    `bun scripts/check-skill-evals.ts`
    | `--block` && finding = exit 1
    | unknown argument || invalid ledger || missing result file = exit 2
    | otherwise = Advice, exit 0
    `--older-than <days>` lists skills, no eval || last eval older
    mechanical /= eval
    CI never runs an eval.
    An entry shows that an eval ran on this text. It does not judge the eval.
  why eval costs money and login
  over eval blocks each PR now
  by control:se-changed, control:se-parse, control:se-audit, control:se-cli
0046.D5 blocks finding = liveRepro finding || failedCheck finding
    other finding = note, also lowScore || opinion
    scope = {code-review, council, `sol-loop`}
    rounds review <= 2 || ownerAsks more
    round 2 {code-review, `sol-loop`} = changed code <> open findings; new idea => followUp
    cap reached /= approval, disputed items => owner
    Hardening profile bounds override these defaults.
  why claims with no proof kept loops alive
  by control:sg-review, marketplace/plugins/astack/skills/code-review/SKILL.md, marketplace/plugins/astack/skills/council/SKILL.md, marketplace/plugins/astack/skills/sol-loop/SKILL.md
0046.D6 levels = architecture > type > lint > test > text
    A correction ends in a check at the highest level that works.
    start <=> user says "correct" | "shift left" || user repeats same correction
    "reflect" alone => check = Backlog item
    The check fails on the old mistake.
    class = 2 cases || 1 ownerCorrection
    pattern already common => check fails only on new use
    1 commit per class; same command runs in CI
    Delete the text that the check replaces.
    Never open a PR or push for a correction.
  why text rule repeats, check does not
  by marketplace/plugins/astack/skills/mode/playbooks/reflect.md
0046.D7 stopFor user before {account, secret, purchase, productionDataWrite, clientMessage}
    alwaysOn = {rule card: stopFor, rules/coding.md: ideology}
    ideology = first list in rules/coding.md, 6 rules
    Gardening is opt-in, and nothing in astack starts it.
    garden run = 1 class && 1 PR; person decides, never merge
    no repeated mistake => no PR; last garden PR open => no new run
    garden never changes {publicApi, dependencyMajor, dataFormat}, never pushes default branch
    Never edit a baseline to hide a finding.
  why PR 90 cut owner stops; agent often opens no skill
  by marketplace/plugins/astack/skills/mode/references/card.md, rules/coding.md, docs/runbooks/gardening.md
0046.D8 cap skill rises => text moved in && total words fall
    The budget gate sees no PR, so a reviewer enforces this. 0013.D2 holds the gate.
  why total had no room
  by tests/budget.test.ts
0047.D1 decision = entry docs/adr/DECISIONS.md :: (Id, Claim, Why, Over, By)
    form = `NNNN.Dn <claim>`, more claim lines 4 spaces, {why, over, by} 2 spaces
    separator | over = ` | ` | by = `, `
    claimLine = notation, no period | 1 STE sentence, <= 20 words, period
    count notationLine per entry >= 1
    notationLine holds no {article, auxiliary, modal, conjunction, preposition}; quoted text exempt
    {why, over} hold no article; quote <= 6 words
    words {claim <= 160, why <= 20, over <= 14 per choice}
    required = {claim, why, by}; no rejected choice => no `over`
    place entry = `adr` fence under `## <Context>` (contexts card) | `## Repo`, no code owner
    newEntry <=> costlyReversal && surprisingCode && realAlternatives
    enforceable constraint => type | test; term => CONTEXT.md
    `astack check adr` finds problem => exit 1
  why 45 files, 51354 words; no agent read them before design
  over prose ADR per file | shorter prose
  by control:dl-parse, control:dl-shape, control:dl-language, control:dl-mixed, control:dl-total
0047.D2 id = NNNN.Dn, unique, stable
    new change => NNNN = highest number + 1, then D1, D2
    old prose file NNNN, highest heading Dm => Dn, n > m = split rules
    n < m, no heading Dn => fail
    old prose file NNNN, no such heading => log holds >= 1 id NNNN.Dn, live | gone
    No id of the base leaves the log, and a gone id never returns.
    `gone <id> -> none` | `gone <id> -> <liveId>, <liveId>`
    retire successor => retarget incoming gone lines
    all decision headings in old prose files = live | gone, 1 time
    prose file `Superseded by` => all ids in file gone
    better words, same meaning => edit entry
    changedClaim sameId => note, no failure
    newMeaning => newId && old id gone -> newId
    `astack check adr` checks a changed id or old file only with `--base <ref>`.
    Git holds the history.
    No dated blocks exist.
  why long-lived plans, PRs and manifests cite stable numbers
  over dated edits in place
  by control:dl-change, control:dl-total, control:dl-no-heading, control:dl-split, src/astack/decision-log.ts#totalProblems
0047.D3 by entry = [review] | nonempty list (control | model | source)
    forms = `control:<id>` | `model:<Name>.<Property>` | `<path>` | `<path>#<symbol>` | `review`
    control => `[control:<id>]` marker in test file
    model => registered invariant || registered property, formal/models.json
    source => file exists && (no symbol || symbol in file)
    missing evidence => fail
    prefer control > source > review
    count {controlOrModel,sourceOnly,review}   -- report only, never fails
    The check does not prove that a control fails when its claim breaks. Review examines that.
  why unchecked decisions need visibility
  by control:dl-evidence, control:dl-count
0047.D4 prose ADR file = frozen history
    log at base => not (new prose ADR) && not (edit old file) && not (delete old file) && not (delete log)
    A dated block, a status move or an `Amended by:` line fails too.
    An old file needs no status line, H1 form, index row or back link.
    2 old files, same number => fail
    git ignores untracked log => fail
    exceptions = parts in base file {proofSections, `Domain and effects`, `Invariant audit`}, also new `Invariant audit`
    proofSections = {`Formal claim`, `Category composition`, `Implementation correspondence`, `Verification`}
    status base == Proposed => edit passes, delete passes
    A repo with no log keeps prose template rules (0031.D1, 0031.D2).
    move repo prose -> log => ownerAsks
  why model records and links cite old files; product repos move when owner asks
  over delete old files now
  by control:dl-cli, control:dl-change, control:adr-history, control:dl-ignored, src/astack/adr.ts#amendProblems
0047.D5 manifest cites log id => id live
    manifest ref = {file: docs/adr/DECISIONS.md, decision: `NNNN.Dn`}
    gone id || unknown id => stop, stage domain
    manifest cites prose file => decision `Dn`, 0016.D5
    Plans accept `ADR 0047 D1` and `0047.D1`.
    plan id resolves = live in log <|> heading in prose ADR
    So the plan check also passes a gone id with a prose heading. Never cite one.
  why gone decision governs nothing
  by control:dl-admission, control:dl-plan
0048.D1 migrate repo = mode playbooks/migrate-repo.md, no new skill   -- 0038.D1
    steps = [look, contexts card, decision log, 1 lawful value, state machine on code change]
    1 step = 1 PR
    The owner picks the steps, and no step adds a gate that blocks.
    few short ADRs => no log
    agents read log <=> score log >= score old files, blind exam >= 20 situations
    score lower => old files stay, difference ADR code => dated note in old file
  why trial, 6 short ADRs: log 94.4, files 97.9, only 6% fewer tokens, 17 stale facts found
  over new skill, costs context each turn | convert each repo, trust green check
  by marketplace/plugins/astack/skills/mode/playbooks/migrate-repo.md
```

## Kernel

```adr
0017.D1 src/astack/result.ts exports {ok, err, map, andThen, all}
    map :: (Result x e, x -> y) -> Result y e
    andThen :: (Result x e, x -> Result y e) -> Result y e
    all :: [Result x e] -> Result [x] e
    f >=> g = \x -> andThen (f x) g   -- identity ok
    all rs, input order
    | some error = first error
    | otherwise = ok values
    all [] == ok []
    forall h `elem` {map, andThen}. h (err e) f == err e, f never runs
    laws = {monad andThen, functor map, order all, monoid combine}, on real function
    monoid combine: identity ALLOW; combineAll [] == ALLOW
    controls = tests/property/, fast-check, 100 runs, failure prints seed
    A pass is evidence, not a proof for each value.
    law in .astack/laws.json <-> own control && planted bug   -- 0044.D3
    `astack check laws` never runs the control of `all`.
    new lawFamily => own property control
  why TLA+ Result model never read result.ts, so code defect could not fail it
  over TLA+ model as only witness | both witnesses, two homes per claim | Result class | curried helpers, need banned pipe | tuple overload of all, type-level program
  by control:result-monad-laws, control:result-functor-laws, control:result-all-order, control:verdict-monoid
0017.D5 count generics {map, andThen, all} == 1
    repo adds resultHelperSet => callSites chainingResults >= 3
    code = earlyReturn | resultHelperSet
    `admitChangeProof` keeps early return, because each evidence value has its own type and stage.
    Helpers are not notation wrappers.
  why helpers replace early returns, and domain record reads `>=>` as andThen
  over generic runtime wrappers that only express notation
  by docs/design.md, marketplace/plugins/astack/skills/types/SKILL.md
0032.D2 Ports = {files, git, profile} @ src/astack/ports.ts
    types = {FilePorts, GitPorts, ProfilePorts}
    Node ports never throw.
    failure pathKind = `"missing"` | `"unreadable"`; gitRun = GitResult {ok = False}; isExecutable = False; others = Nothing
    `isScratch`, `relativePath` and `workTree` also answer a path that does not exist.
    path outside projectDir => relativePath = absolute path
    broken profile JSON => readProfile = Nothing, same as absent
    files = {readText, pathKind, realPath, relativePath, isScratch, workTree, listDir, isExecutable, folderId}
    pathKind = file | directory | other | missing | unreadable   -- symlink = other
    git = {gitRun, gitText, gitRoot, gitBranch, gitOrigin, gitChanges}
    profile = {readProfile}
    `ports.ts` exports each node operation under its port name.
  why HookDeps had one readText port, and only decoder got it
  over only readText and one git runner, leaves 19 direct path calls
  by src/astack/ports.ts#Ports, control:ports-total
0032.D3 processPorts = portsFrom NODE_PORTS
    One `Ports` value lives for 1 hook call.
    cache portsValue = {readProfile, gitRoot}, key = canonical folder   -- `/var` == `/private/var`
    absent profile => cached too
    Each other operation reads again on each call.
    No cache lives at module scope.
  why one git commit read profile 7 times
  over cache at module scope, leaks across calls and tests
  by control:ports-profile-once
0032.D7 runProcess :: Program -> [Arg] -> Options -> Result StartFailure ProcessOutput
    Options = {cwd, env, input, timeoutMs, maxBuffer, stdin, output}
    ProcessOutput = {status, signal, stdout, stderr, stopped}
    sync child process in src/astack => runProcess, only `spawnSync` call = process.ts
    Async `spawn` stays outside this rule.
    failed start, such as missing program || missing cwd => StartFailure cause
    nonzero exit => ProcessOutput, not StartFailure
    timeout => ProcessOutput {status = null, signal = `SIGTERM`, stopped = cause}
    full maxBuffer => stopped = cause, status = null | 0
    Status 0 alone does not prove complete output, so read `stopped` too.
    killed by signal => {status = null, stopped = Nothing}
    absent {timeoutMs, maxBuffer} => no limit
    env given => replaces whole environment
    output `inherit` => stdout, stderr empty
    Callers map output to their own contract.
  why 14 spawnSync calls sat in 11 files
  by control:process-run, src/astack/process.ts#runProcess
0032.D8 one copy readOptional = paths.ts
    one copy {gitText, gitValue, currentBranch} = git.ts
    one copy type Env = process.ts
    empty output: gitText = "", gitValue = Nothing
    failed git => both Nothing
    Both trim stdout, so the first `git status --porcelain` line loses its leading space.
    empty means clean => gitText   -- `astack gates run` status
    empty means absent => gitValue   -- plan reads
    detached HEAD => currentBranch = Nothing
  why src held 11 optional readers, 6 gitText, 2 currentBranch and 12 Env types
  over one empty-output rule: gates run reads empty status as clean, plan as absent
  by src/astack/git.ts#gitValue, src/astack/paths.ts#readOptional, src/astack/process.ts#Env
```

## Proof

```adr
0005.D1 In a repo with gate `change-proof`, each change passes `astack check proof` before delivery.
    change = code | config | docs | hotfix | reviewFix | migration
    readOnlyQuestion || gate absent => no proof duty   -- 0043.D3
    gate = one, optional `elem` {absent, false}, `when_changed` `elem` {absent, []}
    command = 1 direct foreground `astack check proof` | `astack check-proof`
    options command `subset` {manifestPath, `--base <ref>`}, count option <= 1
    command holds no {chain, pipe, redirect, variable, envAssignment, `--base=<ref>`}
    launcher = astack path | (bun || node) <> CLI file | (bunx || npx) <> `github:<publicRepo>#` <> (`vX.Y.Z` | fullSha)
    launcher {npm version, branch, short SHA, package script} => reject
    pass <=> exit 0 && last line starts `ok: proof `   -- other exits: 0041.D1
    candidate edit after pass => run again
    `--summary` exits 0 and never admits a change.
    missing {tool, evidence} => delivery blocked   -- java, jar only at R4
    No profile flag or hook preset disables the gate.
  why optional model path cannot enforce proof policy of repo
  over hook as only gate, client failure paths can pass change | disable flag in profile, defeats mandate
  by control:proof-profile-gate, control:proof-missing-manifest, src/astack/change-proof/profile.ts#proofGateIssues
0005.D2 domain manifest = {context, glossary, terms, aggregate, invariants, adrs, controls}, all nonempty
    manifest, all rungs = {`version: 1`, change, base, scope, domain, category, abstraction, model, negative, limits}   -- category: 0018.D10
    context = exact glossary heading | card context, given `domain.plan`
    term = exact text (heading | bold span) in glossary; table cell defines nothing
    aggregate = {path, symbol}, file holds symbol
    invariant = {name, modelRef}, manifest model checks modelRef
    adr = {file, decision}   -- heading: 0020.D1
    decision | file DECISIONS.md = `NNNN.D<n>` | otherwise = `D<n>`
    controls = {matrix, criteria}; criterion => links row; driftFindings matrix == 0
    scopeRow = {path | glob, obligation}, obligation `elem` criteria
    changedPath lacks scopeRow => stop   -- idle: 0016.D8
    {unknownKey, duplicate, emptyText, symlink, path outside repo} => stop
    Only adapters hold I/O, never admission rules.
    status adr = 1 line outside fences, (`Status:` | `- **Status:**`) <> `Accepted` <> optional ` · <stamp>`
    `ChangeProof` owns admission.
    `ReviewRun` owns ledger and review authority.
  why owner requires DDD contracts, and optional model path cannot enforce them
  by control:proof-domain-reference, control:proof-adr-format, control:proof-adr-duplicate
0005.D3 admit R4 = positive complete && (forall mutation. violates claim named by mutation) && {generated, distinct} same in {positive, restored}
    run = fresh, current inputs, checksum-pinned jar, owned temp copy
    complete = exit 0 && distinct > 0 && queue == 0 && no {warning, stderr}
    mutation = `original` once in action -> replacement, never {Init, spec, claim}
    replacement /= original, "" deletes guard
    temporal mutation => count model.properties == 1
    local imports == dependencies; other imports `subset` {Naturals, Integers, Sequences, FiniteSets, Bags}
    config = 1 SPECIFICATION <> manifest claims <> literal constants only
    {storedReceipt, unrelatedModel} /= evidence
    {deadlock, otherViolation, staleInput} => fail
    java >= 17; run <= `ASTACK_PROOF_TIMEOUT_MS` <= 60000 ms
    `ASTACK_TLC_JAR` = absolute path outside repo, same checksum
    model states {bounds, assumptions, relation changedContract}
    fairness /= [] <=> model uses {WF_, SF_}
    relation row = {concrete, modelAction `elem` model actions}
    review judges {domainMeaning, modelRelevance, codeCorrespondence}, never modelPass   -- 0045.D3
    {tests, staticChecks, removalControls} stay required
    editorialDocs => explicit preservationRelation
  why model claims and implementation evidence are separate facts
  over stock retry model each change, proves nothing on changed contract | model checking replaces other gates
  by control:proof-valid-triple, control:proof-wrong-countermodel, control:proof-stale-digest
0005.D4 adopt gate repo = one PR {cliPin, proofFiles, requiredCiCheck, companionGate, branchOverlays}
    order = commit proofFiles >=> apply profile, `--base` = proofFiles commit
    A repo completes its adoption before the next repo starts.
    companionGate command passes `--base <profile base>`, such as `--base origin/main`
    ciProof = all pull requests, no path filter, given `--base <PR base>`
    ciProof runner = java >= 17 <> history holding {manifestBase, mergeBase}   -- no shallow clone
    activeRun => frozenConfig
    migration keeps {ledger, recurrenceHistory, capUse, growthBaseline}
    transition loses one => stop stays visible
    A CI-pin stop stays visible until an authorized install transition.
    CI-pin stop = principledIncompletion, never clean
    authorized transition still needs {proof, all applicable gates}
    delivery => fresh requiredCi candidateHead
    Only the owner sets remote required checks.
    Only the owner grants an install or merge exception.
    `check ci-pins` modes, exits: 0035.D4; proof files beside CI: 0016.D7
    Classification admits nothing, and a failed proof is never advisory.
  why adoption must not reset review state or CI authority
  by control:proof-migration-stop, control:ci-proof-records, docs/runbooks/change-proof-migration.md
0006.D1 proofRequired change => brief, handoff cite one compositionRecord && report evidenceStatus
    proofRequired docs change => record too
    record | plan holds `domain` block = cite `domain.plan`
      | otherwise = `category`
    `domain.plan` && `category` => stop   -- 0018.D10
    category = {carrier, objects, arrows, composites, equality, laws, typedWitness}
    object = {name, link}; link = {path, symbol}, file holds symbol
    arrow = {name, `from`, `to`, link, effects}; ends arrow `subset` objects
    effects `subset` {fs-read, fs-write, spawn, network, clock, env, random}
    repeated {object, arrow, effect in arrow} || unknown key => stop
    typedWitness = file naming symbol per arrow
    abstraction = {hides, callersKnow, relation, alternatives, deletionTest, omitted}
    alternatives = list {name, rejectedBecause}
    [] legal = {composites, laws, effects, omitted}; other lists nonempty
    deletionTest rejects layer lacking useful domain rule
    delegate gets {record, scope, permittedEffects}
    handoff cites {record, adrDecisions, digest, commands, results, openObligations}
    reasoningTranscript `notElem` messages
  why DDD language and mathematical composition answer different questions
  over no category record on docs change
  by control:proof-plan-record-schema, control:proof-category-arrows
0006.D2 composites /= [] => witness {id-left, id-right, assoc}
    law rows {monad, functor, monoid}, `not_applicable`: 0017.D2, 0017.D3; witness form: 0017.D4
    composite = {arrows, op}, count arrows >= 2, adjacent types equal
    op | carrier `elem` {result, promise-result} = `>=>`, [f, g] runs f first
      | carrier `elem` {pure, artifact} = `o`, [g, f] runs f first
    other op => stop
    fields carrier | pure = {} | result = {error} | promise-result = {error, observation, rejection} | artifact = {contract}   -- preserved contract
    carrier pure => effects arrow == []
    change edits map => claims functor
    `result` has one error type, and the first failure wins.
    Reassociation never changes effect order.
    Each law assumes total arrows, so the claim does not cover a thrown exception.
    A passed law control proves nothing about a function that it does not run.
  why label alone establishes no law
  over monad label on each function, function alone = no monad instance
  by control:proof-law-claimed, control:result-monad-laws, control:result-effect-order
0006.D3 categoryNotation `elem` {internalContract, test, model, reviewEvidence}
    Production names use words of their bounded context.
    name lawfulValue = domainNoun <> structure, laws run   -- 0044.D1
    needs production `notElem` {fpLibrary, higherKindedEncoding, genericMonadWrapper, transformerStack}
    helpers {map, andThen, all} = legal   -- 0017.D5
    A repo can choose the `effect` carrier, as 0018.D7 says.
    limits {abstraction, readerLoad} = unchanged
  why internal notation justifies no extra production layer
  over generic runtime wrappers to express notation
  by control:laws-names, marketplace/plugins/astack/skills/types/SKILL.md
0008.D1 optIn = `governingMetadata: "landed-header-value"` in `ratification` (0008.D3); other value => stop schema
    optIn absent => governing bytes equal, no header check
    With `optIn`, only the `Landed` value can differ between integration, base and candidate.
    Delimiter, spacing, line ends, other metadata and body stay equal.
    `optIn` covers only the governing file, so a `Landed` change in the process file fails.
    forall view. one header `Landed: <v>` | `- **Landed:** <v>`, exact case, no indent
    count landedLine wholeFile == 1; lowercase, quoted, listed, fenced lines count
    forall view. line 1 = H1; metadata = lines after H1 before first H2-H6, last line blank
    metadataLine = blank | `Key: value` | `- **Key:** value`; value /= "", no HTML comment
    value = one nonblank line, no {`<`, fence, final `\`}, at most 1 trailing blank
    file holds no {controlChar except tab, lineSeparator, loneCR}
    With `optIn`, malformed files fail, also if unchanged.
    valueChange in run => stale
    semanticReview judges {process authorizes duty, landing true}
  why accepted process updates landing fact while proposal stays Proposed
  over strip metadata globally, hides status edits | free selectors, caller drops authority | duplicate authority record, adds sync duty | patch certificate, proves no fact
  by control:proof-landing-preservation, control:proof-landing-structure, control:proof-landing-process-strict, model:ProofAdmission.LandingAuthoritySafe
0008.D2 ref lacks `ratification` => (Accepted ADR || live log id) && text decision /= ""
    {Proposed, Superseded, Deprecated, missing, malformed, duplicate, fenced} status => reject   -- form: 0005.D2
    gone log id => reject   -- 0047.D5
    heading decision = `### Dn. <claim>` | `### Dn — <claim>`, outside fences
    No profile flag or landing option promotes a status.
    Proposed process => no authority
  why Proposed record as authority lets candidate approve own plan
  over accept each Proposed record | stamp incomplete record Accepted, changes repo meaning | profile bypass
  by control:proof-adr-status, control:proof-ratification-keeps-bare-proposed-records-rejected-by-default
0008.D3 ratification = {kind `integrated-proposal`, process {file, decision}, integratedAt, proofRecord}
    views = {integratedAt, manifestBase, candidate}   -- mergeBase: 0012.D4
    integratedAt = full lowercase commit SHA; integratedAt <= manifestBase <= HEAD   -- ancestry
    forall view. {governing, process} = regularUtf8 file, no symlink, nonempty cited decision
    process bytes equal in all views
    governing bytes equal in all views   -- landing optIn: 0008.D1
    governing == Proposed; process == Accepted || live log entry, in all views
    DECISIONS.md can be the process file, never the governing file.
    This route takes no new or amended proposal, and no process that the same change accepts.
    historyRead = historyGit; missing object => fail   -- 0012.D2
    proofRecord = third file, read only in candidate; new record passes
    proofRecord holds 4 nonempty sections, paths {module, config, matrix}, all arrow names   -- 0016.D6
    {history, proofRecord} changes in run => stale
    semanticReview judges {processMeaning, authorityGrant}; ancestry proves only integration
    Other gates stay unchanged.
  why some repos ratify before code and keep Accepted for finished work
  over clause resolver in mutable records, whole-file evidence = smaller contract
  by control:proof-ratification, control:proof-ratification-refuses-changed-bytes-in-s, control:proof-ratification-binds-an-ignored-proof-record-across-model-execution, model:ProofAdmission.HistoryBound
0012.D1 diffBase | given `--base <ref>` = mergeBase ref HEAD
      | otherwise = manifestBase
    manifestBase = manifest `base`, full commit SHA
    given `--base`, admits => manifestBase `ancestorOrEqual` mergeBase ref HEAD
    no `--base`, admits => manifestBase `ancestorOrEqual` HEAD
    not ancestor => stop stale, names {manifestBase, mergeBase | HEAD}
    no mergeBase => stop stale
    no `--base` && manifestBase < mergeBase origin/HEAD < HEAD => warning, no stop   -- strict ancestor
    `--base HEAD` && cleanTree => empty diff => stop
    readers diffBase = {scopeCheck, both snapshots, registry, minRung}
    readers manifestBase = {ratification history, held manifests 0016.D4}
    diff `check proof` = committed <> staged <> unstaged <> untracked nonignored paths
    A path that only main changed needs no scope row.
    A merge of main or a rebase keeps `manifestBase`, except in 0012.D4 repair.
    receipt prints {manifestBase, diffBase}
    `check ci-pins` applies the same rule to proof records, but reads only committed files.
  why each merge to main made proof of each open PR stale: 59 and 57 stops in one week
  over exact base equality plus `astack proof rebase` | manifest with no base: ratification needs fixed anchor | ancestry in pure core: facts need Git
  by control:proof-base-ancestor, control:proof-base-not-ancestor, model:ProofAdmission.ScopeFromMergeBase
0012.D2 Each base resolution and diff read of `check proof` and `check ci-pins` uses `historyGit`.
    historyGit = git `--no-replace-objects --no-lazy-fetch` && GIT_GRAFT_FILE == ""
    `baseRef` in `scripts/lib/check-base.ts` uses it too.
    git lacks `--no-lazy-fetch` => proof stops, also ordinary proof
    missing object => stop, no fetch
  why replace object or graft can fake ancestry or hide changed path
  by control:proof-base-replace, control:ci-proof-record-replace, src/astack/change-proof/candidate.ts#historyGit
0012.D3 ciRun => passes base   -- scripts/check-proof.ts
    base | pullRequest = origin/<GITHUB_BASE_REF>
      | push defaultBranch = 0049.D2
      | push (tag || branch held by origin/<default>) = HEAD^
      | push otherBranch = origin/<default>
      | local && origin/HEAD holds clean HEAD = HEAD^
      | local = origin/HEAD
    held = HEAD `ancestorOrEqual` tip
    clean = no {changed, staged, untracked} path
    local = event `notElem` {pull_request, push}, also other CI events
    local && {origin/HEAD | HEAD^} unresolved => manifestBase
    pull_request && GITHUB_BASE_REF empty => exit 1
    push branch && payload lacks default_branch => exit 1   -- defaultBranch too, tag exempt
    mergeStyle main `elem` {squash, mergeCommit}
    A rebase merge diffs only its last commit.
  why run with no base and older manifest base puts paths of other merged PRs in scope
  over no base on push runs
  by control:proof-push-base, control:proof-push-payload, control:proof-local-base, control:proof-local-untracked, control:proof-local-fallback
0049.D2 base (push defaultBranch) = payload.before <|> HEAD^   -- scripts/lib/check-base.ts
    payload.before counts <=> 40 hex digits && `ancestorOrEqual` HEAD^
    A stack that lands in one push is one diff, so its top manifest covers the whole stack.
  why six PRs landed in one push, check read only last commit, and main went red
  over 1 manifest per layer, each merge then waits for new CI
  by control:proof-push-before, scripts/lib/check-base.ts#baseRef
0012.D4 authority mergeBase /= authority manifestBase => stop domain
    authority = whole text {governingAdr, processAdr}, ratified reference only
    A move of an ordinary ADR reference gives no such stop.
    no `--base` || mergeBase == manifestBase => no such stop
    file missing at mergeBase => stop
    stop names {adr, manifestBase, mergeBase, repair}
    repair = (base := mergeBase) >>= (integratedAt := commit holding newText) >>= examine change against newText >>= prove again
    integratedAt after repair <= new base   -- 0008.D3
    governingAdr && selected `landed-header-value` && only Landed value differs => no stop
    processAdr change => always stop
  why digest alone hides that main caused stop
  over digest only in ratification stop
  by control:proof-ratification-names-a-base-move, control:proof-landing-base-move, model:ProofAdmission.MovedAuthorityStops
0014.D1 A model stop names its cause.
    The TLC reader splits lines at CRLF or LF and keeps text outside records.
    code 3002 => names {module, first SANY line, column, message line}
    code 3002 && no SANY location => only {exit code, error code}
    failedRun => names {broken invariant | temporalProperty, trace}
    invariant broken in initial state => only {exit 12, error 2107}, no name
    deadlock => error 2114 && trace, no claim name
    several properties => names all, "one of the temporal properties"
    trace = take 20 numberedSteps, step <= 200 chars, then "and <n> more steps"
    loopBack step names target state; stateCount excludes loopBack
    The `negative:` line of a passing run also prints the violated name, state count and trace.
    timeout => keeps stdout; stop gives {distinct states, time} in last complete progressRecord
    The distinct count of a timeout is a lower bound.
    no complete progressRecord => stop gives only deadline
  why stop with bare exit code sent agent to bundled CLI for cause
  over state count only: hides path to broken claim
  by control:tlc-sany-location, control:tlc-violation-trace, control:proof-timeout-progress
0014.D2 staleStop = names (take 10 changed) <> "and <n> more", n > 0
    changed = filter differs ([ratificationHistory, index] <> sort paths)
    path differs = {content, executable bit, link target, added, removed}
    A change inside a submodule or nested repo names only its folder.
    candidateFiles = tracked <> untracked nonignored <> changedPaths <> proofInputs   -- proofInputs also if ignored
    The digest covers all candidate files, also gate rewrite paths.
    The compare runs at each rung, also with no model run.
    HEAD moved => own stop, names both commits, no paths
    manifest edited in run => own stop, "the manifest changed during the proof"
    {formal/models.json, .astack/profile.json} edited after rung read => stop names file
    repair = stop writer | restore gate rewrite, then prove again
    Stage `stale` also holds base stops, such as 0012.D1 and 0016.D4.
  why two digests never showed which file moved
  over gate rewrite paths outside digest: breaks ADR 0005 D3
  by control:proof-stale-paths, control:rl-ladder-window, model:ProofAdmission.StaleStopNamesPaths
0014.D3 stop stage => stderr `rule:` line naming section (STAGE_SECTIONS stage) in proof-contract.md
    STAGE_SECTIONS | {schema, controls} = `Required records`
      | domain = `Domain and decisions`
      | category = `Category and abstraction`
      | rung = `Rungs and models`
      | {model, countermodel} = `TLC execution`
      | stale = `Base`
    `astack skill-path astack:pr-review-hardening references/proof-contract.md` gives that file path.
    one `rule:` line per distinct section
    stdout form fixed == `stop: proof <stage>: <message>`, one line per stop
    Stops that differ only in row index share one line, such as `scope[0-1, 3]`.
    verdict stage = stage (first stop line), not last line   -- order, exit code: 0041.D1
    badArgument => usage error, no `stop:` line
    new stage => row in STAGE_SECTIONS && `Sections` in formal/ProofAdmission.tla
    row = heading in proof-contract.md, new || shared
  why package install of CLI holds no skill files; scripts parse stdout stop line
  over `--explain` flag: only repeats reference | second stdout line: changes 28 pinned stop lines
  by control:proof-stop-section, control:proof-stop-heading, model:ProofAdmission.StopNamesSection
0015.D1 registry exists => (tlc runs <=> rung == R4)
    R4 <=> diff touches {covers, text, modelFile, registry} || registryDiff || tlaLaw || floor == R4
    modelFile = module | config | dependency, registered model
    rung < R4 => java starts == 0 && checks {references, scope, controls} still run
    R0, R1, R2 and R3 run the same proof checks.
    Below R4 the run needs no Java and no jar, and its receipt names neither.
    no registry => 0015.D6
  why TLC reads only model files, so model run cannot see code change
  over TLC on each change
  by control:rl-r0, control:rl-tlc-only-r4, model:ProofLadder.TlcOnlyAtR4
0015.D2 registry = formal/models.json == {models, failClosed, contractOnly, unmodelled}
    model = {name == moduleName, model, negative, records, covers, text, conformance?}
    repeated name || models == [] || unknownKey || badValue, either side => stop rung
    {model, negative} = manifest shape
    covers = code globs; text = skill globs; [] permitted
    glob `*` = 1 folder; `**` || no slash = all depths; no braces
    records = all `.md` files, `Formal claim` names module path, count >= 1
    unmodelled = {path glob, reason, control marker in test}
    conformance = {test, mutation = {file, symbol, original, replacement, defect}}, file /= test   -- run: 0044.D5
    src path cited in record => matches covers
    file mapped by record correspondence => matches covers | text
    audit = dated `## Invariant audit`, first `records` file, 1 row per checked {invariant, property} except `TypeOK`
    row | `restates` = {action, control in test}
      | `independent` = reason in Action column
    only astack tests check {records, stale globs, markers, audit}
  why gate ran only manifest model: merge-guard change never ran SessionGuards
  over globs in profile: repo can lower them | `sync` commit per model: 15 of 20 PRs then conflict
  by control:rl-registry, control:rl-records, control:rl-covers, control:rl-unmodelled-control, control:model-audit
0015.D3 A run starts at most 1 triple per model, also if manifest and path both select it.
    triple = {positive, negatives, restored}
    manifestModel = tree registry entry, same module path
    manifestModel runs manifest {model, negatives}, not registry {model, negative}
    No run stores a verdict.
    admission => reruns selected models
  why verdict cache saves 3.51 s at most and stores state that agent can write
  over cache keyed by model files, jar and Java major | positive-only run for unchanged model: second judge path
  by control:rl-one-run, control:rl-registry-diff, model:ProofLadder.OneTriplePerModel
0015.D4 rung = max {pathRung, lawRung, floor}   -- all changed paths, all laws
    pathRung, first match | registry || modelFile || covers || text = R4
      | failClosed && unmodelled = R1
      | failClosed = stop   -- also Markdown
      | contractOnly = R0
      | otherwise = R1
    path R4 => selects all matching models, one || several
    rename = deleted old path <> new path
    deleted path => base registry entries; other path => tree registry entries
    lawRung | tsc = R0
      | prop readOnlyCap = R2
      | prop = R3
      | tla = R4 && selects model
    law = `law` line, plan block cited by manifest
    manifestModel || tla law model `notElem` tree registry => stop rung, all rungs
    count rungStops per run <= 1, names first uncovered path
    no stop before models => prints `rung: R<n> by <cause>`, cause = first [path, law, floor] at rung
    Registry diff review looks for unlisted paths, which run at R1.
  why change of one Markdown file started same three TLC runs
  over rung picked by author: author is party that gate checks
  by control:rl-rung, control:rung-law, control:rl-deleted-path, model:ProofLadder.FailClosedStops
0015.D5 R4 => manifestModel >>= other selected models, registry order, one by one
    registry order = tree models <> base-only models
    The static plan of each selected model passes before the first Java start.
    start together {positive, first negative, restored}; judge positive >>= negatives >>= restored
    stop stage | negative fails = countermodel
      | {static plan, jar, java, positive, restored} fails = model
    stop => live runs killed, later models never start
    rung < R4 => manifestModel gets static plan check only
    manifest negative = control | nonempty [control]
    registry negative = 1 control
    [control] runs in list order, fresh copy per control, stops at first mismatch
    positive runs == 1 && restored runs == 1 per model
  why gate ran only manifest model, so model of changed path never ran
  by control:rl-select, control:rl-stop-order, control:proof-negatives
0015.D6 registryDiff = git lists registry edit || parsed base /= parsed tree   -- also format-only edit
    registryDiff => R4, runs models base <> models tree, 1 triple per model, manifestModel first
    base lacks registry && tree holds registry => registryDiff
    base holds registry && tree lacks registry => stop rung
    selected model, module missing in tree => stop rung
    failClosed = globs base <> globs tree
    drop model = change1 {registry entry} >>= change2 {module file}
    drop failClosed glob = change1 {glob} >>= change2 {uncovered file}
    drop {unmodelled entry, file} = 1 change
    both lack registry => all changes run manifestModel only, also docs
    With no registry on both sides, the run reads no floor and prints no `rung:` or `model:` line.
  why registry edit that git does not list still changes which models run
  by control:rl-registry-diff, control:rl-hidden-registry, control:rl-registry-gone, control:rl-legacy
0015.D7 floor = max (minRung diffBase) (minRung tree)
    minRung = proof.minRung in .astack/profile.json `elem` {R0, R1, R2, R3, R4}
    profile missing || key missing => R0
    bad value || invalid JSON || other key in `proof`, either side => stop rung
    raise => applies in same PR; lower => applies after merge
    floor == R4 && no model selected => runs manifestModel only
    `proof.minRung` of the project config sets the key, and apply writes it.
  why PR must not lower its own floor
  by control:rl-floor, control:rl-floor-profile, control:rl-floor-render, model:ProofLadder.FloorOnlyRaises
0015.D8 Scope row `modelRefs` is optional and unread.
    unknown name => still admits
    `modelRef` in a `domain.invariants` row stays required, and the model must check that name.
    drop key modelRefs => product repos all on per-change manifest first
    Until then the schema accepts the key.
  why each product manifest holds key, so schema stop breaks each product gate
  over schema stop on `modelRefs`
  by control:rl-schema
0015.D9 stage rung = after controls, before model   -- all stages, exit: 0041.D1
    An earlier stop does not hide the rung stop, except in 0041.D2.
    `ProofAdmission.tla` holds the `rung` stage, and its claim covers R4 admission.
    `ProofLadder.tla` holds the rung rule.
  why rung variable in ProofAdmission multiplies its states
  by control:rl-stage-order, control:rl-stage-order-cli, formal/ProofAdmission.tla
0016.D1 manifest change = `.astack/proof/<change>.json`
    `proof init` sets fileName == field `change`
    `<change>` holds `/` => `proof init` exits 2, writes == []
    `check proof` does not compare the file name with the field `change`.
    Each change adds one new manifest, so two open PRs never edit one proof file.
    A merge of main brings manifests of merged changes.
    A merge of main needs no edit of the own manifest, except in 0012.D4.
    Git can pair a deleted manifest with a similar new manifest as a rename.
    Two such renames conflict in a merge, and `merge.renames=false` merges them.
  why two rewrites of one `.astack/proof.json` conflicted; two new files merged with 0 conflicts
  over git merge driver, cannot merge two full rewrites
  by control:cp-manifest-merge, control:proof-init-stops
0016.D2 given `--base <ref>`: found = {m | m <- folderManifests tree, m `elem` diff mergeBase}
    folderManifest = regular file `*.json` directly under `.astack/proof/`, tracked || untracked nonignored
    diff = {committed, staged, unstaged, untracked nonignored}   -- deleted m `notElem` tree
    run | folderManifests tree == [] = 0016.D10
      | found == [] = Stop schema, names mergeBase
      | count found >= 2 = Stop schema, names files, asks manifest path
      | found == [m], mergeBase holds m = Stop schema, names {m, mergeBase}
      | otherwise = Read m
    repair (edited merged m) = restore m >>= add new manifest   -- then 0016.D4
    Each stop of the manifest search exits 1, but a parse stop at schema exits 2.
  why change never edits merged manifest; main brings manifests of other PRs
  over newest manifest by date, checkout resets file dates
  by control:cp-manifest-base, control:cp-manifest-merged, model:ProofAdmission.OneManifestPerChange
0016.D3 Without `--base`, the run reads the only folder manifest in tree.
    no `--base` => diffBase = manifestBase   -- 0012.D1
    no `--base`, count folderManifests >= 2 => Stop schema, names files, asks `--base <ref>` || manifest path
    search finds m => first line `manifest: <path>`   -- also given `--base` || `--summary`
    path argument || 0016.D10 fallback => no `manifest:` line
    path argument => no search
    no `--base` || path argument => no mergeBase check
    path argument `elem` folderManifests => stale check 0016.D4 runs
    path argument && file missing => Stop schema, exit 1
    A pass with a path argument does not repair a gate that passes no path.
    After a PR that merged main, main can hold two manifests, so a run there needs `--base`.
  why local run has no ref
  over manifest path in profile, each PR then edits profile
  by control:cp-manifest-search, control:cp-manifest-two
0016.D4 A change deletes `.astack/proof.json` and each manifest that `manifestBase` holds.
    m in tree && manifestBase holds m => Stop stale, exit 1, names {m, manifestBase}
    rewritten m => same stop   -- given `--base`, 0016.D2 stops first
    `.astack/proof.json` beside folderManifest => Stop stale   -- also new `.astack/proof.json`
    tree = filesOnDisk; unstaged delete == delete
    Also with `--base`, this check reads `manifestBase`, not the merge base.
    A manifest merged after `manifestBase` stays until the next change deletes it.
    read == `.astack/proof.json` || path argument outside folder => no stale check
    `astack proof init` makes these deletes, as 0041.D4 says.
  why manifest of change stays new file; kept manifests grow folder by one per PR
  over keep each manifest | delete each other manifest, main merge then needs proof edit
  by control:cp-manifest-held, control:cp-manifest-unstaged
0016.D5 ordinary adrRef admitted <=> status == Accepted && prose (span decision) /= ""
    ordinary = no field `ratification`   -- ratified: 0008.D3, 0016.D6
    otherwise => Stop domain
    ref prose ADR: field `decision` == `Dn`
    ref DECISIONS.md: field `decision` == `NNNN.Dn`, entry live   -- 0047.D5; no status read, no span read
    A prose reference never reads the log, so a gone decision still passes but governs nothing.
    span = after heading decision .. next decisionHeading || heading level <= 2
    decisionHeading = 0020.D1
    subsection `elem` span; fenced text /= prose
    A level 3 heading with no decision ID and a fenced heading never end the span.
    A decision with only subsections passes, and a decision with only its heading stops.
    An ordinary ADR needs no proof sections.
    With `category`, manifest arrows still need real symbols and mentions in `typedWitness`.
    With `domain.plan`, 0018.D10 gives the checks.
  why proof sections of ordinary ADRs gave 204 of 256 unique domain stops in 30 days
  over proof record per ordinary reference, one prose copy of arrows per change
  by control:cp-adr-span, control:proof-adr-contract
0016.D6 section title record | span citedDecision holds title = sections title span
      | otherwise = sections title wholeRecord
    sections title = all bodies under exact title, heading level 3..6, joined
    citedDecision = governing `decision`, not process `decision`
    body = text .. next heading level 1..6   -- fenced text counts; fenced title /= heading
    The rule picks the source for each title separately.
    span holds title && body == "" => Stop domain, no fallback
    ratified adrRef => forall t in {"Formal claim", "Category composition", "Implementation correspondence", "Verification"}. section t record /= ""
    section "Category composition" lacks arrow symbol || plan step => Stop domain
    Arrows under another decision do not count when the cited span holds this title.
    wholeRecord lacks path {module, config, matrix} => Stop domain
  why first section of title won, so arrows under second decision stopped
  over stop on repeated section title, stops record with two decisions
  by control:cp-record-decision, src/astack/change-proof/admission.ts#proofSections
0016.D8 A scope row for `.astack/proof.json` or `.astack/proof/*.json` is never idle.
    row `.astack/proof/*.json` covers all folderManifests
    row `.astack/proof/**` = other scopeRow
    other scopeRow, covers no changedPath => Stop controls
    The own manifest and each deleted manifest are changed paths, so each needs a scope row.
    After main deletes the base manifest, an open PR keeps its row.
  why main deletes base manifest, then diff of each open PR loses that path
  by control:cp-manifest-merge, src/astack/change-proof/admission.ts#scopeCheck
0016.D9 home proofSections 0005.D3 = formal/ProofAdmission.md
    home proofSections sessionGuards {0010, 0028, 0029, 0043} = formal/SessionGuards.md
    first `records` {ProofAdmission, SessionGuards} in formal/models.json == same files
    An edit of these sections goes to the `formal/` file, not to the ADR.
    Each other proof section stays in the `records` file that holds it.
  why ordinary ADR governs by decision text, so proof sections sit beside their model
  by control:model-audit, formal/models.json
0016.D10 folderManifests tree == [] => read `.astack/proof.json`   -- also given `--base`
    file missing => Stop schema, exit 1
    The astack repo deleted this file, so a run there with no folder manifest stops.
    The fallback has no merge base check and no stale check, so a change can rewrite the file.
  why product gate that names old file keeps working until its repo moves
  by control:cp-manifest-fallback
0017.D2 laws manifest = claimed <> needed
    scope = `category.laws`   -- `domain.plan`: 0018.D11
    row = {law, status `witnessed`, witness} | {law, status `not_applicable`, reason}
    claimed = status `witnessed`
    needed {id-left, id-right, assoc} <=> composites /= []
    needed {monad-left, monad-right, monad-assoc} <=> carrier `elem` {result, promise-result}
    needed law missing || `not_applicable` => Stop category
    missing other => parses
    needed == {} => `laws: []` parses
    eight old rows => parse   -- all laws except monoid pair
    other carrier claims monad law => Stop category
    repeated row => Stop category
    unknown law name || other row key || field `laws` missing => Stop schema
  why 154 of 202 manifest versions filled unneeded rows with "not applicable"
  over keep eight rows
  by control:proof-law-claimed
0017.D3 claims monoid => witnesses `contains` {monoid-id, monoid-assoc}
    claims functor => witnesses `contains` {functor-id, functor-comp}
    one law alone => Stop category   -- partner `not_applicable` too
    Each carrier can claim functor and monoid.
    claims monoid => record declares combineArrow
    Review checks that link, and the gate does not.
  why contract had no monoid law, but combine of hook verdicts is monoid
  over one `monoid` row, hides missing identity witness
  by control:proof-monoid-pair
0017.D4 lawWitness new = `control:<id>`
    `control:<id>` admitted <=> links row in `domain.controls.matrix` lists id
    A `model:<name>` witness is deprecated.
    `model:<name>` admitted <=> manifest `model` lists name in {invariants, properties}
    otherwise => Stop category
    other form, such as `model:<Model>.<name>` => Stop schema
    Plan `tla` laws and log evidence `model:<Model>.<Name>` are not deprecated.
    Kind `model:` stays until product repos move their witnesses.
  why pinned CLI of product repo must still admit its manifests
  over remove model witness kind now, stops pinned CI of product repo
  by control:proof-law-claimed, src/astack/change-proof/admission.ts#lawRow
0018.D1 repo holds contextsCard && codePlan => one `domain` fence under `## Domain and effects`
    codePlan = some Files cell `elem` codeRoots
    `check-plan` compares the block with contexts card and plan steps.
    It reads no linked module and runs no tsc, so its pass proves no code and no type.
    Only `astack check proof` on a manifest with `domain.plan` runs the tsc witness (0018.D6).
    `astack check effects` compares imports with `pure`, `cap` and `step` lines, as advice (0030).
  why record was prose no check read; wrong return type passed name mention check
  over prose effect lists | YAML block, needs schema per key
  by control:plan-domain-rules, control:proof-plan-record-stops, control:check-effects-advice
0018.D2 nonblank lines block <= 15; contextLines == 1; rungLines <= 1
    keyword line = context | agg | inv | cap | step | flow | law | map | abs | rung
    other first word, also comment || wrong shape => error at own line
    context line = card context name only; globs, `shared`, `pure` lines = card only
    Type = Name | Name[] | (Type, Type, ...); {generic, union, `Promise`, nested array} => error
    repeated name {step, cap, inv, law} => error
    Only `src/astack/domain/notation.ts` parses the block, with 1 pattern per keyword.
    flow = steps >= 2, all step lines same block
    flow f >=> g: unwrapped output f == first input g, by name
    unwrapped `Eff<Row, Errs, T>` = T; first input tuple = item 1
    {caps, errors} flow = union steps
    `astack check-plan --template=domain` prints grammar from the same module.
  why owner reads effects, step types and laws of change in 15 lines
  by control:domain-keywords, control:domain-keyword-errors, control:domain-flow-names
0018.D3 contextsCard = only `domain` fence under `## Contexts` in {CONTEXT-MAP.md, GLOSSARY-MAP.md, glossary file}, repo root
    glossary file | profile sets `plan.glossary` = `plan.glossary`, no fallback
    | otherwise = CONTEXT.md <|> GLOSSARY.md, by file existence, not by card
    `check proof` reads manifest `domain.glossary` as the glossary file.
    `domain` fence under other heading /= card
    second card, same file || other file => error
    repeated context || repeated cap in card => error
    card = {context <> globs, shared caps, 1 `pure` line per pure module}, no line cap
    context line card = name, optional `shared`, globs >= 1
    context groups codeOwners under one glossary
    card astack = CONTEXT.md, 7 contexts
    astack file src/ => exactly 1 context glob; card glob => >= 1 tracked file
  why glossary named no bounded context
  over card path key | CONTEXT-MAP.md with 7 glossaries, one glossary serves all owners
  by control:domain-card-parse, control:domain-card
0018.D4 repo holds contextsCard && codePlan && no `domain` fence => checkPlan error
    also not codePlan: `## Domain and effects`, no fence => error; fence => blockRules
    second `domain` fence => error; broken blockRule => error at own line
    contextsCard == Nothing => no block rule; card parse error => error, all plans
    blockRules:
    context `elem` card; block cap `notElem` card caps
    all ops cap `(read)` => class `fs-write` absent
    step row ref = cap || cap.op, `elem` card caps <> block caps
    step error `notElem` {`Error`, `unknown`, `any`, `Exception`, `Defect`, `Bug`, `Panic`}
    inv => some law tags inv
    step row names `(write)` op || bare cap holding one => some law tags cap
    law tags inv || cap, holds `check:`
    tla law && registry exists => registry model lists invariant, not property
    map => `eq` && prop check
    Files cell under failClosed => model glob || unmodelled entry
    links steps = 0018.D6; rung line = 0018.D5
  why product plan changes only when its repo writes card
  by control:plan-domain-no-card, control:plan-domain-rules
0018.D5 lawRung (check law)
    | tsc = R0
    | prop, tag == readOnly cap = R2
    | other prop, also tag == inv = R3
    | tla = R4 && selects model
    readOnly cap = all ops `(read)`, card cap || block cap
    pathRung = 0015.D4, unlisted path = R1
    rung proof = max {pathRung changedPaths, lawRung, floor base, floor tree}
    derived check-plan = max {pathRung filesCells, lawRung}, no floor
    Files cell `<dir>/` holds model glob => R4
    no registry => derived check-plan = lawRung
    rungLine block missing || rungLine < derived check-plan => checkPlan error
    A higher rung line passes, but it does not raise the proof rung.
  why ADR 0015 left R2 and R3 for plan laws
  over rung that author picks
  by control:rung-law, control:rung-law-derived, model:ProofLadder.TlaLawSelects
0018.D6 The witness checks step inputs, step outputs and agg lines with `Equals`.
    readonly array == mutable array; tuple keeps order, length
    output | no `Eff` = exact return type, no await; async function => `Eff`
    | `Eff`, carrier result = {value, error} awaited `Result`, row unchecked
    | `Eff`, carrier effect = 0018.D8
    code parameter absent in step line => unchecked
    flow pair => output assignable next input
    tscError -> block line; tscError outside checks => Stop
    step => Files cell `<module>#<name>`, exactly 1 module
    carrier result, no agg line && no step line => Stop, though check-plan passes
    tsc = repo `node_modules/.bin/tsc`, 60 s per run, else Stop
    tsc missing || gitTracks {tsc, tsc target, node_modules/**} => Stop
    witness config = typeCheck options `tsc --showConfig`, inherited too, no `extends`
    tsconfig = nearest one, first module, agg modules first
    no tsconfig || module under other tsconfig => Stop
    The witness writes only in `node_modules/.cache/astack/` and removes its run folder.
  why wrong return type of linked function passed name mention check
  over TypeScript compiler API, `unstable/` in 7.0.2
  by control:witness-wrong-type, control:witness-tracked-tsc, control:witness-own-config
0018.D7 .astack/profile.json: domain.carrier = result | effect, default result
    domain.codeRoots = globs codePath, default {src/**, packages/**, apps/**, lib/**, *.ts, *.tsx, *.swift}
    own list replaces default; list nonempty, no leading `/`, no `..`
    invalid value => default used, doctor FAIL
    glob, no slash | Files cell = matches at all depths
    | `check effects` = repo root only   -- 0030.D3
    With the default, a Files cell `tests/a.test.ts` is a code path.
    type Result = export linked module <|> shape src/astack/result.ts
    companion config sets one key => apply writes both; neither => writes none
  why carrier and code folders differ per repo; astack code never imports effect
  by control:domain-profile, control:domain-profile-apply, control:domain-profile-render
0018.D8 carrier effect => `Effect.Effect` {Success, Error, Context} step == {value, errors, capTags} line
    capTag cap = class named cap in port module cap
    row `Cap.op` => capTag Cap, op unread
    port module under other tsconfig => Stop, also unused card cap
    astack has no `effect` dependency, and tests use a stub package.
  why astack code never imports effect
  over `effect` dev dependency
  by control:witness-wrong-type, tests/fixtures/domain/effect/Effect.d.ts
0018.D9 linked export generic || overloaded => fail at step line, hint `link a concrete export`
    agg line State only => module exports State
    agg line `Cmd -> Event` => module exports {decide, fold}
    decide (State, Cmd), return unchecked; fold (State, Event) -> State
    type name line = first export in [agg modules, linked modules] <|> global type
    type only imported || only `export *` => fail at own line
    Type parameters enter the step grammar only after 10 plans hold a block.
  why step line names concrete types, so witness compares only concrete export
  by control:witness-wrong-forms
0018.D10 manifest = domain.plan xor category
    both || neither => Stop schema, exit 2
    domain.plan = repo path `.md`, outside .git, optional suffix `#domain-and-effects`
    domain.plan replaces only `category`; other sections stay
    domain.plan && (no card || broken card) => Stop domain
    domain.plan: stage domain = domain.context `elem` card && domain.context == context block
    domain.plan: stage category = blockRules && witness && lawLinks   -- 0018.D4, 0018.D6, 0018.D11
    Stop domain || Stop category => exit 1
    category: earlier checks, same output
  why manifest repeated arrows, and admission only looked for each arrow name
  over required `domain.plan` now, stops proof gates of 2 product repos
  by control:proof-plan-record, control:proof-plan-record-schema, control:proof-plan-record-stops
0018.D11 planText = file workTree <|> file manifestBase <|> Stop category
    manifestBase = manifest `base`, not `--base` ref
    card, linked modules = file workTree only
    digest covers {plan, card files, linked modules, agg modules}
    carrier effect => digest covers ports too
    linked module || agg module || port, all caps card <> block => regular file inside repo, no symlink
    law prop => some links row matrix lists control
    law tla => formal/models.json holds model && invariant
    no formal/models.json && law tla => Stop, though check-plan passes
    file rule || law rule fails => Stop category
  why composition record was prose that no check read
  by control:proof-plan-record-stops, control:proof-plan-record-outside, src/astack/cli/commands/check/proof.ts#planSource
0020.D1 resolve citation = `decisionHeading` in `src/astack/adr.ts`, one reader
    callers = {checkPlan, changeProof, `check adr`}
    heading = `### D<n>. <title>` | `### D<n> — <title>`; title /= ""; space after `.`, both sides dash
    fenced heading, backtick || tilde => resolves = False
    title == "" || other heading level || other separator => resolves = False
    DECISIONS.md entry live => resolves too   -- 0047.D5
    A gone decision or a Proposed ADR also resolves in `check-plan`, because its heading exists.
  why two readers gave opposite verdicts on same heading
  over two ADR readers
  by control:adr-heading, src/astack/adr.ts#decisionHeading
0030.D1 findings `astack check effects`, advice || report => exit 0   -- no rule blocks yet
    last line = count {advice, reports, modules}   -- exit 0 /= zero findings
    Before a rule blocks, 7 days of advice count its false findings.
  why no window had counted false findings
  over stop now
  by control:check-effects-advice
0030.D2 The table in `src/astack/domain/imports.ts` gives module classes from `types/scan.ts` tokens.
    class = fs-read | fs-write | spawn | network | env | clock | random
    valueImport {fs, fs/promises}
    | names `subset` readNames = {fs-read}
    | namespace || default || other name = {fs-read, fs-write}
    readNames = {access, lstat, readdir, readFile, readlink, realpath, stat} <> same names + `Sync` <> {existsSync, closeSync, constants}
    valueImport child_process => spawn; {net, http, https} => network; os => env
    The `node:` prefix is optional, and a re-export is a value import.
    {Bun.spawn, Bun.spawnSync} => spawn
    bare `fetch()` => network
    {process.env, process.cwd} => env
    {Date.now, `new Date()`, performance.now} => clock; `new Date(x)` => {}
    {Math.random, crypto.randomUUID} => random
    {string, comment, `import type`, inline `type` name, JSON import, `import("x").T`} => {}
    {`const {env} = process`, `process?.env`, `globalThis.fetch()`} => {}   -- exact form only
    Every other package or node module gives no class.
    The table misses timers, `console`, standard streams, Bun file calls and Effect platform services.
  why regex read word `throw` in 5 strings and comments
  over regex over text
  by control:effects-module-facts
0030.D3 classes m = own m <> foldMap classes (valueImports m under codeRoots)
    import cycle => members share union
    module = git-tracked {`*.ts`, `*.tsx`} under codeRoots, workTree text
    An untracked module gives no finding.
    codeRoot, no slash => only file at repo root
    default codeRoots exclude root `tests/`; test file under codeRoot = module
    rules {`pure`, `cap`, `step`} read classes m
    cap: classes port `subset` classes (caps port) && ops `subset` exports port && port under codeRoots
    step, needs `--plan`: classes linkedModule `subset` classes (caps row); no row => {}
    linkedModule = 1 module in Files cells `<module>#<step>`; 0 || 2 modules => no finding
    change, needs `--base`: own m mergeBase /= own m workTree => step link || cap port (card | block) names m
    new module => own m mergeBase = {}
    lost class => change too; deleted module => no finding
    no `--plan` => all changed m get advice, card cap port too
  why one change in git.ts would ask block to name 56 importers
  over classes through imports for change rule
  by control:effects-card-rules, control:effects-change-named, control:effects-sources, src/astack/domain/sources.ts#rootAnchored
0030.D4 `pure` line names m => classes m == {} && throwStatements m == [] && casts m == []
    classes m = through imports (0030.D3)
    {throwStatements, casts} = own text only
    casts = `findHatches` results, kind cast: {`as T`, `as any`, `as unknown as T`, `<T>x`}
    `as const`, `satisfies` and bare `as unknown` pass.
    other hatch, such as `x!` => no `pure` finding
    m outside codeRoots => unchecked, no finding
    A pure function beside an effectful import gets a finding too.
  why module under `pure` line could write files, and plan never saw it
  over second cast reader, can differ from type hook
  by control:effects-card-rules
0030.D5 `import("literal")` = valueImport, all names   -- `import("node:fs")` = {fs-read, fs-write}
    `require()`, literal too || other `import()`, template string too => advice, rule `import`, classes unknown
    forall m under codeRoots. unknownCall m => advice, `pure` line irrelevant
    An unknown call adds no class, so the `pure` rule can still pass.
  why skipped dynamic import hides effect
  over skip dynamic import
  by control:effects-module-facts, src/astack/domain/effects.ts#unknownFindings
0030.D6 `abs` line m, needs `--plan` => callers == directValueImporters m under codeRoots
    `spreads n` => n == count (directValueImporters m)
    other deletion => no count check
    {typeOnlyImporter, indirectImporter, aliasImporter} `notElem` directValueImporters
    {reExport, literal `import()`} `elem` directValueImporters
    A test file counts only under a code root (0030.D3).
    mismatch => advice at `abs` line, plan file
    A module with no importer yet always gets advice, because `callers` needs one path.
  why no check compared names of plan block with imports
  by control:effects-abs-callers
0030.D7 ruleFinding = `advice:`, rule = pure | cap | step | import | change | abs
    {unownedModule, crossContextImport, unresolvedImport, unreadSource} = `report:`, rule = unowned | context | import | source
    unresolvedImport = alias {`@/`, `~/`, `#`} | relative path naming no module; adds no class
    unreadSource = symlink | unreadable module
    target context `shared` || `map` line home => target => no crossContextImport
    line = `<kind>: <path>:<line>: <rule>: <message>`
    `--json` = {modules, findings}
    no contextsCard => 1 line, no rule runs, exit 0
    exit 2 = {bad flag, bad `--base`, unreadable `--plan`, plan lacks 1 `domain` fence, unparsed block, unparsed card, no git repo}
    git cannot list modules => exit 1
    check proof = cardRules <> (domain.plan => blockRules <> changeRule, base = diffBase)
    lines `check proof` = advice <> `source` reports, no other report, no count
    These lines change no exit and no verdict of `check proof`.
    check proof stops before model stage => no advice line
  why findings are advice, and one check run must print them once
  over second gate in package.json, prints findings twice
  by control:proof-effects-advice, control:effects-totality, control:check-effects-advice
0031.D1 no DECISIONS.md at base && new ADR => part `## Domain and effects` = `Terms.` line <> (1 `domain` fence | `None.` reason)
    `Terms.` = comma list glossary terms | `none`
    grammar fence = plan block (0018.D2)
    The fence laws confirm the decision.
    shape = 0031.D9; checks = 0031.D5, 0031.D11
    DECISIONS.md at base => new prose ADR refused, log entry instead (0047.D4)
  why two templates existed, and neither had domain or effects part
  by control:adr-template, control:adr-cli-template
0031.D2 no DECISIONS.md at base && status base /= Proposed =>
    change ADR `subset` {datedBlock, statusMove, amendedByLine, exemptSpan, addedBlankLine} && not (delete ADR)
    status base == Proposed => free edit, free delete, DECISIONS.md irrelevant
    rename file, same number => pass
    datedBlock = (`> Note YYYY-MM-DD:` | `> Amended YYYY-MM-DD:`) <> adjacent `>` lines, real day >= `Date:`
    statusMove = `Superseded by NNNN` | `Deprecated`, in header
    amendedByLine = 1 line, in header
    header = lines before first `##`
    exemptSpan = base {proofSubsection, `## Domain and effects`} | `## Invariant audit`, new audit too
    exemptSpan ends at next decisionHeading || heading level <= own
    {new proofSubsection, new `## Domain and effects`, new decision, fenced line edit, removed line} => fail
    The check reads only form, so review judges a dated block that changes a decision.
    DECISIONS.md at base => ADR frozen, dated block fails too (0047.D4)
  why PRs added plain lines to Accepted decisions, and no dated block marked them
  over frozen file, flags 11 of 23 past edits | diff of `adrProse`, misses fences | write-time hook, misses commits from other tools
  by control:adr-amend-only, control:adr-amend-cases, control:adr-amend-audit, control:adr-amend-proposed, control:adr-cli
0031.D3 `Supersedes: y` in x <=> status y == `Superseded by x`
    `Amends: y` in x && status x `elem` {Accepted, Proposed} => `Amended by:` line y lists x
    `Amended by: x` in y => x cites y
    x cites y = `Amends:` line x names y | text `ADR y` | text `ADR-y` | link y file
    number in relation => ADR file exists
    `Dn` in {`Amends:`, `Amended by:`} => heading exists in named ADR
    `Amended by:` line <= 1, in header
    The rule reads no clause inside a decision.
    DECISIONS.md in tree => rule skipped, old files = history (0047.D4)
  why 0008 never named 0005, and 0010 had no `Amended by:` line for 0011 and 0028
  over clause resolver
  by control:adr-relations, control:adr-history
0031.D4 ADR file <-> 1 row docs/adr/README.md
    ADR file = `NNNN-*.md`; DECISIONS.md => no row
    row = [`[NNNN](<file>)`, title, status]
    row {number, title, status} == file {number, H1, status}
    H1 = `# NNNN. <title>`
    status compare skips suffix ` · text`
    ADR number unique
    {second row, row naming no file, README.md absent} => fail
    A row in another form counts as no row.
    folder = plan profile key `adr`, default docs/adr
    `check adr` and `tests/adr-numbers.test.ts` both call `treeProblems`.
    DECISIONS.md in tree => only unique number stays, old files = history (0047.D4)
  why test and check adr share one rule source
  by control:adr-index, control:adr-tree, control:adr-history
0031.D5 no DECISIONS.md at base => templateRule adr   -- needs `--base`
    | new = full   -- number absent at base
    | edited `## Domain and effects` = domainPart rules
    | otherwise = none
    full = header {Status Proposed|Accepted, `Date:` YYYY-MM-DD, Supersedes, Amends}
    && parts in order [Context, Decisions, `Domain and effects`, Consequences, `Alternatives considered`]
    && `### D1.` under Decisions && domainPart rules
    Supersedes and Amends lines stay, with `none` when empty.
    An extra part passes.
    domainPart rules = 0031.D1 && 0031.D11 && (`Terms.` names `subset` glossary, exact case | `none` alone)
    no glossary => only `none` passes
  why older ADRs have no domain or effects part
  by control:adr-template, control:adr-template-edit
0031.D6 `adrStatus` in `src/astack/adr.ts` is the only Status reader.
    callers = {check proof, check adr}
    statusLine = `Status:` | `- **Status:**`, outside fences, header || body
    count statusLine == 1
    lifecycle = Proposed | Accepted | Deprecated | `Superseded by NNNN`, suffix ` · text` allowed
    count /= 1 || other word => check adr exit 1, check proof citing ADR stops
    change src/astack/adr.ts => run model ProofAdmission, R4
  why proof admission and ADR check must read one status
  by control:adr-status, control:adr-status-cli, control:adr-status-tree, control:rl-covers-adr
0031.D7 check adr `--base ref`: base = ADR folder at mergeBase ref HEAD, read through git
    head = workTree files, uncommitted edits count
    `--base` absent => run rules {status, index, relation, DECISIONS.md entries}, name skipped {amendOnly, template}
    `--base` absent => {lost log id, new prose ADR} unchecked too, output silent
    A pass with no `--base` proves nothing about the skipped rules.
    exit | bad argument || no git repo = 2
    | problems || unreadable ref = 1
    | otherwise = 0
    unreadable ref => message names ref
    `note:` line => no failure
    scripts {check-adr.ts, check-proof.ts}: ref = baseRef @ scripts/lib/check-base.ts, table 0012.D3
    baseRef finds no local base => check-adr.ts passes no `--base`; baseRef error => exit 1
  why both gates of one run must judge same base
  by control:adr-cli, scripts/lib/check-base.ts#baseRef
0031.D10 home {`Formal claim`, `Category composition`, `Implementation correspondence`, Verification}
    = model record under formal/ | (no DECISIONS.md at base => new ADR)
    A new ADR passes the template rule with or without these sections.
    old ADR keeps own sections, edits pass (0031.D2)
    ratified proofRecord needs all 4: section = cited decision span <|> whole file, nonempty
    ordinary ADR reference => no section needed (0016.D5)
  why proof sections change with code, decision text does not
  by src/astack/change-proof/admission.ts#proofSections
0031.D11 no DECISIONS.md at base: `domain` fence ADR passes <=> fence parses && recordFindings == [] && prop law control `elem` `[control:id]` markers testFiles
    recordFindings = rules {card, cap, law}
    plan only = rules {FilesLink, rung}   -- unlinked step passes, `rung` line optional
    absent || broken contextsCard => only {grammar, prop control} run
    absent || broken formal/models.json => `tla` law passes unchecked
    testFile = folder {test, tests, __tests__, spec, specs} | name {*[._-]test.*, *[._-]spec.*, test_*, *Test.*, *Tests.*}
    testFile = tracked | untracked unignored
    skip folders {docs, adr, plans, dist, build, vendor, upstream, node_modules} above testFolder; `tests/dist/` counts
    `by control:` in DECISIONS.md => same testFile scan
  why ADR has no Files cell
  by control:adr-template, control:adr-cli-template, src/astack/domain/rules.ts#recordFindings
0041.D1 checkProof :: Manifest -> [Stop]
    stops = all found before first model run, in order [schema, stale, domain, category, controls, rung, model]
    stage base prints `stale`
    exit
    | admitted || clean `--summary` = 0
    | manifest missing || several manifests found = 1
    | first stop == schema || wrong arguments = 2
    | otherwise = 1
    stops /= [] => no model run, no Java
    The first failed model run stops the check, and no later model starts.
    same message in 2 stages => 1 line, earlier stage
    same field in several rows => 1 line, such as `scope[0-2, 7].obligation`
    `--summary` => manifest text stops only, no git stop, no proof, also given exit 0
    stop line form = 0014.D3
  why one fixture with several faults took 7 stopped runs
  by control:proof-all-stops
0041.D2 check reads manifestSection && schemaStop manifestSection => skip check; other checks run
    A repaired section can show new stops in the next run.
    not JSON || not object => 1 stop only
    unknown top key => skips no check
    {manifestBase, diff, planRecord} unreadable => skip readers
    given `--base`, stale manifestBase => scope check still runs
    blank `scope[n].obligation` => path check still runs
    new check => row {stage, reads, check}, `reads` lists all sections used
  why broken section reads as empty text, so check repeats fault or never ends
  by control:proof-stop-sections, control:proof-all-stops
0041.D3 proofInit writes = derived {base, changedPaths, glossary, matrix, one registry model}
    base = mergeBase (`--base <ref>`, default `origin/HEAD`) HEAD
    scope = 1 row per path; `contractOnly` folder glob, paths >= 2 => 1 row
    glossary, matrix = paths in base manifest, else empty
    model
    | `--model <name>` = named model
    | changedPaths select exactly 1 = selected
    | otherwise = empty, output lists names
    model chosen => negative copied, `defect` empty
    `--plan <file>` => `domain.plan` replaces `category`
    judgmentField = empty
    stdout = {`fill:` per empty field, `effects:`, `criteria:` candidates}
    The skeleton never passes the gate.
    checkProof skeleton => exit 2, only schema stops
    exit | written = 0
    | refusal || failedWrite || unresolved `--base` = 1
    | wrong arguments || unknown `--model` || `--plan` no Markdown file in repo = 2
  why gate accepts each nonblank placeholder
  over placeholder text | flag on check proof | copy old manifest
  by control:proof-init-stops
0041.D4 `astack proof init` deletes each unedited manifest of the manifest base.
    held = {`.astack/proof/*.json`, `.astack/proof.json`} in base && in tree
    edited held || new manifest exists || change holds other manifest => exit 1 && writes == []
    A committed or staged edit also counts as edited.
    repair = restore || delete edited manifest, then rerun
    {.astack, .astack/proof} symlink || file => exit 1 && writes == []
    order = write new manifest >=> delete held
    failedWrite => held stays
    failedDelete => exit 1, new manifest stays, rerun refused
    Then delete each remaining `held` manifest by hand.
  why old manifest carries claims about another change
  by control:proof-init-stops
0044.D1 name value = domainNoun <> structure   -- VerdictMonoid
    name function = domainVerb   -- combine
    structure in name => laws run (0044.D2, 0044.D3)
    no laws => domain name only   -- `Order`, not `OrderCoalgebra`
    instance = 1 plain exported value, `{ mempty, append }`
    This needs no library, HKT encoding or dictionary.
    The check passes an instance name that no module exports, so review examines it.
  why OrderManager says nothing, and OrderCoalgebra without laws says less than Order
  over category names only | domain nouns only
  by control:laws-names, src/astack/hook/events.ts#VerdictMonoid
0044.D2 registry `.astack/laws.json` = {version: 1, instances, exempt :: [{name, reason}]}, all 3 required
    absent registry => names && conformance still checked
    instance = {name, structure, module, operations :: Map Op Symbol, laws :: Map Law Row}
    name ends in structure, unique; {operations, laws} == exact set structure needs, else exit 2
    module absent || operation symbol not declared in module || absent in test file => finding
    claim = declaration {TypeScript,JavaScript,Python,Rust,Go,Swift,Kotlin} | mention in Markdown `domain` fence
    claim suffix in NAMED => registered name || exempt name reason, else finding
    NAMED = {Semigroup, Monoid, Semilattice, Homomorphism, Functor, Applicative, Monad, NaturalTransformation, Catamorphism, Coalgebra, TotalOrder, Retract, Idempotent}
    {Iso, Lens, Prism} names => no claim, instance still allowed
    `isX` | `hasX` | `canX` | `shouldX` => no claim
    {Retract, Idempotent} name && no uppercase initial => no claim   -- makeIdempotent
    {use, comment, string, docstring} => no claim
    scanned = git tracked files minus NO_CLAIM {tests, fixtures, evals, vendor, dist, build, upstream}
  why dates, cameras and vendors own those words
  by control:laws-names, control:laws-names-domain, control:laws-names-quiet, src/astack/laws/names.ts#claims, src/astack/laws/report.ts#sources, control:laws-registry, control:laws-registry-stops
0044.D3 holds law = green test code >>= red test (bug code) >>= green test code
    1 law <-> 1 test <-> 1 bug violating law; 2 laws in 1 instance, same selector => exit 2
    2 laws in 1 instance, different names select same test => finding
    Row = {test, name, break}, optional {runner, lean}
    break = `{file, from, to}`, default file = module
    file == test file || `from` == `to` => exit 2
    count `from` in file /= 1 => finding
    not green realCode || not red bugCode => finding
    name selects 0 || 2 tests => finding
    bug stops build || load || runner report /= exitCode => crash, not red
    A wrong operation can still be lawful, so content rules keep example tests.
    A pass covers only the generated cases.
    0047.D8 gives the runner of each language.
  why comment marker passed as law; go test and swift test exit 0 with 0 tests
  over marker check | generic mutation tool
  by control:laws-vacuous, control:laws-outcome, control:laws-hold, control:laws-registry-stops, control:laws-shared-test, control:laws-target, src/astack/laws/check.ts#breakProblem
0044.D4 equations = src/astack/laws/structures.ts
    count structures == 17, all {signature, equations, use}
    `astack check laws --structures` prints them.
    registry keys: operations = signature names, no parentheses; laws = equation labels
    A skill cites that command and repeats no equation.
    structure extends other => holds all laws other
    parse . print == id && not (print . parse == id) => Retract, not Iso   -- codec accepts more text than printed
  why equations in prose drift from equations that run
  by control:laws-structures
0044.D5 forall conformance in formal/models.json. green test code >>= red test (mutation code) >>= green test restoredCode
    test = whole file conformance.test, runner by file name, never vitest
    mutation = conformance.mutation, all fields required (0015.D2)
    count `original` in file /= 1 => finding
    `astack check laws` runs it beside the laws, findings as in 0044.D3 and 0044.D6.
    model lacks `conformance` => no run, no finding
    A pass says only that the test sees this code change. It covers only reached states.
  why declared mutation never ran
  by src/astack/laws/report.ts#modelObligations, src/astack/laws/run.ts#runLaws
0044.D6 findings laws
    | profile.laws.enforce == "block" || flag `--block` = Stop, exit 1
    | otherwise = Advice, exit 0
    `laws.enforce` = "advise" | "block", default "advise"
    exit 2 = {wrong argument, invalid `.astack/laws.json`, invalid formal/models.json, invalid `laws.enforce`, no git repo}
    runner cannot start => exit 1, also as advice
    `skip:` line /= finding   -- 0045.D5
    line = `<advice|stop>: <path>: <rule>: <message>`, last line = counts
    The check reads the work tree and no PR, so it also serves a repo with direct commits.
  why owner wants no new stop on PRs now, and one switch later
  by control:laws-vacuous, control:laws-usage, src/astack/cli/commands/check/laws.ts#run
0044.D7 `astack check laws` judges no vague name, switch or null.
    owner {vagueName, switch, null} = compiler <> linter, per language
  why Handler ban hits http.Handler; 27 switch findings held 11 real unions at most
  by review
0045.D1 step table JSON = tlc model >>= parseGraph >>= project view >>= stepTable
    `astack statechart <Model>`, Model in formal/models.json, 1 pinned TLC run
      | no flag = prints chart
      | `--steps` = prints table
      | `--write` = stores both
      | `--check` = stored /= fresh => exit 1
    exit 1 = {unknown model, missing || invalid view, failed run, no Java}
    exit 2 = {model count /= 1, 2 flags, unknown flag, no git repo}
    beside module = handwritten `<Model>.view.json` <> generated {`<Model>.mmd`, `<Model>.steps.json`}
    view = {by, states?, actions?, hide?}; by = variables per chart state, nonempty
    key states = values in `by` order, joined `, `   -- "pending, none"
    table = {model, by, starts, steps}; step = `[before, action, after]`, before = value list, also hidden actions
    steps > 500 => stop, name fewer variables in `by`
    Tests in any language read the step table and copy no operator by hand.
    model || view edit => run `--write`
  why 1 model in 13 had conformance test, with operators copied by hand
  over pstack compiler, 10221 lines | link to pstack skill
  by control:sc-fresh, control:sc-graph, control:sc-steps, src/astack/cli/commands/statechart.ts#run, model:SessionRepo.NeverBoundToOther
0045.D2 conforms code model = roundTrip && forward && reverse
    roundTrip = abstract . concrete == id, all model states
    assigned = model steps, action owned by code
    environment action => not assigned, no code function
    forward = assigned `subset` steps code, whole state after step; assigned /= []
    steps code = all pairs {state, event}
    reverse = steps code \\ assigned == keys outsideRows   -- stale row fails too
    outsideRows :: Map Step Reason
    testStates = variants codeUnion
    unhandled variant => compileError
    The registry entry names this test and one code mutation in `conformance` (0044.D5).
  why planted bug passed forward replay, only reverse saw it
  over forward replay only
  by control:sr-abstraction, control:sr-forward, control:sr-reverse, tests/astack/session-repo-model.test.ts#OUTSIDE, docs/reference/model-bridge.md, marketplace/plugins/astack/skills/mode/references/formal-subsystem.md
0045.D3 claim conformance = bounded (states view), not refinement
    It covers no timing, I/O or scheduler.
    "one to one" = states && steps in table, no more
    A wrong abstraction function can hide a difference, so review reads it.
  why finite table proves finite table
  by review
0045.D4 mermaid :: Chart -> String   -- `stateDiagram-v2`
    The chart is for a person and proves nothing.
    view names unknown {state, action, variable} => stop
    2 model states, 1 name => stop
    state || action lacks words => chart shows model name, no stop
    stop => exit 1, no file written
    hidden action => chart comment, still in step table
    violation => no chart
    {proof chart, counterexample chart} => pstack statechart tool
    astack copies no code of the pstack compiler.
  why renamed state would lose its words in silence
  by control:sc-chart, control:sc-view-stops
0045.D5 A Lean proof is optional, and the law still needs its test and bug.
    law row `lean` = {file, theorem}, theorem = full name, namespace included
    proved <=> exit 0 && axioms proof `subset` {propext, Classical.choice, Quot.sound}
    {sorry, inventedAxiom, nativeCode, missing theorem} => finding   -- 0044.D6
    lean missing => `skip:` line names theorem, never `ok`, no finding, exit unchanged
    Lake project => check builds imports in copy, old build proves nothing
    The proof covers the Lean text and not the code.
  why lean exits 0 on sorry, invented axiom and native code
  over lean as required gate
  by control:lean-axioms, control:lean-optional
0045.D6 change (code under model) => add view && forward test && reverse test
    No rule forces a table for an older model whose code does not change.
  why 12 older models work today; table on touch, not in bulk
  by review
0047.D8 lawRunner = by file extension; vitest => set `runner`
    name | {bun, vitest, swift} = literal part | {pytest, cargo, go} = exact full name
    cwd | {cargo, go, swift, vitest} = nearest package folder above test file
      | otherwise = repo root
    package folder holds {cargo: Cargo.toml, go: go.mod, swift: Package.swift, vitest: node_modules/.bin/vitest}
    cargo target | tests/<name>.rs = `--test <name>` | src/bin/<name>.rs = `--bin <name>` | otherwise = all
    runs in temporary copy = nonignored files <> links {node_modules, .venv, venv}
    The repo tree stays unchanged.
  why workspace of two crates gave 6 false findings, nested vitest stopped whole check
  over run each test at repo root
  by control:laws-target, control:laws-command, src/astack/laws/runners.ts#packageOf
```

## Guards

```adr
0004.D3 runs handler = group handler == Nothing || enabled (group handler)   -- filter before state write
    enabled = 0043.D2   -- presets, defaults, invalid input
    profile = nearest folder {cwd, ancestors} holding (`.git` | `.astack/profile.json`)
    cwd outside workspace => search starts at workspace
    nested repo, no profile => defaults, outer profile unread
    The path of the edited file never picks the profile.
    ungrouped = {destructive, outbound, turn} => run under all presets
    ste = {ste-artifact, ste-reply}; types = {types}; comments = {comments}
    workflow = {plan-file, plan-pointer, ticket, pr-body, duplicate-pr}
    ste off => no STE check inside keptComments
    comments off => whole comment module off, nested STE check too
    suppressionRule file
      | types on && isTypeSource file = `types` hook
      | comments on = `comments` hook, own rule
      | otherwise = no check
    advanceTurn needs ste || workflow
    saveCrons needs workflow
    CLI, git and CI checks ignore the hook profile.
  why quality settings cannot weaken required guards
  by control:sg-conformance-hook-policy, tests/astack/hook-profile.test.ts, src/astack/hook/dispatch.ts#judgeEach
0004.D4 cursorRecord key = (session, canonicalWorkspace, handler, canonicalFile)
    deny at afterFileEdit => record; advice => no record
    before = text before first blocked edit
    resolved <=> freshCheck passes || file deleted
    completedStop => check currentFile against before, external edits too
    otherStop => no message, records stay
    refresh writes no {steAttempt, replyClaim}
    group off => dormant: record stays, no check, no message, also file deleted
    group on again => check against same before
    ste off => comments record kept, also after clean partial check
    types on && (comments off || comments check clean) => types check on comments record, same before, current kernelPermissions
    types check denies => new types record
    comments off => comments record stays dormant too
    {unreadable file, no handler, handler throws, no handoff check} => report verificationLimit
    verificationLimit => record stays, message claims no finding
    malformed record file => ignored, no message
    store = `<stateDir>/cursor/<session>/problems/`, mode 0600, never in release evidence
  why unresolved first difference must outlive later edits and stops
  by tests/astack/cursor-hook.test.ts, control:sg-type-handoff, control:tel-refresh
0010.D1 scratch f = outside project f && not (ancestorFolder f holds (`.git` | `.astack/profile.json`))
    f = realPath, links before parents
    `.git` = file | folder
    unresolved link || file in worktree selected by `GIT_WORK_TREE` <|> `GIT_DIR` => not scratch
    A file in the project is never scratch, also when git ignores it.
    The temp folder is no exception, so worktrees there keep their checks.
    (write || edit || shellFileWrite) scratch => skip {types, comments, docSte}
    The other guards still judge a scratch write.
  why hooks examined probe script in temp folder outside each repo
  over skip each file outside project, sibling worktree = real work | profile flag, probe has no profile
  by control:sg-scratch-write, control:sg-scratch-doc, model:SessionGuards.ScratchSkipped
0010.D2 forall path `elem` commit. enabled (comments | types) => examine staged diff, also former scratch
    commit paths = index <> paths staged in same command by {`git add`, `commit -a`}
    {`commit --dry-run`, `git add -p|-i|-e` in same command} => no examination
    The hooks do not examine unstaged content that `git commit <path>` adds.
    enabled ste => examine {commitMessage, prBody, ticket, trackerComment}
    Doc STE examines no staged file, so a commit can hold a former scratch doc with findings.
  why scratch file can hold text hooks never examined until commit
  by control:sg-commit-staged, control:sg-commit-added, model:SessionGuards.CommitSurfaceChecked
0010.D3 lost (discard {tree,folder,glob,pathspecFile}) /= {} => Deny, ownerGate, names (take 3 lost) <> count rest
    lost = gitStatus beforeRun, index afterEarlierSteps, in worktree {-C,--git-dir,--work-tree,GIT_DIR,GIT_WORK_TREE}
    verbs = {reset --hard|--merge, checkout, switch -f|--discard-changes, restore (worktree), clean -f|-i, rm -f, apply -R stdin, read-tree -u --reset, checkout-index -af|-f --stdin, archive|tar -x}
    lostKind | clean = untracked, never ignored
      | reset --merge = staged
      | checkout|restore paths, no source, no `--staged` = unstaged
      | otherwise = staged <> unstaged <> untracked paths in target tree
    lost `archive|tar -x` = wholeTree tarStepFolder, despite named paths, `-C`
    failed gitStatus | `archive|tar -x` = Deny | otherwise = pass
    pass = {cleanTree,literalNamedFiles,restore --staged,checkout branch,clean -n|-X,rm --cached,`apply -R` patchFile,stash,boundSessionRepo}
    unwrap {wrapper,`sh -c`,eval,staticStdin}
    package scripts => work loss unseen
    unreadable workLossVerb && readableFolder && lost wholeTree == {} => pass
    other unreadable => Deny (commit|config: workflow-only)
    unreadable Deny | visible skip|force flag = ownerGate | otherwise = rewrite literal
    workflow => hookSkip {0029.D3,0029.D4,0029.D7,`--no-verify`,`commit -n`} = ownerGate   -- push: 0029.D5
  why delegate ran `git checkout -- .` on uncommitted work of other session
  over deny named file too, agent cannot undo own edit
  by control:sg-work-loss-denied, control:sg-explicit-discard-passes, control:sg-whole-tree, model:SessionGuards.BroadLossDenied
0010.D4 unattended
      | cursor = `is_background_agent` || `ASTACK_ATTENDED=0`
      | otherwise = `CLAUDE_CODE_SESSION_ATTENDED=0` || `CLAUDE_CODE_ENTRYPOINT=sdk*`
    personPrompt
      | subagent prompt = False
      | source == Just s = s == "user"   -- also unattended, also framed
      | otherwise = attended && not (harnessFrame || cronPrompt)
    harnessFrame = opening {lowercase tag, `[label]` not Markdown link}, also pasted `[Image #1]`
    label starts letter: `[1] fix` /= harnessFrame
    A frame after the opening does not count.
    cronPrompt = text equals saved session cron, workflow on; clipped cron => prefix match
    Cursor gives no `source`.
    No override makes a session attended, and `ASTACK_STE_TEST_INTERACTIVE` serves only tests.
    unattended && personPrompt && workflow on => note: turn attended, 1 turn only, plan S0 follows note   -- also ste off
    `astack plan attended` = `attended` | `unattended`, exit 0 both, reads only environment
    {doctor, sessionStart note if workflow on} name unattended variable
    The hooks read no merge grant from a prompt, and 0043.D1 gives the merge rule.
  why child process inherits environment, so override lets delegate pass as person
  over attended override variable
  by control:sg-unattended-channel, control:sg-attended-note, control:sg-doctor-unattended, control:sg-frame-class, control:sg-cursor-attended
0025.D1 readsPr text => headLine `elem` text
    exact strings {headLine, failureLine, repairSentence} = tests/hardening-consistency.test.ts, copy verbatim
    first step = `astack check pr-head`; namedPr => `--pr <n>`
    headCheckPasses <=> exit 0 && lastLine starts "ok:"
    "ok:" <=> HEAD == PR_HEAD || PR_HEAD ancestor HEAD
    noPr <=> unnamed && exit 3 && lastLine starts "no_pr:"
    command prints "no_pr:" <=> unnamed && gh exit 1 && "no pull requests found for branch", case ignored
    exit | stop || no runtime = 1 | usageError = 2   -- `--pr #12` too
    "stop: HEAD does not hold PR_HEAD" => pull prBranch once >=> rerun
    go on <=> headCheckPasses || noPr; other result => stop
    push => scopeCheck && UNPUSHED /= []
    {`gh pr view`,`gh pr status`} => failureLine after headLine: failure = error, not missing PR
    `gh api` alone => headLine, no failureLine
    The hardening engine and setup seed keep their own form.
    setup seed = manual head check <> manual no-PR rule
  why 16 copies held manual check, 1009 words; product repo can lack astack, so setup seed keeps manual form
  over link to engine section | exit code only: drops last line, which caller contract needs | manual check in each text
  by control:ph-pair, control:ph-nopr-named, control:ph-nopr-error, src/astack/cli/commands/check/pr-head.ts, model:PrHeadCheck.ActOnlyOnHeldHead
0028.D1 broadDiscard repo
      | sessionMade repo = Allow, dirty tree too
      | otherwise = 0010.D3
    sessionMade repo <=> earlier call, same session: static {git init, git clone, git worktree add} made repo && bound (0028.D4, 0028.D5)
    A discard in the call that makes the repo gets no exemption.
    `git worktree add` exempts only the new worktree, not its main repo.
    A static `cd <repo>` or `git -C <repo>` from another folder keeps the exemption.
    A place in the temp folder gives no exemption.
    record = `<state>/session-repos/<session>.json`
  why agent could not reset own probe repo: 4 of 4 broad discards denied
  over temp folder exemption: worktrees of other sessions live there | no exemption | PostToolUse record: changes hooks.json and Codex trust pins
  by control:sg-session-repo, control:sg-session-repo-clone, control:sg-session-repo-worktree, model:SessionGuards.SessionRepoPasses
0028.D2 recordable target = missing target || emptyFolder target, judged at PreToolUse
    {nonemptyFolder, file, symlink} => no record   -- empty subfolder == content
    So `git init` in a repo that exists gives no record.
    A script, a package script or `gh repo clone` that makes the repo gives no record.
    n targets in line => n records
    target | git init [dir] = dir <|> step folder
    | git clone url [dir] = dir <|> folder git names
    | git worktree add path = path
    verdict call == Deny => no record
    since = mtime freshFile, written by hook in state folder at call   -- file system clock
    pending missing = {since}
    pending empty = {since, folder device, inode, birth}
    new pending path replaces old record, same path
  why empty folder holds no work, and all three verbs accept one
  over record only missing path: all three verbs accept empty folder
  by src/astack/session-repos.ts#freeOf, control:sg-session-repo-store, control:sg-session-repo-target, control:sg-session-repo-clone-name
0028.D3 placeForm in line => no record && no exemption => 0010.D3
    Step order does not matter, and a word in an unrelated step counts.
    example: `echo $X; git reset --hard` => 0010.D3
    A placeForm alone drops no bound record, so the same discard alone in the next call passes.
    placeForm = {--git-dir,--work-tree,core.worktree caseless} <> placeVar (step env, hook env, mention) <> shellState <> {dynamicWord, unquoted glob|brace, backslash also in quotes}
    redirectTarget /= placeForm
    placeVar = {GIT_DIR,GIT_WORK_TREE,GIT_INDEX_FILE,GIT_COMMON_DIR,GIT_CONFIG_PARAMETERS,GIT_CONFIG_COUNT,TAR_OPTIONS}
    shellState = {.,alias,declare,emulate,float,integer,local,readonly,set,setopt,source,trap,typeset,unsetopt}
    dynamic `eval` == placeForm; static `eval` | `sh -c` body = plain steps
    static {`cd`, `git -C`, `export FOO=1`} /= placeForm
    {--bare,--mirror,--separate-git-dir} => no target
    archivePipe exempt <=> exactly `git archive HEAD` && same folder && no env
      && tarFlags `subset` {-,-?[fkmopvx]+,--extract,--get,--verbose,--keep-old-files,--file | --file=-}
    exempt archivePipe reaches unbound nestedRepo
    | dirty | ignoredFile | pathInHead caseless = Deny
    | otherwise = Allow
  why loop, function or trap runs later step first; backslash can hide place form
  by control:sg-session-repo-place, control:sg-session-repo-place-target, control:sg-session-repo-hook-env, control:sg-session-repo-archive
0028.D4 pending --binds--> bound; pending --otherwise--> dropped
    The session's next shell call settles a pending record, before the word filter of 0029.D1.
    Each shell command settles it, such as `ls` or the discard itself.
    A clone that still runs at that call gets no exemption.
    An Edit, Write or MCP call does not settle it.
    binds <=> path == repoRoot && own gitDir && (missing: root birth >= since || empty: same folder) && 0028.D5 births
    dropped examples = {commandNeverRan, olderRepo moved in}
    A dropped path binds only after a new recorded command.
    A repo that another process makes at the path before that call also binds.
    pending == {} => no save
  why hook sees no call result, so PreToolUse cannot tell if git made repo
  over trust recorded path whole session: other process can make repo there
  by control:sg-session-repo-store, control:sg-session-repo-identity, control:sg-session-repo-moved, model:SessionRepo.NeverBoundToOther
0028.D5 exempt repo <=> (root, identity) repo == bound record
    identity = {root device,inode,birth; gitDir path,device,inode,birth; HEAD commit, index mtime, objectCount}
    {commit, objectWrite, indexWrite} after bind => not exempt   -- add, stash, fetch
    A `git reset --hard` or a `git status` that writes the index ends the exemption too.
    `git clean -f` and a file edit keep the exemption.
    A commit in the call that makes the repo comes before the bind, so the exemption stays.
    A commit in the next call comes after the bind, so the exemption ends.
    {symlink, new repo, swapped gitDir} at bound path => not exempt
    bind => gitDir `elem` {<root>/.git, <commonDir>/worktrees/*}
      && births {gitDir,.git marker,HEAD file} >= since
      && {indexEntries, first HEAD reflogEntry} >= since
    birth `elem` {0, ctime} => no bind
    A file system with no birth time thus gives no exemption.
    commit && no reflog => no bind
  why symlink, new repo or swapped git dir at same path would pass
  over match repo by path only: model breaks in 5 states
  by control:sg-session-repo-match, control:sg-session-repo-made, control:sg-session-repo-replaced
0028.D6 {no session id, refused id, no state folder, bad record file, failed probe} => no exemption
    refused id = id outside `[A-Za-z0-9_-]{1,128}`; Cursor => no session id
    One bad entry voids the whole record file.
    The record functions never throw.
    Other denies in the same call stay.
    save fails => verdict unchanged
    pending binds => discard in same call passes, even if save fails
    Two hooks of one session can save at the same time, and a lost entry only gives a deny.
  why throw in handler would change each other verdict
  over `failed` function denies each handler throw: changes other verdicts
  by control:sg-session-repo-closed, control:sg-session-repo-total, control:sg-session-repo-save-fails
0028.D7 The exemption skips only the work-loss read.
    gates stay = {force-push sharedBranch, `supabase db reset`, hookSkip if workflow hooks on}
    lostPath in {nestedRepo, submodule} && no bound record => Deny, `git clean -ffd` too
    gitlink `elem` index repo => {checkout, read-tree, reset, restore, switch} not exempt, whatever flags, config
    unreadable index => gitlink assumed
    Other discard verbs, such as `git clean`, keep the exemption in a repo with a gitlink.
  why those verbs honor `submodule.recurse`, and hook reads no config; force-push and database reset reach outside repo
  over exemption from each gate: force-push, database reset, hook skip reach outside repo
  by control:sg-session-repo-gates, control:sg-session-repo-nested, control:sg-session-repo-submodule
0028.D8 record = mistakeGuard, not securityBoundary
    Branch protection and owner review control a hostile agent.
    {Write, Edit, shell write} `<state>/session-repos/` => Deny (0029.D6)
    step touches repo => drop bound record
    The drop starts in the same call and stays after a denied call.
    step touches new target => no record
    touches = writes inside && names (path outside || dynamicWord)
      || step inside && (dynamic program || unreadable {wrapper, script})
      || writer operand after `cd` unreadableFolder
    writes inside = nonRead step run in repo || operand inside || output redirect inside
    names = operands <> redirect targets, `/dev/null` too; echo text == path
    {git step, read && no output redirect} => not touches; read = noWriteOperands (0029.D6)
    keep = {Write, Edit, `cp .env.example .env`, `bun test`, `cat ../a.txt`}
    drop = {`node ../x.js`, `bun test 2>/dev/null`, `cat ../a.txt > b.txt`}
    After `git init r`, `echo a > r/a` gives no record. Run `cd r` first.
  why agent runs as same user, so it can write record by hand
  by control:sg-session-repo-record, control:sg-session-repo-copied, control:sg-session-repo-read, src/astack/hook/handlers/destructive.ts#touchesRepo
0029.D1 stdin shell = Static <=> exactly 1 source fd0, `elem` {quotedHeredoc, staticHereString, wholePipeStage}
    shell = {bash,dash,ksh,sh,zsh} reading stdin script, `-s` too
    `bash f.sh` reads no stdin script, so it passes.
    source fd0 = pipe <|> redirect {<,0>,0<>,<&3,0>&3}
    wholePipeStage = static {`echo <words>`, `printf '%s' <word>`, `printf '%s\n' <word>`}, echo: no flag, no backslash
    `cat f | bash` and an unquoted heredoc are Dynamic.
    Static => judge script as plain steps
    other nonempty sources => Dynamic
    wordFilter = line holds whole word {supabase,git,npm,pnpm,yarn,bun,gates,session-repos}, caseless   -- `bun.sh` hits, `github` misses
    Dynamic && wordFilter => deny, workflow off too
    not wordFilter => only 0029.D6 judges line
    fd = unquoted number, `00` == 0
    bare `<` = fd 0, `>` = fd 1
    heredoc | hereString, fd /= 0 => Dynamic
    stdinRedirect on {group, subshell, loop, execStep, evalStep} => allSteps Dynamic
    sources == [] && earlier {stdinRedirect, exec, eval, source, `.`} => Dynamic
    line defines function|alias => Dynamic
    otherwise sources == [] => pass
  why `bash < f`, `bash <&3` and `{ bash; } < f` read as shell with no script, and passed
  over count only `<` to fd 0 | track which steps group feeds
  by control:sg-stdin-source, control:sg-heredoc-fd, src/astack/shell.ts#stdinScript
0029.D2 `$` before {blank, newline, operator /= `(`, closing quote, end} = text
    `$"x"` = doubleQuoted x
    `$'x'` = literal x, decodes only `\n`, `\t`
    other `$` form => word dynamic && splits
    in doubleQuotes: splits <=> form `@` || zsh split form
    guarded git verb && dynamic word outside flagValue => unreadable (0010.D3)
    guarded = {apply -R,checkout,checkout-index,clean,commit,config core.hooksPath,push,read-tree,reset,restore,rm,switch}
    flagValue = VERB_VALUE_FLAGS argument, such as commit `-m`, push `-o`, checkout `-b`
    {`git commit -m "costs $.50"`, `git checkout -b "$X"`} => readable
    `git push origin "$B"` => unreadable
    dynamic git subcommand => unreadable, all verbs
    dynamic {-C,-c,--config-env,--git-dir,--work-tree} value && guarded verb => unreadable
    unguarded verb && dynamic word => pass   -- `git add "$F"`
  why unknown form read as static text, so `gh $"pr" merge 12` hid its verb
  over list of literal `$` forms only | message catalog lookup for `$"..."`
  by control:sg-unknown-dollar, control:sg-dynamic-word, src/astack/shell.ts#expansionAt, src/astack/git-command.ts#VERB_VALUE_FLAGS
0029.D3 These rules need `workflow` on.
    hookSkip judges only {commit, push, `git config` write}; {merge, rebase, fetch, log} same forms => pass
    static pair {GIT_CONFIG_KEY_n, GIT_CONFIG_VALUE_n}, n < static GIT_CONFIG_COUNT == git `-c key=value`
    A `user.name` pair passes.
    missing pair | dynamic pair | pair n >= GIT_CONFIG_COUNT => hookSkip
    other `GIT_CONFIG*` variable, step env | export => hookSkip   -- GIT_CONFIG_GLOBAL, GIT_CONFIG_NOSYSTEM too
    key `include.path` | `includeIf.<cond>.path`, all sources => hookSkip   -- included file not read
    sources = {-c, --config-env, env pair, `git config` write, `git config --unset`}
    A read, such as `git config --get include.path`, passes.
    commit | config hookSkip => ownerGate; push hookSkip => 0029.D5
    The guard does not see config files that `HOME` or `XDG_CONFIG_HOME` moves.
  why git reads these forms, and guard does not read included file
  over deny all GIT_CONFIG pairs, hits `user.name` | read included file, can change after hook
  by control:sg-hook-skip-env, src/astack/hook/handlers/destructive.ts#envConfig
0029.D4 These rules need `workflow` on.
    exportForm before git step => all assignments before git step exported, either order
    exportForm = {export, `declare -x`, `typeset -x`, `set -a`, `set -o allexport`, setopt *, unsetopt *, `options[...]=`}
    exported | stepEnv {HUSKY, LEFTHOOK}, value `elem` {0, false, dynamic} => hookSkip
    bare `export HUSKY` => hookSkip
    An unrelated `export PATH=x` is an exportForm too, and a later `unset HUSKY` changes nothing.
    Variable names and `false` match in any case.
    `HUSKY=0; git push`, no exportForm => pass
    {`HUSKY=1 git push`, `HUSKY=0 make; git push`} => pass
    `allexport` matching ignores case and `_`.
  why guard read exported skip variable only from `export` form
  by control:sg-hook-skip-env, src/astack/hook/handlers/destructive.ts#exportsVariables
0029.D5 These rules need `workflow` on.
    push hookSkip passes <=> recordableRefs && forall source. verified (commit source)
    sources = refspecSources <|> [HEAD]
    verified sha = exists record keyedBy sha. green record && record.profile == blob sha == blob (mergeBase sha record.baseSha)
    blob commit = .claude/pr-review-hardening.profile.md at commit
    `astack gates run --base ref` writes record => cleanTree && greenGates && blob HEAD == blob mergeBase && HEAD unmoved && changedFiles `subset` rewrites
    green gate = exit 0 || when_changed matches no path; red `optional` gate => no record
    exit gates run: record = 0; no record = 1; bad arguments | unknown ref | missing, invalid profile | no state folder = 2
    dirtyTree | other blob => 0 gates run; untracked file = dirty
    changedFiles = tracked files only
    missingBlob || commit hookSkip || push hookSkip {--all,--branches,--mirror,--tags} => ownerGate
    source lacks record {`:old`, newer commit} => ownerGate
    `--base HEAD` binds the record to the HEAD profile.
  why record named no profile, so push under edited profile could skip hooks
  over blob at base tip, drops records behind profile change | base profile, skips new PR gate
  by control:sg-gates-run, model:SessionGuards.HookSkipNeedsGates, src/astack/gates.ts#profileBlobs, src/astack/hook/handlers/destructive.ts#recorded
0029.D6 recordFolder = <state>/{gates,session-repos}   -- always on, <state> 0034.D2
    {Write,Edit} inside => deny
    shellTargets = stepWrites.redirects <> writeOperands
    writer source operand counts: `cp <gates>/x .` => deny
    redirects = {>,>>,>|,&>,&>>,<>,>&} minus {`>&-`,fdCopy,/dev/null}
    noWriteOperands = static bareProgram && (anyArgs || checkedArgs)
    anyArgs = {cat,cd,cmp,df,diff,du,echo,grep,head,jq,ls,md5,md5sum,realpath,sha1sum,sha256sum,shasum,stat,tail,tr,wc}
    checkedArgs = {[,test,export,find,file,astack}, READ_PROGRAMS judges args
    astack reads only = `skill-path` | `check <name>` | `check-<name>`, name `elem` {adr,ci-pins,comments,effects,hardening-profile,migrations,plan,pr,review-growth,spec-drift,stack-config,ste,ticket,types}
    other programs = writers, such as {less,git,rg,uniq,sedFiles,`./cat`,`find -delete`,`file -C`,`file -0C`,`astack check {proof,pr-head,laws}`}
    resolve {stateVars,tilde,literalVariables,symlinks,globPrefix,git `-C`}
    shellTarget inside || parent recordFolder => deny
    names = whole path segment {gates,session-repos} caseless in withoutNoteBodies command || statePath anywhere
    {commit message, echo text, comment} count as names
    names => deny {unknownTarget, nonGit writer <> -c|-e|--eval|--command}
    not names && unknownTarget => pass
    skip quotedHeredoc => sole cat|tee file sink && remainingSteps readOnly
    literalVariables => single unconditional absolute assignment && plainUsesOnly && noHiddenBindings
    ending parseFailure
      | visible skip|force flag || static path in recordFolder = ownerGate
      | otherwise = write literal >=> rerun, no owner
  why record writes passed, 689 parse failures asked owner
  over track shell variables across steps | folder permissions, agent owns folder
  by control:sg-step-writes, control:sg-output-redirects, control:sg-gate-folder, control:sg-gate-folder-reads, control:sg-gate-folder-unplaced, control:sg-gate-name, control:sg-parent-writes, control:sg-parse-ending, src/astack/shell.ts#stepWrites, src/astack/hook/handlers/destructive.ts#recordFolderReasons
0029.D7 These rules need `workflow` on.
    `core.hooksPath` target passes <=> git uses target now
      || HEAD holds >= 1 hook 100755 in target && forall activeHook. HEAD target holds same name, 100755, same bytes
    activeHook = executable file, git hook name, in hooks folder git uses now
    A hook that only the index holds does not count.
    relative target = path below repoRoot, not cwd
    {`..` segment, symlink, folder outside repo, missing folder, empty value} => hookSkip
    target not in use && workingTree change under target => hookSkip   -- untracked, ignored files too
    target in use && workingTree change => pass
    {`git config --unset core.hooksPath`, `--config-env=core.hooksPath=<name>`} => hookSkip
    A read, such as `git config --get core.hooksPath`, passes.
  why check compared hook names, so hooks that exit 0 passed
  over hook names only | only folder in use, denies first install
  by control:sg-hooks-path, src/astack/hook/handlers/destructive.ts#tracksHooks
0029.D8 gateRecord = mistakeGuard, not securityBoundary
    Branch protection, CI and owner review control a hostile agent.
    A green record permits only the hook skip of 0029.D5, never a shared force-push, and does not replace CI.
    known gaps = {tool unread by hook, variable absent in line, edited profile && `--base HEAD`}
  why agent runs as same user, so no key or folder mode stays out of reach
  over signed record, agent owns key | folder permissions
  by review
0032.D1 hook handler || handlerHelper: read {repoFile, git, profile} => Context.ports
    helper outside src/astack/hook/ => same rule
    exempt = 0032.D6 list
  why no test could record repo reads, delete repo and replay call
  over direct disk calls, faked with temp repos
  by control:hook-port-replay, control:hook-no-direct-read
0032.D4 Context.ports :: Ports
    The field is required, with no disk fallback.
    HookDeps.ports :: () -> Ports, default processPorts
    {runHook, runCursorHook, runAntigravityHook} call deps.ports once
    All handlers and steps of one call share that value.
    The decoder gets `files.readText`.
  why handler could bypass optional port in silence
  over optional Context.ports with disk fallback
  by control:ports-one-edge
0032.D5 handlerHelper takes port type used: FilePorts | GitPorts | Ports
    change helper => move all callers in same change, CLI callers too
    CLI caller => passes `processPorts()`
    No old path form stays beside a port form.
    `parseTypePolicy` parses the `types` section.
  why 14 hook files held 74 direct reader calls, plus helpers passed as values
  by control:hook-no-direct-read, src/astack/types/policy.ts#parseTypePolicy
0032.D6 outside Ports = stateStores <> gitHubReaders <> principleSkills
    stateStores = {steState, eventLog, ledger, sessionRepos, gateRecord, cursorStore, denyCopy, sessionPrs}
    State stores read and write the disk directly in the state folder.
    test isolates state => own `ASTACK_STATE_DIR`
    `outbound` and `duplicate-pr` take their GitHub reader as an argument.
    A handler with a state store keeps the class `fs-write` in `astack check effects`.
  why state port adds about 27 call sites across 5 stores outside change scope
  over state port in same change
  by src/astack/state.ts#stateDir, src/astack/hook/handlers/duplicate-pr.ts#duplicatePr
0032.D9 hook-port-replay = record answers repoCopy >>= delete repoCopy >>= replay, fresh state folder
    verdict replay == verdict recorded
    verdict processPorts deletedRepo /= verdict recorded
    replay asks unrecorded question => fail
    fixtures = `RUNS` (all handlers reading ports) <> Cursor stop; new reading handler => new row
    No test finds a reading handler with no fixture.
    hook-no-direct-read: value import {disk reader, git reader} in src/astack/hook/ => fail; type import passes
    disk reader, git reader = `READERS` list in test; new reader function => add name
    handler imports `node:fs` | `node:child_process` => fail   -- only src/astack/hook/handlers/
    A helper outside `src/astack/hook/` can still read the disk on a path that no fixture runs.
    import control misses {default import, re-export, `node:fs/promises`, dynamic `import()`, `Bun` calls}   -- still forbidden, 0032.D1
  why handler can read disk beside port, and tests still pass
  over hand-written fakes, agree with handler that also reads disk
  by control:hook-port-replay, control:hook-no-direct-read
0033.D1 stagedText body = fold (steps before bodyStep) (disk body)
    bodyStep = step sending file, such as `gh pr create --body-file` | `git commit -F`
    match = resolved path, not spelling; untouched => Text disk <|> Missing
    staticWrite = static {echo, printf, tee, cat (heredoc | here-string)}
    text holds variable || substitution => not static => unreadFlag
    `&>` == `>`, `&>>` == `>>`
    certain overwrite => replace && clear unreadFlag
    certain append => (priorText <|> "") <> appendText, preserve unreadFlag
    certain = startsAndOrList || (precedingLink == `&&` && onlyAndLinksThroughBody)
    skippable = after `||` | background | bodyPipeline | nested
    nested = {if, case, loop, group, subshell, function, substitution, nested shell}, also if always run
    A skippable write is never certain.
    skippable write || concurrent write || bodyRedirectHitsFile || dynamicBodyRedirect => unreadFlag
    A write after the body step does not count, unless both run at the same time.
    unreadFlag => Unread disk <|> Missing
  why hook runs before command, so disk read judged old text
  over keep disk read | treat all writes as certain | check after command, needs PostToolUse and new Codex pin
  by control:body-file-staged, control:body-file-conditional, control:hook-staged-body, src/astack/shell.ts#stagedText
0033.D2 step => Unread <=> dynamic writeTarget || unreadable (script | wrapper | program) || (step names basename body && (dynamic folder || fileWrites cannot parse step))
    dynamic writeTarget => Unread, also if step names no body file: `npm test > "$LOG"`
    bodyStep in dynamic folder => Unread
    basename match ignores folder: `sed -i` on `sub/body.md` => Unread
    examples Unread = {`sed -i`, diff, cp, `rm body.md`, `git add body.md`, `cat a.md > body.md`, python heredoc, tee dynamic heredoc}
    heredoc text naming body counts <=> fileWrites cannot parse heredoc step
    reader {cat, head, tail, grep, wc, ls, test, `[`, astack}, redirect `elem` {none, /dev/null} => never Unread
    A script that writes the file, in a step that does not name the file, stays unseen.
  why step can change body in form that hook cannot parse
  over parser per interpreter, list has no end | match by spelling, misses `./body.md` | Unread for all steps naming path
  by control:body-file-unread, src/astack/shell.ts#stepEffect
0033.D3 body == Unread => {ste-artifact, pr-body, ticket, duplicate-pr} judge disk text
    bad disk text => deny as before; Unread alone => no deny
    `gh issue edit` gets STE advice only, never a deny.
    ste-artifact reads gh pr {create, edit, comment, review} | gh issue {create, edit, comment} | `git commit -F`
    pr-body reads gh pr {create, edit}; ticket reads `gh issue create`; duplicate-pr reads `gh pr create`
    1 Unread body => 1 `ste-artifact` line "could not read <file>" && 1 event (rule `unread-body`, no path)
    outcome event | `ste-artifact` denies = `masked`
      | otherwise = `advise`
    A deny of any hook hides the note, and a deny of another hook leaves the event at `advise`.
    missing file || body only in variable => no body check, no note; title && head checks stay
    `outbound` follows 0034.D5 instead.
    {ste-artifact,pr-body,ticket,duplicate-pr} run => group enabled (0043.D2)
    group ste off => no note, no event; disk checks in group workflow stay
  why skipped unread body turned 8 denies into allow
  over skip unread body | deny unread body, stops valid python write
  by control:hook-unread-body
0033.D4 deny shell && count topLevelStep >= 2 => first line = "Nothing in this command ran." <> count <> names
    example tail = "It had 2 steps. git, git."
    topLevelStep = parseShell command, pipe parts included, substitution bodies excluded
    name step = first word `notElem` {env assignment, reserved word}
    no such word => not counted: `A=1; git push` = 1 step
    `bash -c 'git a; git b'` = 1 step, name `bash`
    A `cd` counts, and the line gives no advice.
    1 step || note || allow => text unchanged
    A deny stops the whole call, so no earlier step of the command ran.
    On Cursor, `user_message` holds only this line, and `agent_message` holds the line and the reason.
    The line comes after `combineAll`, so `combine` stays a monoid.
  why agent thought steps before denied step had run
  over count with `shellSteps`, drops cd | tell agent to send steps again
  by control:chain-deny-line, control:chain-deny-line-cursor
0033.D5 sameRepo x y = slug x == slug y
    slug = lowercase owner/name, minus {scheme, user, host, `.git`}
    The same owner and name on another host counts as the same repo.
    The next rules need `workflow` on.
    namedRepo | gh = `--repo` | `-R`, never GH_REPO
      | github mcp = owner/repo
      | cocode `pull_request_update` = `repository` field
      | otherwise = Nothing
    foreign = namedRepo exists && (origin == Nothing || not (sameRepo namedRepo origin))
    missingHeadings {prCreate shell|mcp,ticket shell}
      | foreign = Advice
      | otherwise = Deny
    A PR edit or update gets the link check and no heading check.
    prLinkFindings /= [] => Deny, also if foreign: closing word before ticket ref
    requirePartOf = not foreign && `tracker.requirePartOf` in work tree profile, not base branch
    gh flag `elem` {`-f`, `--fill*`, `-w`, `--web`, `-e`, `--editor`} => no heading check, no link check, also beside `--body`
  why explicit origin previously weakened heading checks
  over all named targets advisory
  by control:repo-origin, control:repo-origin-issue, src/astack/gh.ts#foreignRepo, src/astack/hook/handlers/pr-body.ts#linkVerdict
0034.D1 hashRule = src/astack/deny-list.ts on `node:crypto`
    The hook, scripts and tests import this one copy.
    exports = {HashMatcher, parseHashList, nameHash, wordTokens, sha256, MAX_NAME_WORDS}
    list line = 64 lowercase hex = sha256 (join (wordTokens name)); other line = error, also empty line
    wordTokens = lowercase, split at camelCase | nonAlphanumeric
    name = 1..4 words; hit = 1..4 adjacent whole tokens, joined
    `Blue Heron` == `BlueHeron` == `blueheron` == `blue-heron.md`; `blueherons` | `blue heron2` => no hit
    pathCarriesListedToken = path scan only, also hits inside word
  why CLI bundle builds only from src/astack and also runs on node
  over copy of matcher in src/astack, two hash rules drift
  by src/astack/deny-list.ts#HashMatcher, scripts/deny.ts#nameHash, src/astack/hook/handlers/outbound.ts#HashMatcher
0050.D1 deniedNames = companionList <> {p.name | p <- projectConfigs, not p.lint.publicName}
    `lint.publicName` absent = False
    readTargetDeny :: [ProjectConfig] -> TargetDeny; loadHashLists :: TargetDeny -> HashLists
    `publicName: true` frees only the name of its own project.
    scans = {tree, apply, pre-push}
    companionList holds name => denied, also given `publicName: true`
    Only the owner sets this field, because a pushed name stays public.
  why owner publishes some project names, and each config keeps its profile and gates
  over delete project config, loses profile and gates | allow list in public repo, publishes each allowed name
  by tests/neutral.test.ts, scripts/lib/target-lint.ts#denylistFor
0034.D2 denyCopy = <state>/deny/names.sha256
    <state> = ASTACK_STATE_DIR <|> XDG_STATE_HOME/astack <|> ~/.local/state/astack
    The `outbound` guard is on by default, and no `hooks` key turns it off.
    writers = `bun run deny add` | `bun run deny sync`, source companion
    add = companion list >=> denyCopy, also if name already listed; sync = denyCopy only
    Each machine needs its own `bun run deny sync`.
    exit 1 = {example companion, bad companion list, no state folder, failed copy}
    exit 2 = {usage, name > 4 words, companion lacks `projects/`}
    denyCopy missing => no check, no message, unread body passes too
    bad line || unreadable copy || handler throws => deny all gitHubTextWrites, {clean text, no text, private target} included
    So `gh issue close 5` and `gh pr merge 5 --squash` get that deny too.
    Other calls pass.
  why hook env often has no ASTACK_COMPANION_DIR
  over read companion through ASTACK_COMPANION_DIR
  by control:deny-sync, control:outbound-fail-closed, control:outbound-fault
0034.D3 gitHubTextWrite = gh {issue,pr} {create,new,edit,comment,close,reopen}
      | gh pr {review,merge}
      | gh {release,gist,repo} {create,new,edit}
      | `gh api`, method /= GET, all endpoints
      | (unreadable step (0033.D2) || dynamic folder) beside word `gh`, text = whole command, body file unseen
      | mcp toolWord `elem` WRITE_VERBS && (server contains github || tool matches `pull_?request` || issueTool)
    method = (`-X` | `--method`) <|> (field|input => POST) <|> GET
    dynamic method => write; `-X GET` beside field => read
    `gh api "$X"` => read; `gh api {$X, "$@", "-$X"}` | variable endpoint beside other endpoint => write, Unknown
    `gh api graphql -f query=` => write, also read query
    issueTool = issueWord && (gitHubIssueOrPrUrl || server lacks {linear,jira,atlassian,gitlab,sentry})
    WRITE_VERBS = {add,comment,create,edit,merge,post,push,reply,respond,review,submit,update,write}
    texts gh = {title, subject, body, notes, description, comment, field, body file, gist file}, not label
    texts unparsedStep = all static words, label too
    texts mcp = all nested strings
    out = {gh discussion, gh label, wiki, commit text}   -- pre-push scan reads commits
  why GitHub text previously left unchecked via gh and MCP
  over creates only, lets comment, review and edit pass
  by control:outbound-writes, control:outbound-api-get, control:outbound-text, src/astack/outbound.ts#isMcpWrite
0034.D4 listedName in text => (pass <=> targets /= {} && forall repo in targets. visibility repo `elem` {private,internal})
    ghAction = issueOrPrUrl <|> `--repo` <|> GH_REPO <|> gitHubRemotes
    gitHubRemotes = all remotes, fetch | push; 1 public remote => deny
    GH_REPO = prefix on step <|> hook env; set elsewhere in command => Unknown
    ghApi = literalRepoEndpoint | placeholderRepoEndpoint (GH_REPO <|> gitHubRemotes) | Unknown
    mcp = issueOrPrUrl <|> inputRepo <|> projectGitHubRemotes
    unparsedWord || unknownFlag || flag before group (`gh -R o/r issue create`) || dynamicSelector || conflictingSelectors || gh {gist,repo} => Unknown
    conflictingSelectors = url /= `--repo` | 2 repos | url beside number
    listedName && (Unknown || noVisibility) => deny
    noVisibility = gh fails | 4 s timeout
    `PUBLIC_REPO` (`vahaah/astack`) is always public.
    `gh` reads visibility only on a hit or unread body (0034.D5).
    reason = {hashPrefix (8 hex), targets}, never name | text line
  why 4 open issues named client projects
  over PUBLIC_REPO as only public target, lets client name into upstream issue
  by control:outbound-text, control:outbound-fail-closed, src/astack/hook/handlers/outbound.ts#exposed, src/astack/outbound.ts#apiWrite, src/astack/outbound.ts#mcpTarget
0034.D5 These rules need a valid `denyCopy`.
    text only in variable, `--body "$BODY"` => pass; static words beside variable stay checked
    body = unreadable piped stdin | variable file | unquoted `--body $BODY` | flag-like word `"-$X"` => target Unknown => deny, `--repo` ignored, private repo too
    readable stdin = heredoc | here-string | `< file` | static pipe {`echo text`, `printf %s text`, `printf '%s\n' text`}
    other pipe => unreadable: `cat a.md |`, `echo -n text |`, `printf 'text' |`
    body file Unread (0033.D2) || missing => require nonempty targets, forall repo in targets. visibility repo `elem` {private,internal}
    Both denies ignore the text, so a clean text gets one too.
  why guards stop agent mistakes, not hostile agent
  over deny all unread writes, hits `--body "$BODY"`
  by control:outbound-unread, control:outbound-staged, src/astack/hook/handlers/outbound.ts#writeVerdict
0034.D6 These rules need `workflow` on.
    create pr, `Part of` links open pr by same author => onePrReason => deny
    create pr = `gh pr create` | mcp tool naming create && pull request; `gh pr new` => no check
    link = `#N` | `owner/repo#N` | pr url, case ignored, only in first nonblank body line
    extra words beside link => no link: `Part of #12, see notes`
    openPrs = `--author @me --state open`, limit 100, target repo
    link names closed pr | issue => no reason
    openPrs unreadable => allow
    The session does not matter.
  why second and third PR of one session linked first by `#N`, and ticket keys missed it
  over ticket keys only
  by control:part-of-open, control:session-pr-rule
0034.D7 These rules need `workflow` on.
    record = <state>/pr-sessions/<session>.json = {split, opens :: [{root, repo, base, head}]}
    root = git root; repo = `--repo` <|> GH_REPO <|> origin; base = `--base` <|> origin HEAD; head = `--head` <|> current branch
    appendAttempt <=> sessionStore available && head known && openList read && duplicateReasons == [] && sessionReasons == []
    The append comes before the create runs, so a failed create also leaves an entry.
    onePrReason D7 <=> exists o `elem` opens. same {root, repo, base} o pr && head o /= head pr && openOnGitHub (head o)
    A second worktree is another root, so it gives no reason.
    no session id || missing record || unreadable record => opens == []; 0034.D6 stays
  why guard forgot previous session opens
  over session key without root, denies Orchestrate worktrees
  by control:duplicate-pr-session, control:session-prs-roundtrip, control:session-pr-rule, src/astack/hook/handlers/duplicate-pr.ts#verdictOf
0034.D8 stackedBase || splitInstruction => onePrReasons {0034.D6, 0034.D7} == []
    stackedBase = base pr == head openPr, same author
    splitInstruction = splitInstructionIn (last human prompt session) <|> False
    One split instruction clears each create until the next human prompt, which sets the value again.
    A prompt that no person typed changes nothing.
    missingSession => splitInstruction == False
    human = personPrompt 0010.D4
    Antigravity gives no prompt grant, and its second-PR denial points to Claude Code or Codex.
    {same head, shared ticket key} => deny stays
  why owner decides split
  over session-wide split | agent-decided split
  by control:duplicate-pr-session, control:session-pr-rule, src/astack/ste/session.ts#humanPrompt, src/astack/hook/handlers/duplicate-pr.ts#duplicatePr
0034.D9 splitInstruction prompt = exists clause. openVerb before prWord && (split before prWord || {second, separate, another, two} directly before prWord)
    openVerb = {open, create, make, ship, put, file, raise, split}, exact form
    prWord = pr | prs | `pull request` | `pull requests`
    `split this PR` => True
    `new PR` | `third PR` | `own PR` | `a second small PR` | `fix it in a separate PR` => False
    {negation, question, `one PR`, `into one`, `into the first`} => False
    negation = {`avoid`, `can't`, `cannot`, `don't`, `never`, `no`, `not`, `prevent`, `shouldn't`, `stop`, `without`, `won't`}
    `open a second PR without tests` => False
    clause ends at {`,`, `;`, `.`, `:`, `!`, `?`, newline, `but`, `then`}; negation counts in own clause only
    question = whole sentence ends `?`
    `don't merge, but open two PRs` => True
    The reader `src/astack/pr/split.ts` skips code fences and quoted lines.
  why clause that closes, merges, folds or reviews second PR asks for no split
  by control:split-instruction
0034.D10 outbound handler `notElem` models
    `formal/models.json` holds an unmodelled row with control `outbound-text`.
    failClosed holds src/astack/hook/** => handler needs model glob | unmodelled row
  why rule has no state and no order, so model only restates law
  over SessionGuards invariant with conformance rows, TLC then runs on changes
  by control:outbound-text, control:rl-fail-closed-tree, control:outbound-fault
0040.D1 allowed (`bun scripts/reflect.ts --all-projects`)
      | inCoCode = newest input == ownerMessage "reflect across all projects", exact case, no other text
      | otherwise = person in terminal && not agentShell   -- agent variable, such as CLAUDECODE
    terminal = stdin && stdout both TTY, no pipe, no redirect
    In CoCode, a terminal does not replace the owner words.
    A notification, relay, delegate or scheduled prompt is no owner message.
    both => lastScan == Nothing || age lastScan >= 14 days
    lastScan = <astack state folder>/reflect/last-scan; future date => refused
    The script writes the date before its first read, so a scan with zero calls still counts.
    A refused scan reads no session and writes no date.
    otherScan starts now || state folder refuses write => refused
    refused => exit 1, reason on stderr
    workspace scan => no words, no limit, only sessions in astack worktrees   -- no flag
    window = last 30 days | {`--since`, `--until`}
  why problems show only across sessions; transcript rule stood in prose, no code enforced it
  over scan only astack workspace, shows 4% of denials | words inside longer message, quote can hold them
  by control:reflect-scan-grant, control:reflect-person, src/astack/cocode.ts#isOwnerInput
0040.D2 scan output = rows {class, client, calls, sessions, sessionShare, examples}
    summary = {scope, `since`, `until`, files, failed, unknownRecords, sessions, calls, calls per client}
    class = closed list
    calls row = denied calls; calls summary = all tool calls
    One call can count in several classes.
    examples <= 3 ids `<session>:<event>`   -- `--json`; table shows 1
    {path, command, message, projectName} `notElem` output
    unsafe id => unknown record
    calls == 0 => exit 1, session format possibly new
    calls > 0 && (failed > 0 || client files > 0 && client calls == 0) => partial counts, exit 0
    `--show <session>:<event>` => full id && person in terminal && not agentShell, no 14-day limit
    `--show` prints record text, so only the owner labels a class.
    An agent never opens a transcript of another project.
    The script cannot stop an agent that opens one with its own tools.
  why earlier scripts wrote extracts, and their filter missed 8 of 10 test secrets
  over agent reads short excerpts, filter misses secrets
  by control:reflect-no-text, control:reflect-parse
0040.D3 reflect script = astack repo only, never in plugin
    It has no hook, schedule or daemon.
    reads {Claude Code, Codex}
    Antigravity joins when it runs astack hooks on all machines.
    STE and comment findings stay out, because `astack doctor` owns them (0022.D3).
  why nothing else enforces owner words and no-text output
  over wait until second manual run before script
  by scripts/lib/reflect-scan.ts#COUNTED_BY_DOCTOR
0040.D4 90 days && acceptedItems reflectScan == 0 => delete reflect script   -- start 2026-12-22, end 2027-03-22
    The window is 90 days, not 30 as in 0013.D1.
    accepted = owner accepts item in playbooks/reflect.md
    A scan with no accepted item does not keep the script.
  why 1 scan per 14 days gives only 2 runs in 30 days
  by review
0042.D1 antigravity = decoder <> encoder <> pluginBuild
    events = {SessionStart, PreToolUse, Stop}, `astack hook antigravity <event>`
    decoder reads {`run_command`, `manage_task` Input, `write_file`, `edit_file`, `call_mcp_tool`, `mcp_<server>_<tool>`}
    otherTool, such as `read_file` => `{}`, no check
    `mcp_a_b_c` => judge all splits {server, tool}
    cwd = `run_command` Cwd <|> event `cwd`, not hook process folder
    stdout, exit 0
      | denied call = `"decision":"deny"`
      | session note = injected system message
      | replyRewrite = `"decision":"continue"`
      | otherwise = `{}`
    Stop judges reply <=> ste on && `terminationReason` == `NO_TOOL_CALL`
    plugin = dist/antigravity/astack = {hooks, CLI, skills Agent Skills build}
    Never install a converted plugin of another client, because its hooks run and guard nothing.
    CoCode starts Antigravity with its own folder, and `agy plugin install` never writes there.
    Each install or update needs the CoCode copy step in dist/antigravity/astack/README.md.
    doctor plugin | hooks otherClient = fail | no hooks = note
    ~/.gemini plugin present && CoCode copy {missing, otherVersion} => doctor warn
  why converted Claude plugin ran hooks and guarded nothing: toolCall /= tool_name
  over converted Claude plugin
  by control:agy-decode, control:agy-output, control:agy-cocode, scripts/dist/targets/antigravity.ts#antigravityHooks
0042.D2 antigravity PreToolUse
      | unreadable call || outerError || cliError = Deny, names cause
      | `edit_file`, count Target in file /= 1 = Deny, asks exact text
      | handlerError = 0047.D6
      | noRuntime || node < 22 || timeout 10 s = Allow
    unreadable = not JSON | no `toolCall` | missing argument | wrong argument type | `mcp_` name lacks tool | unknown `manage_task` action, no Input
    `manage_task` {list, kill, status}, no Input => Allow
    absent MCP arguments = `{}`, readable
    absent file && Target == "" => new file, judged as write
    present file && Target == "" => Deny
    {SessionStart, Stop} never block, also on unreadable input
    {Claude Code, Cursor} unreadable call || outerError => Allow
    Deny {unreadable, cliError} => ask owner {update astack, `astack doctor`, disable plugin}
  why unread calls passed silently through whole release
  over permit, as in Claude Code
  by control:agy-unreadable, control:agy-launcher, src/astack/hook/antigravity.ts#runAntigravityHook, src/astack/hook/dispatch.ts#judgeEach
0042.D4 The hook drops advice in Antigravity.
    allowed call && advice => `{}`
    reaches agent = {deny, sessionText, replyRewrite}
    The count of open findings after a failed rewrite needs a prompt event, so it does not show there.
  why live test: agent never gets reason of allowed call
  by control:agy-output
0043.D1 mergeRule = task <> applicable AGENTS.md <> `.astack/profile.json` merge
    Read both files at the target repo's base revision, so a PR cannot relax its own rules.
    merge = {authority: "standing" | "turn", standingBases?, requireChecks?}
    absent merge setting => no condition, no approval step
    An absent setting is no merge request, so the task still decides.
    unreadable rule => report >=> resolve before reliance
    authority turn && base `notElem` standingBases => approval currentTurn
    authority standing => withinTask, no further approval, `standingBases` invalid
    requireChecks => checks currentHead pass; {pending, missing, failed} /= pass
    userStop {"full stop", "review only", noMerge} => never {merge,queue,autoMerge}
    reread {base,head} before merge; changed => reapply rules
    Use the native merge tool, such as `gh` or MCP.
    The host enforces branch protection. Never bypass it.
    No hook judges a merge or infers a grant.
    A release or deployment needs its own permission.
    merged => confirmed {state,commit,base}; queued /= merged
  why MCP merge failed absent profile, hook guessed permission
  over optional merge hook, needs prompt parser per host
  by control:sg-native-merge, src/astack/profile.ts#mergeProblems, marketplace/plugins/astack/skills/mode/playbooks/shipping.md
0043.D2 defaultGuards = {workLoss, sharedHistory, dbReset, outboundDeny}
    No `hooks` setting turns a default guard off.
    optIn = `.astack/profile.json` hooks {workflow, ste, types, comments}, all booleans
    {absent, unreadable} profile || absent section => optIn == {}
    1 invalid field => whole section ignored, optIn == {} && validation reports all invalid fields
    `hooks.profile`
      | "strict" = all 4
      | "minimal" = {workflow}
      | absent = groups set `true`
    An explicit boolean overrides its preset.
    The innermost repo of the event folder gives the settings, and CLI and CI checks ignore them.
    inner repo lacks profile => optIn == {}, outer profile unread
  why plugin forced style and workflow on repos that never chose them
  over disable every hook
  by control:hook-policy-opt-in, control:sg-conformance-hook-policy, control:sg-workspace-choice, src/astack/hook-profile.ts#hookPolicy
0043.D3 process = userConstraints <> repoRequirements; defaults = native   -- merge, proof, writing, model, review
    merge => 0043.D1
    model = user || repo selection <|> host model
    Use of one skill does not adopt the workflow.
    The proof gate is optional, and a review profile can omit `change-proof`.
    proofGate repo => currentProof per change
    The worker card keeps its scope and privacy limits in each repo (0036.D3).
    Apply checks the gates against required CI jobs.
    doctor {hostStyle,absentSharedRule} = note
    doctor brokenRuleLink = fail
  why one asked skill dragged whole workflow in
  by control:repo-merge-profile, control:dt-native-styles, marketplace/plugins/astack/skills/mode/SKILL.md
0047.D6 handler throws => ownVerdict = handler.failed event error context <|> Nothing
    handler.failed throws too
      | group handler == Nothing = Deny, names {handler, error}
      | otherwise = Nothing
    destructive lacks `failed` => ownVerdict = Nothing
    `outbound` follows 0034.D2.
    callVerdict = combineAll (map (default Allow) handlerVerdicts)
    sibling Deny => callVerdict Deny
    error outside handlers | antigravity = 0042.D2 | otherwise = Allow
  why optional fault leaves other verdicts intact, required fallback fault denies
  by control:hook-fail-open, control:sg-guard-error, control:sg-guard-error-twice, src/astack/hook/dispatch.ts#failureVerdict
0047.D7 guards = mistakeGuard, not securityBoundary
    Branch protection and owner review control a hostile agent.
  why agent runs as same user, so it can write state, env and hook files
  by review
```

## Writing

```adr
0022.D1 finding {ste-artifact, ste-reply, comments} hook => 1 JSON line in `<state>/ste/<session>/events.jsonl`
    finding = all outcomes 0022.D2, not denies only
    keys == {time, turn, release, pid, handler, check, event, surface, rule, outcome, fingerprint}
    keys `notElem` {sentence, excerpt, comment, path, session}   -- folder name = session
    label text = transcript at (session, turn, time) >=> run check again
    check `elem` {ste, comments}
    STE finding in kept comment: handler comments, check ste, surface comment
    fingerprint = `<rule>:<8 hex>`, fnv1a (rule <> normalized sentence | quote)
    release = pluginManifestVersion <> build stamp; no manifest => "unknown"
    Each line is one append, and no hook rewrites the log.
    session folder idle > 14 days => pruned
    no state folder || invalid session id => no line
    unread body => 1 line, rule `unread-body`   -- 0033.D3
  why hooks kept no record that can tune rule; transcript already holds text
  over sentence in event, log must hold no client text | shared log outside session folder
  by control:tel-notext, control:tel-append, control:tel-release, model:FindingTelemetry.OneLinePerFinding
0022.D2 outcome | blocks = deny
    | quiet rule = quiet   -- advice note omits finding
    | ledger demoted measured finding = demoted   -- agent sees advice
    | otherwise = advise
    quietRules = {noun-cluster, ing-form, hedge, symbol}
    ledger demotes fingerprint <=> prior denies in session >= 2
    exactRules {contraction, semicolon, dash, latin, `and-or`} => never demoted
    handlerRun denies && outcome `elem` {demoted, advise} => masked   -- agent never sees
    comments check outcome `elem` {deny, advise, masked}
    reply finding | Stop hook sends back once = rewrite
    | rewrite still holds = pending
    advise-tier finding in reply || {subagent, headless} reply => no line
    parallel || repeated reply hook => no second line
    A log error never changes a verdict.
    refreshRun => no line, no ledger count   -- Cursor recheck at stop
    note hidden by other handler = advise, pid joins both runs
  why deny ledger held one count per fingerprint, no surface, outcome or time
  over record only denies | log error that denies, telemetry must never block work
  by control:tel-outcome-map, control:tel-outcome, control:tel-reply, control:tel-safe, model:FindingTelemetry.LogNeverChangesVerdict
0022.D4 change (steRule || commentAdvice) => log age >= 1 week && labelled sample && log counts decide
    The week starts when the owner installs the release, not at merge.
    source = events.jsonl, not denyLedger   -- ledger = measured denies only
    sample = drawn across all outcomes, not denies only
    sentence caps {procedural 20, descriptive 25} words stay
  why no data shows which rule gives false denies
  over soften hooks now
  by review
0022.D5 ownTextGate: fence outside docs/ = prose <=> info string `notElem` CODE_AND_DATA_FENCES
    list = scripts/lib/ste-own.ts, pinned in tests/ste-own.test.ts; new info string => edit both
    compared part = first word in info string, case ignored
    {bare, `md`, `prompt`} fence = prose
    data lines => data info string, e.g. `tsv`
    docs/ fence = formula, skipped
    scope = own text <> text rendered by apply
    deny finding in prose fence => `bun run validate` fails, names file line
    number <> unit {ms, s, min, h, KB, MB, GB, px} = 1 word, decimal too
    number <> plain noun = 2 words
    word after {digits, two..ten, required, failed, failing, passing, green, red, flaky, pending} = noun, not verb
    comma after word => no object
    "CI checks the branch" keeps its note.
    lengthFix text: 3+ items => bullet list
  why templates that agents copy held 20 deny findings in fences, and gate read no fence
  by control:own-fence, control:own-fence-list, control:own-zero, control:unit-one, control:noun-checks
0026.D1 lex src lang | lang `elem` {ts, tsx, jsx} = comments (scan src jsxFlag)
    | otherwise = own lexer in src/astack/comments/lexer.ts
    jsxFlag = lang /= ts; {.js, .mjs, .cjs} = jsx; {.mts, .cts} = ts
    scan = src/astack/types/scan.ts, 1 lexer, readers {comments check, types check, `astack check effects`}
    fix {regex, JSX, template} rule => edit scan only
    comment = {text, line, block, start, end}
    scan fails <=> unclosed {string, template, block comment, JSX} || extra "}"
    scan fails => comments == {} && complete == False
    unclosed {regex, "{"} => scan still completes
    complete == False, text before | after change => comments, types checks report nothing in file, change passes
    scan fails => `astack check effects` prints 1 finding, rule `source`, still exit 0
    own lexer langs = {sql,swift,kotlin,go,rust,css,scss,python,shell}
  why two lexers with 14 and 24 keywords disagreed on slash; each regex fix landed twice
  over two lexers, same keyword set | new shared module: moves 480 lines, one more importer | `typescript` package: dev dependency, absent in bundle
  by control:cs-incomplete, model:SourceScan.FailedScanIsIncomplete, src/astack/comments/lexer.ts#lex
0026.D2 previous token `elem` {".", "?."} => word ends value, keyword too
    word ends value => next "/" = division, later comment stays
    word ends value => next "<" /= JSX
    example = `obj.default / 2; // note` keeps comment in both checks
  why both lexers lost comment after `obj.return / 2;`
  by control:cs-member-comment, control:cs-member-type, model:SourceScan.MemberNameIsValue
0026.D3 takesOperand word opening | previousToken `elem` {".","?."} = False
    | word == "default" = (previousToken == "export")
    | opening == "<" && word `elem` {extends,new} = False   -- type parameters
    | otherwise = word `elem` OPERAND_KEYWORDS
    takesOperand => next "/" = regex, next "<" = JSX if jsxFlag
    OPERAND_KEYWORDS = {return,typeof,instanceof,in,`of`,new,delete,void,throw,case,`do`,else,yield,await,extends}
    {as,satisfies,keyof,let} end value
    EXPRESSION_KEYWORDS = OPERAND_KEYWORDS <> {default,as,satisfies,keyof,export,import,const,let,var}, only hatch walk reads
    The scan keeps the next 3 limits.
    previousToken `elem` {")","]","}"} => next "/" = division, regex after if head, block too
    name `elem` {`of`,yield,await} || previousToken `elem` {"++","--"} => next "/" = regex
    jsxFlag, `<Item>(` after {"=", ":"} = JSX => scan fails
    name <= 2 characters `<T>(`, `<T,>`, `<T extends` = type parameters
  why no regex or JSX follows `as`, `satisfies`, `keyof`, `let` as keywords, so rule loses no form
  over unchanged keyword set misreads regex after export default
  by src/astack/types/scan.ts#takesOperand, control:cs-regex, control:cs-name-comment, control:cs-name-type, tests/astack/lexer.test.ts
0026.D4 Each copy of the keep list names each keep class in exactly one item.
    keepClasses = {"license", "external dependency", "prettier-ignore", "public API contract", "RFC"}
    keepListCopies = {rules/comments.md, coding-rules SKILL.md, comment-judge.md, KEEP_LIST, hardening references/comments.md, AGENTS.md}
    match = keyword as whole word, case ignored
    KEEP_LIST items = text after first ":", before second ":", split at ";"
    test reads first list under keep heading; other wording = free, review only
    item = 1 line, starts "- "; blank || wrapped line ends list
    rules/comments.md = anchor: 1 item names exactly 1 class
    new copy => add row in tests/keep-list.test.ts `COPIES`
    failure names copy, class
  why each copy paraphrases frozen quote, so only class keywords can match
  over compare exact text: each STE paraphrase then fails
  by control:keep-tie-copies, control:keep-tie-anchor, src/astack/comments/check.ts#KEEP_LIST
```

## Plan

```adr
0020.D2 No PR holds only plan edits.
    boundaries mergedSession <= 1; boundaries lastSession == 0
    n > 1 => PR session n holds boundary session (n - 1)
    commits authorized => {boundaryEdits, milestoneExit} on nextSessionBranch, plan file in required proof
    boundaryEdits = first commit nextSessionBranch
    pause => handoff, no commit, no push   -- 0043
    The last session PR carries the close and deletes the plan.
    origin/HEAD commit subject since `reviewed` names session => board `merged?`, no start line
    Only a brief with a valid `reviewed` date gets the mark.
    names = whole word `<block>/<session>`, same case
    bare blockHandle names session <=> brief holds 1 session
    `merged?` mark closes no dependency; tracker state beats mark
    After a `merged?` mark, read the PR, and set the brief to done only when it merged.
  why each plan-only PR cost one CI run and one review; one organization hit Actions cap
  over plan PR per merge | docs-only CI path, product repo owns CI
  by control:boundary-once, control:close-deletes-plan, tests/astack/plan-session.test.ts
0020.D3 Resume step 7 runs after `git fetch`, and its first match wins.
    first match
    | PR `now` merged && nextSessionBranch exists = continue nextSessionBranch, no second boundary
    | default rows exist = ratification round
    | PR `now` merged = session boundary
    | divergence trigger fired = Diverge
    | programme holds open decision = settle first one
    | otherwise = report next step, start command
    An unattended resume stops after the `start` trail row, before step 7.
    A resume that edits the plan sets `reviewed` to today.
  why main names merged session `now` until next plan edit merges, so second clone reruns boundary
  by control:boundary-once, model:PlanBoundary.OneBoundaryPerMerge
0020.D4 decisionRow graduates => cells = handle <> (`Graduated to ADR NNNN Dm` | `Graduated to NNNN.Dm`), other cells empty
    The text goes into the Decision cell, and the row keeps all 7 cells.
    Decision cell = 1 cite; second cite || other text => row counts as live
    cite names no ADR heading && no live log entry => error, also given no `--base`
    The row leaves the live rows.
    `check-plan --base` accepts graduated row, ownerRow too
    graduated handle live again => error; step `Covers` names graduated handle => error
    base row absent | Record cites resolving decision || session closed since base = ok
    | otherwise = error
    Graduate a row that an ADR holds, because a deleted top row frees its number.
    The boundary can delete a row that tests or types now hold.
  why deleted row frees its number; full row with ADR record saves no bytes
  over delete graduated row, frees number of top row
  by control:grad-once, model:PlanBoundary.RowLeavesWithAuthority
0037.D1 codePlan => S3 picks context in `CONTEXT.md` && S4 drafts domain block, `astack check-plan --template=domain`
    S5 links each block step to one `Files` cell `<module>#<name>`.
    S6 adds a law for each `inv` and each write `cap`.
    A `cap` that the steps only read needs no law.
    check law = `tsc` | `prop <control-id>` | `tla <Model>.<Invariant>`
    Each law check runs on code.
    `tla` => invariant `elem` formal/models.json
    no code path => no domain block
    contextsCard && heading `## Domain and effects` && no fence => checkPlan error, also docs plan
    Both `plan/SKILL.md` and `references/stages.md` name this work of S3 to S6.
    block rules = 0018.D1, 0018.D2, 0018.D4; rung = 0018.D5
  why no stage owned domain record, and template left it out
  over domain record as one paragraph under stage list
  by control:plan-record-stages, src/astack/domain/rules.ts#lawFindings
0037.D2 Plan prose holds only rules that no command enforces.
    rule in check-plan || planHook => 1 pointer, command prints fix
    tiers live in plan/SKILL.md; session boundary lives in references/upkeep.md
    words plan < 8000 && words plan/SKILL.md <= 2000   -- plan = SKILL.md <> references/
    The running cap in `scripts/lib/budget.json` is lower, and 0013.D2 governs it.
  why rule copies drift away from check-plan and inflate skill
  over short copies of checker rules in template.md
  by scripts/lib/budget.json, control:wb-skill-over
0037.D3 {`astack plan export`, `astack plan drift`, label `kind:programme`} = removed
    {src/astack/plan/export.ts, src/astack/plan/drift.ts} = removed
    call removed command => exit 2, usage names neither
    {`plan export`, `plan drift`, `kind:programme`} `notElem` tracked *.md
    exempt = {docs/plans/, docs/adr/, upstream/, dist/, CHANGELOG.md}
    No command syncs plan file and tracker copy.
    plan
    | home == `repo` = plan file   -- default
    | home `elem` {`linear`, `github`} = tracker copy, owner edits by hand
    No command reads the tracker copy as the plan.
    resume && home /= `repo` => agent reads tracker copy as plan, by tracker tools
    Tracker status never flows into the plan file.
    PlanSettings lacks team; profile accepts `plan.team`   -- drop after product profiles migrate
    `tracker.team` is another key, and it stays.
  why 1068 lines ran 6 and 2 times in 30 days
  over keep both as opt-in commands
  by control:plan-cut-commands, control:plan-cut-text, src/astack/plan/edge.ts#PlanSettings
0037.D4 `astack plan keys <plan>` :: Map Unit TrackerKey -> PlanFiles   -- index <> briefs
    stdin = JSON object `{"<unit>": "<key>"}`; otherwise exit 2, no write
    key not string || empty => dropped, not named   -- "#12", never 12
    unit = <slug> | <slug>/{M1, B01, S1, B01/S1, Q1}
    writeTo
    | unit == <slug> = frontmatter `tracker`, only if empty || `none`
    | block || question = `Ticket.` in own row
    | otherwise = `Ticket.` line under own heading
    old `Ticket.` key => replaced
    unit `notElem` plan || `tracker` already set => skipped, named, exit 0
    Then make one commit yourself.
    programme && user asks => file {map issue, `Binds.` decision issues} via `astack:write-ticket` Map template
    standard tier => files no issue
    `astack board --tracker <file|->` = tracker JSON; no flag => plan <> git
    `astack session resume --tracker` = JSON `gh pr view --json number,body,comments`, only if no session record
    The CLI never calls a tracker and holds no credential.
  why filed decision issues still need `Ticket.` write-back
  over delete plan keys too
  by control:plan-key, src/astack/plan/keys.ts#writeKeys, src/astack/plan/tracker.ts#parseSnapshot
0037.D5 `astack session handoff` comment = 4 lines [branch <> PR, finished steps, next step, resume command]
    line starts = ["Hand-off for", "Done.", "Next.", "Resume."]
    finished steps = recorded checkpoints, not commits
    all steps finished => `Next.` = whole-work proof, then PR ready
    stdout = comment <> `--- resume prompt ---` <> prompt
    `writes` in `--json` = same 4 lines, 1 per linked ticket <> 1 PR comment (recorded PR || checkpoints /= [])
    The command posts nothing, and `writes` gives no permission.
    Post the comment only on the PR or ticket that the user or repo names.
    no session record => exit 2   -- `astack session start` first
    programme index => exit 2   -- give block brief
    The comment gives no count of open questions.
    status ask => lists all waiting items, 0024.D2
  why count hid waiting items
  over print up to 3 open questions, repeats status list in tracker comment
  by control:handoff-names-no-count, src/astack/plan/session.ts#handoff
```

## Delivery

```adr
0009.D3 tstackSkill step = path (astack playbook | reference)
    full-send = references/create-pr.md >=> playbooks/babysit.md >=> playbooks/shipping.md if merge in scope
    A tstack skill adds only rules that astack lacks.
    conflict (tstackRule, astackRule) => astackRule wins
    astack ships one watcher, `astack watch-pr`, not `pr-wait`.
    A useful `pr-wait` feature goes into `astack watch-pr`.
    session watches PR => 1 watcher, `astack watch-pr` | host watcher
    Only the session that owns the PR starts the watcher, never a delegate or a reviewer seat.
  why one watcher and one merge path = one actor on shared rate limit
  over ship `pr-wait`, Python runtime plus second watcher no astack test covers
  by marketplace/plugins/astack/skills/mode/playbooks/babysit.md, marketplace/plugins/astack/skills/full-send/SKILL.md
0016.D7 `check ci-pins` chooses the manifest as `check proof --base` does, at the committed HEAD.
    An uncommitted edit neither repairs nor replaces committed evidence.
    proofMetadata = {chosen manifest, cited records, deleted manifests}
    cited record = field `ratification.proofRecord`, `formal/**/*.md`, passes 0016.D6
    {chosen manifest, cited record, matrix} = committed UTF-8 file, mode 100644
    {chosen manifest, cited record} `notElem` matrix {specs, tests} <> manifest paths outside {scope, proofRecord}
    CI file changes && other changes `elem` proofMetadata && same tools => `ci_proof`, exit 3
    With no change beside CI files, it reads no manifest.
    same tools && (second changed manifest || edited mergeBase manifest || no own manifest || bad manifest || bad record || uncited `formal/**/*.md` change)
      => `ci_mixed`, exit 3, all gates block   -- 0035.D4
    bad manifest = parse stop || manifestBase not `ancestorOrEqual` mergeBase
    tools change => stop, exit 1
    It runs no stale check of 0016.D4, and `ci_proof` admits no proof.
  why manifest left its one fixed path, so classifier must find it as gate does
  by control:ci-proof-per-change, control:ci-proof-two-manifests, control:ci-proof-committed-inputs
0021.D3 reviewProfileProblems = {parse, schema, castMarker, proofGate}
    input = `.claude/pr-review-hardening.profile.md` at repo root, first fenced yaml || yml || json block
    Each problem gives its repair.
    callers = {`astack check hardening-profile`, doctor, apply, `check:companion`}
    boundary_cast_marker matches commentKeep   -- 0027.D5
    gate `change-proof` declared => 1 gate, direct proof command, never optional, `when_changed` empty
    direct = one foreground `astack check proof [manifest] [--base <ref>]`
    {other flag, env prefix, variable, pipe, redirect, second command} => problem
    launcher = astack | bun, node <> CLI file | bunx, npx <> pinned GitHub release tag, commit
    gate `change-proof` undeclared => ok
    exit | no problem = 0, `ok:` line
    | problem = 1
    | {profile, fenced block} missing || argument given = 2
    doctor | profile missing = NOTE
    | fenced block missing || problem = FAIL
    profile present => hardening start runs `astack check hardening-profile`; exit /= 0 => stop
    profile absent => local procedure
    `yaml`: repeatedKey => lastValue wins; mergeKey fills map
  why drifted profile stopped hardening run at load, and nothing named problem before
  over second rule list in CLI, two lists drift apart
  by control:hp-proof-gate, control:hp-missing, control:hp-merge-key
0051.D1 flakeList :: [Run] -> [Flake]   -- `astack check flakes`, last 300 runs
    flake = check failed && passed, same code
    sameCode | green rerun, same run | push run defaultBranch, pull_request run, equal tree
    row => sameJob passed failedStep, sameCode; allowedFailure => no row
    timeLimit = failure; cancel = no failure
    row = testFile:line <|> workflow / job > failedStep
    again <=> runs flake >= 2
    summaryJob => no row; start summaryJob >= end earlierRedJobs
    exit | list read = 0, rows too | gh read fails = 1 | wrong argument = 2
    The command never reruns, hides or blocks a check.
    0 uses by 2027-01-30 => delete command, under 0013.
  why 167 of 4207 PR runs failed, then passed on same commit, and no agent saw repeats
  over quarantine, hides real races of product | merge queue, catches 3 of 78 red streaks of main | standing agent, no failure names missing role
  by control:fl-rerun, control:fl-push, control:fl-cause, control:fl-order, control:fl-unread, control:fl-command
0051.D2 babysit flake | first = 1 fresh build
    | again, same cause in both logs = fix PR || issue, then build
    no permission {fix, issue} => ask owner
  why second rerun of known flake hides it from its owner
  by marketplace/plugins/astack/skills/mode/playbooks/babysit.md
0024.D4 watchPr :: WatchArgs -> TerminalVerdict   -- 1 pr per run
    no `--pr` => current branch PR
    flag `elem` {--stack, --queued-stack, --stack-prs, --sweep-interval} => exit 64, "Unknown option", readerCalls == 0
    {help, usage, summary} name no stack mode
    exit | usageError = 64 | failedQuery = 7 | `--status-only` = 0
    | conflicts = 2 | reviewThreads = 3 | failingChecks = 4 | mergeGate = 6
    | pending past `--timeout` = 5 | READY = 0   -- default none
    `--status-only` exit 0 /= READY
    failedQuery = permanent error || 5 retryable in row
    mergeGate = {closed unmerged, draft, changes requested}; `--allow-draft` drops draft
    READY passes missing approval, stale base => read host before merge
    jsonLines = byte stable: schemaVersion 1, mode "single", READY scope "single"
    In a stack, babysit takes the lowest unmerged PR first.
    dependency changed => check pr again, old READY expires
    merged pr => READY too; READY /= merged
    merged <=> host read confirms {state, commit, base}
  why stack runners ran 0 times in all history; callers parse JSON lines
  over keep stack runners | drop `mode` field: needs new schemaVersion
  by control:wp-one-pr, control:wp-single-json, control:wp-text-commands
0027.D4 Hardening `references/profile.md` holds the default of each optional key.
    No fallback key table exists.
    requiredKeys profile = {version, gates, test}; version == 1; gates == [] => ok
    requiredKeys {test, gate} = {name, command}
    unknownKey, all levels => problem
    A profile that declares only the required keys passes, also without a `change-proof` gate.
    after_clean_stop == merge => needs {merge.command, condition naming CI <> head}
    1 rule list, reviewProfileProblems: readers {apply, doctor, `astack check hardening-profile`}
    0021.D3 holds the exit codes and the `change-proof` rules.
    yaml | json syntax error = problem, not missing block
  why key tables served only fallback copy, and apply refused profile that broke them
  by control:rs-rules, src/astack/pr-review-profile.ts#reviewProfileProblems, src/astack/cli/commands/check/hardening-profile.ts
0027.D5 keepList repo = commentKeep in .astack/profile.json   -- 1 list
    Apply writes `commentKeep` from `keepPatterns` in the project config.
    keepPatterns == [] => no `commentKeep` key, all markers fail
    readers = {comments hook, comments check, engine comment gate, marker rule}
    At a commit, the comments hook also reads `commentKeep` of the session project.
    markerRule: boundary_cast_marker matches no keep pattern => problem
    matched text = `<marker> reason`
    marker `elem` {null, absent} => no problem
    markerRule keepList | apply = keepPatterns in projectConfig
    | {command, doctor} = commentKeep at repo root
    `comments.keep_patterns` = unread key, legal in hardening-profile check
    A pattern that only `comments.keep_patterns` holds keeps no comment.
    invalid regex in `comments.keep_patterns` => problem
    companion profile holds key `comments`, also empty => apply problem, gives repair
    repair = delete `comments` >=> keep patterns in keepPatterns, projects/<name>.json
    The profile shape keeps `comments` until each product repo applies.
  why second list had to equal first, and marker rule read only second
  over drop `comments` key now: stops applied product profiles at preflight
  by control:rs-one-list, control:rs-keep-command, control:rs-keep-apply, control:rs-keep-doctor, control:rs-window, control:rs-window-command
0035.D1 reviewRecord = {baseSha, firstReviewedHead, heads}; head = {sha, decision, launches}
    path = `<gitCommonDir>/pr-review-hardening/<branch>.review.json`, `/` in branch => `-`
    Only `astack review record` writes it, and `astack review base` reads it.
    decision `elem` {stop_clean, stop_converged, stop_recurring, stop_principled_incompletion}
    launches = sum reviewerLaunches, all iterations in run
    before first reviewer launch => record, no flags; after stop => record, both flags, `--head` = REVIEWED_HEAD
    A run that stops before the review step records nothing.
    absent => init {baseSha = mergeBase base head, firstReviewedHead = head, heads = []}
    flags {`--decision`, `--launches`} | both = append head last
    | one = usageError, exit 2
    | neither = no append
    detached HEAD || no mergeBase || failed save => exit 1; no git repo || unknown ref => exit 2
    `review base` prints {baseSha, firstReviewedHead, launches} before its last line, and no record gives only `full:`.
    No command changes `baseSha` or `firstReviewedHead`.
  why agent wrote file by hand, and no file counted reviewer launches
  by control:review-record-append, control:review-cli-keep, src/astack/review-record.ts#ReviewRecord
0035.D2 reviewRange | record holds stop_clean head h && h ancestor HEAD = Delta (last such h)
    | otherwise = Full
    last = record order; other decisions never count
    no record || rebase drops h => Full
    Delta <=> exit 0 && last line `delta: <sha>`; reviewers get `git diff <sha> <HEAD>`
    Full => exit 3, last line `full: <reason>`, reviewers get whole diff
    exit 1 (unreadable record 0035.D3 | detached HEAD) => whole diff too, report names error; exit 2 => stop_principled_incompletion
    Delta still runs {ledger, commentGate, all gates}; commentGate && `when_changed` read `<BASE_SHA>...<HEAD>`
    empty delta => 0 reviewers, stop_clean still possible (0035.D7)
    After a merge of the base, the delta also holds the base changes.
    The ancestry read uses `--no-replace-objects`.
  why small fix after clean stop cost second full review
  over full review per fix commit | gates only, no reviewer sees fix | sol-loop APPROVE head as base, sol-loop can skip paths
  by control:review-delta-base, control:review-cli-delta, control:review-cli-full
0035.D3 unreadable record => exit 1 && fullRun && report names error
    unreadable = not JSON | wrong shape | short SHA | read error; missing file = 0035.D2 Full, exit 3
    absent `heads` => valid record, heads == []
    No command overwrites an unreadable record.
    repair = by hand; growth check = unavailable, not zero
    save = write temp file >=> rename; failed save => old record kept
  why stop on one bad file would block each later run
  over stop run on unreadable record
  by control:review-cli-unreadable, control:review-store-atomic
0035.D4 ciMode | stops == [] && not (moved base changes CI) = ok   -- stops: findings by ci-pins
    | stop beyond changed CI file || moved base changes CI || ciTools /= same = stop   -- unread version /= same
    | changes other file || proof record fails = ci_mixed
    | otherwise = ci_proof
    CI file = path under {`.github/workflows/`, `.github/actions/`, used local action folder}, scripts included
    other file = not CI file && not valid proofMetadata (0016.D7)
    ciTools = per job {setup pins, runner, container image, service image, reusable workflow ref}
    exit: ok = 0, ci_proof = 3, ci_mixed = 3, stop = 1, usage | git error = 2
    last line starts `ok:` | `ci_proof:` | `ci_mixed:` | `stop:`
    run goes on <=> exit && last line agree, mode /= stop; otherwise stop_principled_incompletion
    The check reads no tool that a `run` step or a script installs.
    Reviewers treat a change to such an install as a blocking finding.
  why PR changing CI file plus other file stopped, so no review ran at all
  over split PR, needs owner | allow only plan and docs paths beside CI
  by control:ci-mixed-mode, control:ci-mixed-stops, src/astack/ci-pins.ts#ciMode
0035.D5 mode == ci_mixed => all gates block && advisoryGates == {}
    In `ci_proof` and `ci_mixed`, a clean stop and a merge each need `ciReadBack: pass`.
    ciReadBack == pass <=> PR_HEAD unchanged && requiredChecks /= [] && all requiredChecks pass on event `pull_request`
    commit status | event `pull_request_target` => fail; pending check => wait, read again
    The read-back runs after the push of each otherwise clean iteration, and again before a merge.
    The value of `merge.after_clean_stop` does not change this.
    mode `elem` {ci_proof, ci_mixed} && (no PR || ciReadBack fails) => stop_principled_incompletion, no merge
    mode `elem` {ci_proof, ci_mixed} && PR removes CI step running gateCommand => stop_principled_incompletion
    A fix never edits CI, so a finding that needs a CI edit is `out-of-scope` and ends the run unclean.
    ci_proof: red gate advisory <=> run proves CI change causes red && gate /= `change-proof`
  why red gate can come from product file, and only CI on PR head proves CI change
  over advisory red gates, as in ci_proof
  by control:ci-mixed-gates, model:CiProofRecords.MixedKeepsGates
0035.D6 model CiProofRecords, ClassifyMixed: sameTools && not movedBase && (otherFiles || failedRecord) => ci_mixed
    MixedKeepsGates: delivery && ci_mixed => green gates && ciReadBack == pass
    CurrentProofRequired: delivery => valid proof, all modes
    model text globs contain hardening {SKILL.md, references/gate.md}
    edit in either file => rung R4 (0015.D4)
  why ci_mixed lets PR run and deliver, where ci-pins stopped it before
  by model:CiProofRecords.MixedKeepsGates, formal/CiProofRecords.tla#ClassifyMixed, formal/models.json
0035.D7 rung | last change-proof gate output holds `rung: R<n>` = R<n>
    | Markdown-only diff = R0
    | otherwise = R1
    reviewers | select == all = all listed agents, rung ignored
    | rung >= R1 = applicable set
    | comment-analyzer listed = only comment-analyzer
    | otherwise = only first listed agent
    applicable = listed agents && (code-reviewer always | pr-test-analyzer: tests | silent-failure-hunter: error handling | type-design-analyzer: types | comment-analyzer: comments, docs)
    extra reviewer `when: rung R<n>` => runs at rung >= n, beside set
    reviewer cannot start => stop_principled_incompletion, no substitute
    stop_clean => launches > 0 || reviewRange == {}
    launches = reviewers started in iteration, extra reviewers included
  why Markdown-only diff always started code-reviewer
  over fixed reviewer list per rung | no reviewer at R0
  by control:review-rung, control:rung-floor, marketplace/plugins/astack/skills/pr-review-hardening/references/review.md
0035.D8 The profile key `converge` is `false` by default.
    value /= boolean => `astack check hardening-profile` fails
    converge && prior iteration committed fix => reviewRange = `<prior REVIEWED_HEAD>..<HEAD>` && brief lists ids {open, fixed, deferred}
    recurs = same claim_hash as fixed entry | same file && materially similar claim
    reviewer finding recurs after 1 fix | converge && severity `elem` {High, Important} = deferred, run continues
    | otherwise = stop_recurring
  why recurring finding always ended run, also if later run can fix it
  over converge on by default, owner did not opt in
  by control:profile-converge, control:defer-hold
0035.D9 stop_converged = iteration n clean except open deferred entries && n >= iterations.min
    No merge follows `stop_converged`, and `proof.on_unclean` applies to it.
    `stop_clean` needs 0 open deferred entries.
    Each later run keeps a deferred entry, whatever `ledger.carry_over` says.
    reviewers get entry; all iterations reproduce again
    failure gone at REVIEWED_HEAD => entry fixed
    gate || comment finding => no severity => never deferred
    deferred finding | plan covers branch = `astack plan draft <slug> <title> <why>`
    | otherwise = named in final report && PR comment
  why merge after stop_converged passes reproduced defect
  over merge after stop_converged
  by control:defer-hold
```

## Install

```adr
0004.D2 packs = {typescript, postgres}, astack-written text
    globs typescript = {ts, tsx, mts, cts}; globs postgres = {sql}
    The postgres rule and checklist apply only in a repo that uses PostgreSQL.
    pack = `rules/<pack>.md` <> agent `<pack>-reviewer` <> code-review `references/<pack>.md`
    reviewer pack = optional, `model: inherit`, tools == {Read, Grep, Glob}
    Only the owner or the repo profile adds a pack reviewer to a review.
    brief reviewer = {base, head, scope, diff file}; parent runs commands
    cursor reviewer => `readonly: true`
    portable client => same criteria, code-review `references/<pack>.md`
    readers ASTACK_RULES = {install, apply, doctor, dist}, one list
    ASTACK_RULES = {astack, coding, comments, typescript, postgres}
    apply copies ASTACK_RULES \\ {astack}; fragment holds ASTACK_RULES \\ {comments}
    ASTACK_RULES file missing => dist build fails
    bytes `AGENTS.fragment.md` <= 10240; detailed checklist `notElem` fragment
  why language census supports these two scopes
  by tests/dist/review-packs.test.ts, src/astack/rules.ts#ASTACK_RULES, scripts/dist/checks.ts#checkFragments
0004.D5 `bun run check:drift` compares expected and actual build files, and writes nothing.
    bundle = compileBundle freshSource, in memory
    Only `compileBundle` sets node target and whitespace minify.
    bundle -> both inputs {dist bundle, plugin `bin/astack.js`} >=> render expected
    equal {paths, bytes, executableBit}; {missing, extra, stale, symlink} => fail
    compared = dist/ <> plugin bundle <> all `bun run build` outputs
    exit | differences == 0 = 0 | argument given = 2 | otherwise = 1, path on stderr
    repair = `bun run build` >=> `bun run bundle` >=> `bun run dist`
    `bun run check` does not run it.
    CI runs it before `bun run check`, because that command rebuilds the files.
    CI after `bun run check`: changed || untracked file => fail
    A pass does not prove a live client install.
    separate evidence = {authenticatedLoadTest, hostedCi, ownerInstallCheck}
  why dist copies can match stale source bundle
  by control:sg-stale-cli, tests/drift.test.ts, scripts/lib/bundle.ts#compileBundle
0021.D1 astack on in Codex => doctor asks `codex app-server` hooks/list
    astack on = `config.toml` in CODEX_HOME enables plugin `astack@<marketplace>`
    astack off => NOTE, no request; no `config.toml` => no Codex line
    hooks = {session_start, user_prompt_submit, pre_tool_use, stop}
    hook | enabled && trusted = ok
    | enabled && managed = ok <> NOTE
    | disabled || missing || untrusted || modified = FAIL, names hook
    ok line => all 4 hooks ok
    `hooks/list` entry error = WARN; entry warning = NOTE
    enforcementRung Codex | reply && no Codex FAIL = 1 | otherwise = 5
    doctor exit 1 <=> some FAIL; WARN alone => exit 0
    The owner trusts or turns on hooks in `/hooks` of Codex.
    A missing hook needs the plugin again, not `/hooks`.
    A new release changes the content hash, so the owner must trust the hooks again.
    reader = src/astack/codex-hooks.ts only, dist check too
    reader: initialize reply >>= hooks/list; caller deadline => stop
  why Codex marked 4 hooks `modified` and skipped them after release, while doctor printed ok
  over pin content hash, only Codex computes it | FAIL each status but `trusted`, passes disabled hook
  by control:dt-trust-ok, control:dt-trust-modified, model:DoctorTrust.OkMeansCodexTrusts
0021.D2 no hooks/list reply => WARN cause, no ok line, enforcementRung Codex = 5
    cause = no codex on PATH | timeout 10 s | exit before reply | JSON-RPC error | unreadable reply | start error
    unreadable reply = `trustStatus` || `enabled` absent, unknown status
    no reply && (trusted_hash missing || trusted_hash /= pin) => FAIL
    no reply && all pins match => WARN only, no trust proof
    plain doctor run writes only Codex state in CODEX_HOME
    `--save-runtime` writes runtime file; `--skip-profile <dir>` writes skip file
    skipped folder => 1 NOTE, no FAIL
    `--skip-profile`: unknown config folder || failed write => exit 1
    CODEX_HOME doctor = env CODEX_HOME <|> ~/.codex, not temporary
  why Codex also compares content hash, so pin match proves no trust
  over hooks/list in temporary CODEX_HOME, cannot see owner trust
  by control:dt-fallback-pinned, control:dt-read-hang, model:DoctorTrust.OkNeedsReply
0051.D3 base | rulesetRule `elem` {pull_request, update} = protected
    | rulesetRule required_status_checks, namedChecks /= [] = protected
    | classic protection && requiredChecks enforcement present, /= off = protected
    | rulesetRule required_status_checks, namedChecks == [] = NOTE, own text, no ok line
    | classic protection = NOTE   -- only admin sees required review
    | otherwise = NOTE names base
    protected => ok line
    A base never gives a FAIL.
    bases = first 3 distinct [defaultBranch, merge.standingBases]; base past cap => NOTE names base
    first gh failure => 1 NOTE, reads end, read bases keep lines; gh calls <= 7, 4 s per call
    no git repo || `origin` not GitHub => no read
  why ruleset with 0 named checks blocks nothing, and doctor called 1 such base protected
  over protection endpoint, needs admin rights | push guard for profile edit, branch protection controls it
  by control:dt-base-open, control:dt-base-no-check, control:dt-base-cap, control:dt-base-gh-fail
0022.D3 Doctor sums `events.jsonl` of all session folders for the last 7 days.
    first note = event total <> log count <> broken line count
    then 1 note per (rule, surface, outcome) <> count, largest count first
    area = `ste-events`, level = note, never fail
    `--json` = same notes, no new field
    broken line || older event => skipped
    unknown outcome || missing {rule, surface} || bad time = broken line
    no log => 1 note, same area
    new command || report script = none
  why doctor already reports local state
  over new CLI command for counts
  by control:tel-sum
0027.D1 stub | Skill tool lists `astack:pr-review-hardening` = invoke engine <> `$ARGUMENTS`, stop
    | otherwise = give owner installLine, run 0 loop steps
    Only the engine holds the loop.
    stubs = {.claude/skills/pr-review-hardening/SKILL.md} <> <dir>/pr-review-hardening/SKILL.md per skillMirrors dir
    All stubs hold the same text, and none links to `FALLBACK.md`.
    installLine once, then new session
    The owner runs installLine in Claude Code, and the agent only gives it.
    stub next sentence: Codex, Cursor, Grok Bot => README marketplace repo
  why repo copy ran 0 loops in 30 days and caused 18 finding rows
  over one-page minimum loop in stub: second copy drifts | keep 5625-word copy
  by control:rs-install, model:ReviewStub.NoStepWithoutEngine, model:ReviewStub.InstallOnlyWhenAbsent, templates/pr-review-hardening.stub.SKILL.md
0027.D2 installLine = `claude plugin marketplace add <MARKETPLACE_REPO>`, then `claude plugin install <id>` per id in PLUGIN_IDS
    `&&` joins all commands.
    same constants as `astack init`, in src/astack/marketplace.ts
    id = <plugin>@<marketplace>, all plugins in marketplace.json
    Apply replaces `{{install-line}}` in the template with installLine.
    template missing || template lacks `{{install-line}}` => apply problem, 0 stubs rendered
    An apply problem gives exit 1 and no apply commit.
    The line fails for a teammate until the owner publishes the marketplace.
  why reader cannot install id before marketplace add
  over plugin ids alone | `--marketplace-repo` value: update that omits flag drops it
  by control:rs-install, scripts/lib/render.ts#installLine
0027.D3 `.astack/pr-review-hardening/FALLBACK.md` `elem` RETIRED_PATHS && `notElem` MANAGED_PATHS
    RETIRED_PATHS also = {.claude/commands/pr-review-hardening.md, .claude/GOAL-pr-review-hardening.txt}
    Apply deletes a tracked copy once.
    oldManaged = previous `managed` list minus written paths
    removals | reviewStub == True = RETIRED_PATHS <> oldManaged
    | reviewStub == False = oldManaged only, reason "astack apply no longer writes it."
    1 removal per path; retired reason beats old managed reason
    path missing => no removal; path == folder | symlink | below symlink => refuse
    oldManaged path outside RETIRED_PATHS, no managed shape => refuse   -- `src/x.ts`
    strayCopies skips RETIRED_PATHS; reviewStub == False => strayCopies == {}
    A product repo keeps its old stub and its old copy until its next apply.
  why old copy would stay in each product repo
  over plain removal: planRemovals refuses old entry, strayCopies reports file
  by control:rs-retire, model:ReviewStub.NoFallbackAfterUpdate, src/astack/managed.ts#RETIRED_PATHS, scripts/lib/removals.ts#planRemovals
0031.D8 decisionCitation unkept by comment hook => apply prints `NOTE`, exit unchanged
    decisionCitation = comment citing ADR (`ADR-6` | `ADR 6` | `ADR6`) | comment line starting `Source:`; `0031.D8` alone => no citation
    unkept = hook verdict `elem` {deny, advisory} under `keepPatterns`
    A citation alone keeps no comment.
    repair = new `keepPatterns` spelling in projects/<name>.json | changed comment
    Apply still fails on a line citation of a managed file, such as `file.md:12`.
  why citation alone keeps no comment, and stop also fired on advice
  over keep apply stop, repo then keeps all citation comments
  by control:apply-citation-note
```

## Gone

```adr
gone 0005.D5 -> 0047.D2, 0047.D4, 0047.D5
gone 0007.D1 -> 0008.D2
gone 0007.D2 -> 0008.D3
gone 0007.D3 -> 0008.D3
gone 0009.D4 -> 0043.D1
gone 0011.D1 -> 0034.D6, 0043.D1
gone 0011.D2 -> 0043.D1
gone 0011.D3 -> 0010.D4, 0043.D1
gone 0011.D4 -> 0043.D1
gone 0011.D5 -> 0043.D1, 0047.D6
gone 0011.D6 -> 0043.D1, 0047.D7
gone 0011.D7 -> 0043.D1
gone 0013.D4 -> none
gone 0021.D4 -> 0051.D3
gone 0038.D7 -> 0043.D3
gone 0039.D1 -> 0043.D1
gone 0039.D2 -> 0043.D1
gone 0039.D3 -> 0043.D1
gone 0039.D4 -> 0043.D1
gone 0039.D5 -> 0043.D1
gone 0039.D6 -> 0043.D1
gone 0042.D3 -> 0043.D1
```
