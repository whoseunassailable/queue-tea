# Graph Report - tch-05-persist-scoped  (2026-12-16)

## Corpus Check
- 907 files · ~1,075,539 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 20 file(s) not represented in the graph (top: .css 12, (none) 4, .pen 4)

## Summary
- 6456 nodes · 22175 edges · 184 communities (178 shown, 6 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 1005 edges (avg confidence: 0.92)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `203ffe49`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- meeting_notes.ts
- detail_api.ts
- scope.ts
- brew_quest.tsx
- designs_api.spec.ts
- quest_detail.tsx
- plan_calendar.tsx
- taste_sheet.tsx
- checkpoints.ts
- register.tsx
- teacide_page.tsx
- teach_store.spec.ts
- Spinner
- Meetings
- Queue-tea: design
- tasks_api.ts
- app.tsx
- record_source.ts
- main.ts
- version.test.mjs
- concile_report.ts
- workspace_store.ts
- AT
- designs.ts
- vitest
- victories.tsx
- Part 3: setting out and coming back
- notes_api.ts
- emptyRecord
- calendar_items.ts
- hoard_page.tsx
- services/time.ts
- branch_api.ts
- realms_api.spec.ts
- palette.ts
- EngineApi
- file
- Task 3: Entities and pure rules
- calendar_api.ts
- design_files.ts
- teacide.ts
- constants/constants.ts
- constants/constants.ts
- devDependencies
- claude_code.ts
- commit_guard.ts
- helper_reports.ts
- compilerOptions
- Notes: the knowledge graph view
- plan.ts
- Notes
- accounts.ts
- branch_workflow.e2e.ts
- reply
- teach/fixtures.ts
- space_api.spec.ts
- Shared Types (Task 1 writes them; every task uses them)
- brew_robot.tsx
- helpers_api.spec.ts
- band_host.tsx
- parse.ts
- plan_changes.ts
- Queue-tea: panel redesign
- ref_types
- bookmark_page.ts
- audit_reply.ts
- filing_controller.ts
- Scene
- commit-chai-n.md
- dependency_setup.ts
- plan_board.e2e.ts
- brew_note.ts
- renderer/features/notes/domain/note_canvas.ts
- observation.ts
- package.json
- chai-pter.md
- ics_import.ts
- engine_api.ts
- plan_rules.spec.ts
- design_editor.tsx
- tea-dd.md
- activity.ts
- scripts
- Branch workflow in Queue-tea
- tsconfig.json
- install_app.sh
- notes_backup.spec.ts
- projects_api.spec.ts
- calendar_days.ts
- en.ts
- Tea-cide: the design and decision helper
- settings_api.ts
- Designs tab
- tasks_controller.ts
- Time and mana tracking: proposed design (Q01)
- Branch workflow completion — 5 November 2026
- edits.e2e.ts
- release_guard.d.mts
- ics.spec.ts
- plan_board.ts
- teacide_api.ts
- Task Log
- BrewQuest: from a note to quests
- Gaps
- workspace-app.md
- ref_claude_code
- audit_shape.ts
- Roadmap: the outside review, checked against the code
- notes_backup.e2e.ts
- brewquest_api.ts
- brew_reply.ts
- Part A: the mod
- .line-check-NZS8Gw/tsconfig.json
- Queue-tea in Codex
- mana_api.ts
- view_store.ts
- calendar_time.ts
- brew_lessons.ts
- main
- designs.e2e.ts
- Dialog
- Queue-tea, the workspace app
- library_page.tsx
- Host
- Calendar
- plan_filters.tsx
- 4. Screens
- Helper policies
- Design
- A task's life
- Tea-concile
- design_forms.ts
- records.ts
- audit_brief.ts
- ref_node_child_process
- Queue-tea
- first_window.e2e.ts
- opening_api.ts
- The Academy: entry, states and action rules
- agents/tea-concile.md
- The recipe panel
- UI refinement
- Tea-cide — Human-Centric Design & Decision Intelligence Helper
- app_menu.ts
- Queue-tea architecture
- Architecture
- designs.spec.tsx
- mocha-mockup.md
- comments_panel.tsx
- ref_node_path
- The quests
- list_detail.tsx
- 6. Data
- shell.e2e.ts
- electron
- finding_detail.tsx
- agents/brewquest.md
- teach_store.ts
- teach_error.ts
- notes.spec.tsx
- emptyRecord
- Guild helpers on tasks
- list_detail.e2e.ts
- judgements.spec.ts
- GitState
- Scoped storage (TCH-05)
- What Rohan sees
- ui.test.tsx
- main.tsx
- app.tsx
- tokens.spec.ts
- 8. Audit Modes
- 16. Example Evaluation Scenarios
- 7. Human Perspective Simulation
- Merge-check dependency setup
- Tea-cide workspace: design record
- 5. Defect Detection Categories
- notes.md
- 19. Implementation Strategy
- Tea-Concile
- overrides

## God Nodes (most connected - your core abstractions)
1. `t` - 182 edges
2. `vitest` - 180 edges
3. `Refusal` - 148 edges
4. `preact` - 112 edges
5. `emptyRecord()` - 111 edges
6. `EngineApi` - 94 edges
7. `reply()` - 92 edges
8. `Reply` - 87 edges
9. `fakeEngine()` - 84 edges
10. `ask()` - 82 edges

## Surprising Connections (you probably didn't know these)
- `What the panel can draw (this build's mod API)` --references--> `width()`  [INFERRED]
  docs/panel-redesign.md → app/e2e/card_grids.e2e.ts
- `Parallel quests and branches` --references--> `main()`  [INFERRED]
  docs/spec.md → app/main/codex.ts
- `G5. Parallel sessions add up` --references--> `main()`  [INFERRED]
  docs/time-tracking-audit.md → app/main/codex.ts
- `1. Find the merge` --references--> `main()`  [INFERRED]
  skills/tea-concile/SKILL.md → app/main/codex.ts
- `What blocked Git before (Q02.1)` --references--> `isForbiddenGit()`  [INFERRED]
  docs/git-modes.md → app/main/core/node_host.ts

## Import Cycles
- None detected.

## Communities (184 total, 6 thin omitted)

### Community 0 - "meeting_notes.ts"
Cohesion: 0.07
Nodes (58): changeOf(), meetingOf(), MEETING, jsonOr(), meetingLines(), NoteFile, noteText(), OWNED (+50 more)

### Community 1 - "detail_api.ts"
Cohesion: 0.38
Nodes (10): readCodexSession(), Observation, observeTask(), activeOf(), branchToBe(), gitOf(), linesSince(), quietly() (+2 more)

### Community 2 - "scope.ts"
Cohesion: 0.10
Nodes (61): projectsFolder(), Logger, GAME_WORDS, MESSAGES, reply(), readPush(), readChronicle(), readGame() (+53 more)

### Community 3 - "brew_quest.tsx"
Cohesion: 0.09
Nodes (47): countOf(), criteriaError(), criteriaOf(), errorsOf(), Filed, filedIn(), filedKeysOf(), hasErrors() (+39 more)

### Community 4 - "designs_api.spec.ts"
Cohesion: 0.11
Nodes (16): COMMENTS, data(), git(), gitEnv, json(), NOW, onDisk(), PAIR (+8 more)

### Community 5 - "quest_detail.tsx"
Cohesion: 0.06
Nodes (66): SheetView(), Field(), FieldProps, Group(), Pick(), Tick(), Change, changeEntry() (+58 more)

### Community 6 - "plan_calendar.tsx"
Cohesion: 0.10
Nodes (32): ShowInFinder(), useWindowWidth(), dayError(), EVENT_FIELDS, EventErrors, EventField, EventForm, eventInputOf() (+24 more)

### Community 7 - "taste_sheet.tsx"
Cohesion: 0.08
Nodes (35): Portal(), HelperBot(), PIXELS, PROPS, listeners, NotesAsk, childNote(), CHOICE_KEYS (+27 more)

### Community 8 - "checkpoints.ts"
Cohesion: 0.12
Nodes (29): The review points, 4.1 Home, CODEX_RULES(), FIRST_MESSAGE_LABELS, cardNote, HandoffSection, handoffSections(), isHeading() (+21 more)

### Community 9 - "register.tsx"
Cohesion: 0.06
Nodes (86): 5. Features, shared resources and the core, Shared resources, The core and the app, Review Focus, Task 0: A clean start (Rohan runs these), Task 12: `app/`, and the end of the flat files, Task 13: Docs, then the real thing, Task 1: Pin what the tests don't cover yet (+78 more)

### Community 10 - "teacide_page.tsx"
Cohesion: 0.12
Nodes (31): bytesOf(), pastedName(), SHOT_ACCEPT, shotError(), areaError(), decisionOfKey(), evidenceError(), orderedOf() (+23 more)

### Community 11 - "teach_store.spec.ts"
Cohesion: 0.07
Nodes (29): APP, audit(), auditNames(), Call, CHILD, Damage, deps(), EV0 (+21 more)

### Community 12 - "Spinner"
Cohesion: 0.07
Nodes (52): DEFAULT_LOG_PATH, accountsIn(), hasAccounts(), isGone(), isKnown(), needsAnswer(), NO_ACCOUNT, pickedOf() (+44 more)

### Community 13 - "Meetings"
Cohesion: 0.20
Nodes (10): Acceptance checks, Architecture, Decisions, Fields and their checks, Meetings, Not in this quest, Screens, Testing (+2 more)

### Community 14 - "Queue-tea: design"
Cohesion: 0.08
Nodes (24): Effort, Errands, Helpers, Not included, Priority and difficulty, Queue-tea: design, Settings, Test profiles (+16 more)

### Community 15 - "tasks_api.ts"
Cohesion: 0.08
Nodes (70): inGameWords(), Refusal, activeTask(), goBack(), lastNoteAt(), putBackNow(), putBackQuest(), notYet() (+62 more)

### Community 16 - "app.tsx"
Cohesion: 0.02
Nodes (158): App(), Content(), ContentProps, moodOf(), MORE_PAGES, SheetProps, open(), tabOf() (+150 more)

### Community 17 - "record_source.ts"
Cohesion: 0.05
Nodes (61): fileOf(), realmFile(), p, AS_OF_27_OCT, NOW, record(), canRestoreFrom(), COMMIT_ACTIVITY_LIMIT (+53 more)

### Community 18 - "main.ts"
Cohesion: 0.04
Nodes (64): BUSY_PROBE, COPY_LIMIT, FORBIDDEN_GIT, GH_CODE_WAIT_MS, GH_LOGIN_WAIT_MS, GH_PATHS, LOCK_RETRY_MS, LOG_FILE (+56 more)

### Community 19 - "version.test.mjs"
Cohesion: 0.08
Nodes (35): env, run, server, Task 2: The layer check, @modelcontextprotocol/sdk, checkLayers(), CLAUDE_MAY(), cyclesIn() (+27 more)

### Community 20 - "concile_report.ts"
Cohesion: 0.21
Nodes (9): CHOICES, clip(), ConcileChoice, ConcileDecision, DECISION_LIMITS, decisionOf(), isPath(), parsed() (+1 more)

### Community 21 - "workspace_store.ts"
Cohesion: 0.05
Nodes (104): HOME_GROUP_PAGE, dayOf(), Dragon(), useListDetail(), PriorityTag(), allItemsOf(), canStartRow(), Dashboard (+96 more)

### Community 22 - "AT"
Cohesion: 0.21
Nodes (14): AT, hasNote(), helpersOf(), latestChecks(), marked(), phaseOf(), recipeOf(), checkpoint() (+6 more)

### Community 23 - "designs.ts"
Cohesion: 0.11
Nodes (29): counted(), DesignsApi, DesignsDeps, fileOf(), folderArg(), idArg(), idsIn(), jsonOf() (+21 more)

### Community 24 - "vitest"
Cohesion: 0.03
Nodes (74): APP, errors, createLogger(), fileSink(), stackOf(), attempt(), isForbiddenGit(), nodeHost() (+66 more)

### Community 25 - "victories.tsx"
Cohesion: 0.15
Nodes (22): dayName(), Column(), dayTotal(), Legend(), mostOf(), totalText(), WeekChart(), WeekProps (+14 more)

### Community 26 - "Part 3: setting out and coming back"
Cohesion: 0.08
Nodes (25): After the first install, Part 3: setting out and coming back, Part 4: the rest of the screens, Part 5: an app you can install, Review focus, Review focus, Review focus, Review focus (+17 more)

### Community 27 - "notes_api.ts"
Cohesion: 0.05
Nodes (83): Asked, askedOf(), Change, folderNameOf(), linesOf(), LINK_KINDS, linkOf(), Loaded (+75 more)

### Community 28 - "emptyRecord"
Cohesion: 0.05
Nodes (49): Task 10: The panel, the band, the status line and the commands, removeTaskUseCase(), sendToCodexUseCase(), folderOf(), readCodexActivity(), orderQueue(), removeTask(), suggestion() (+41 more)

### Community 29 - "calendar_items.ts"
Cohesion: 0.08
Nodes (45): CALENDAR_MONTH_DOTS, CALENDAR_MONTH_ITEMS, CALENDAR_OPEN_LEAD_PX, CALENDAR_WEEK_MIN_HOURS, AGENDA_DAYS, CalendarItem, compare(), countsIn() (+37 more)

### Community 30 - "hoard_page.tsx"
Cohesion: 0.07
Nodes (36): STAGE_SCALE, GAME, Totals, totalsOf(), Coins(), EggArt(), MEDALS, StageArt() (+28 more)

### Community 31 - "services/time.ts"
Cohesion: 0.06
Nodes (64): chronicleOf(), dayBefore(), dayTimeOf(), hasTimeIn(), hasTimeThisWeek(), lineOf(), minutesIn(), minutesOf() (+56 more)

### Community 32 - "branch_api.ts"
Cohesion: 0.07
Nodes (103): abandonMerge(), BranchDeps, completeMerge(), freshReview(), messageOf(), openMergeFolder(), prepareMerge(), readBranch() (+95 more)

### Community 33 - "realms_api.spec.ts"
Cohesion: 0.11
Nodes (18): LOCK_STALE_MS, held, LockBusy, LockDeps, olderThanStale(), ownerGone(), leave(), lock() (+10 more)

### Community 34 - "palette.ts"
Cohesion: 0.13
Nodes (29): PALETTE_NOTE_ROWS, PALETTE_SNIPPET, actions(), allQuests(), canRun(), creates(), entry(), filterPalette() (+21 more)

### Community 35 - "EngineApi"
Cohesion: 0.04
Nodes (98): click(), one, two, view, ask(), EngineRead, open(), pending() (+90 more)

### Community 36 - "file"
Cohesion: 0.04
Nodes (39): APP, change(), git(), onDisk(), run, stored(), APP, change() (+31 more)

### Community 37 - "Task 3: Entities and pure rules"
Cohesion: 0.07
Nodes (38): Task 3: Entities and pure rules, Allowance, Band, Checkpoint, claude-code, CommandRun, CommitProposal, Difficulty (+30 more)

### Community 38 - "calendar_api.ts"
Cohesion: 0.08
Nodes (47): baseName(), CalendarApi, CalendarDeps, icsNameOf(), importItemsOf(), viewOf(), CalendarFile, calendarText() (+39 more)

### Community 39 - "design_files.ts"
Cohesion: 0.21
Nodes (17): approvalOf(), checkScene(), isComment(), isNumberIn(), isObject(), isText(), Json, layerFault() (+9 more)

### Community 40 - "teacide.ts"
Cohesion: 0.12
Nodes (17): approvedCount(), open(), approvedOf(), AuditOutcome, Confidence, CONFIRMED_KINDS, Difficulty, FINDING_DECISIONS (+9 more)

### Community 41 - "constants/constants.ts"
Cohesion: 0.06
Nodes (86): BREW_REACTION_MS, NOTE_BREW_DRAG_TYPE, BREW_MOODS, BrewActivity, brewLineOf(), BrewMood, brewMoodOf(), BrewReaction (+78 more)

### Community 42 - "constants/constants.ts"
Cohesion: 0.03
Nodes (113): failed(), ACTIVITY_REFRESH_MS, CALENDAR_CLOCK_MS, CALENDAR_IMPORT_ROWS, CANVAS_CURVE_PX, CANVAS_ZOOM_MIN, DRAG_SLOP_PX, GRAPH_CHARGE (+105 more)

### Community 43 - "devDependencies"
Cohesion: 0.10
Nodes (20): devDependencies, d3-force, electron, electron-builder, electron-vite, @fontsource/marcellus, @fontsource/nunito-sans, jsdom (+12 more)

### Community 44 - "claude_code.ts"
Cohesion: 0.13
Nodes (33): appleScriptText(), bringForwardArgv(), claudeLine(), codexLine(), codexOptions(), codexPasteLine(), FORWARD_FOUND, FORWARD_MISSING (+25 more)

### Community 45 - "commit_guard.ts"
Cohesion: 0.15
Nodes (15): GIT_OPTIONS_WITH_VALUE, isCommitOrPush(), isRefused(), lex(), Lexed, readParens(), REFUSED_GIT, RESERVED (+7 more)

### Community 46 - "helper_reports.ts"
Cohesion: 0.06
Nodes (58): Global constraints, Guild helpers on tasks: implementation plan, Review focus, Task 1: The helper list and the record field, Task 2: Filing and editing carry the choice, cleared(), edited(), editTaskUseCase() (+50 more)

### Community 47 - "compilerOptions"
Cohesion: 0.12
Nodes (15): compilerOptions, isolatedModules, jsx, jsxImportSource, lib, module, moduleResolution, noEmit (+7 more)

### Community 48 - "Notes: the knowledge graph view"
Cohesion: 0.10
Nodes (19): Anti-goals, Approaches, Architecture, Clicking, Controls, Docs, Goals, Keys and screen readers (+11 more)

### Community 49 - "plan.ts"
Cohesion: 0.10
Nodes (42): ActSelect(), BulkBar(), Props, targetsOf(), Links(), PlanPane(), Points(), Props (+34 more)

### Community 50 - "Notes"
Cohesion: 0.08
Nodes (25): Acceptance checks, Answered, Architecture, Attachment boundaries and design choice, Attachments, Behaviour, Bookmarks, Decisions (+17 more)

### Community 51 - "accounts.ts"
Cohesion: 0.36
Nodes (8): GithubApi, accountsOf(), codeOf(), GhAccount, gitProtocolOf(), isGithubLogin(), rawAccounts(), GithubAccount

### Community 52 - "branch_workflow.e2e.ts"
Cohesion: 0.32
Nodes (11): check(), commitSelected(), dialog(), git(), merge(), mergeButton(), openReview(), prepare() (+3 more)

### Community 53 - "reply"
Cohesion: 0.17
Nodes (25): clearAfterMerge(), freeFolderSpace(), readFolderSpace(), removeTaskFolder(), headsOf(), taskReads(), buildFoldersOf(), bytesOf() (+17 more)

### Community 54 - "teach/fixtures.ts"
Cohesion: 0.09
Nodes (32): EXPERIMENT_STATES, LESSON_STATES, recordHash(), BASELINE, CANDIDATE, EVIDENCE, EXPERIMENT, KINDS (+24 more)

### Community 55 - "space_api.spec.ts"
Cohesion: 0.15
Nodes (13): addThree(), fill(), folderOf(), git(), Id, mergeIntoMain(), NOW, onDisk() (+5 more)

### Community 56 - "Shared Types (Task 1 writes them; every task uses them)"
Cohesion: 0.14
Nodes (17): Read, Edit, Shared Types (Task 1 writes them; every task uses them), Task 11: Live try, move and install, Task 2: The record, Task 5: Time and effort, Task 6: The docs log, Task 7: The message check (+9 more)

### Community 57 - "brew_robot.tsx"
Cohesion: 0.16
Nodes (10): ARM_UP, ARMS_DOWN, EYES, Paint, pixels(), Pose, Px, Robot() (+2 more)

### Community 58 - "helpers_api.spec.ts"
Cohesion: 0.05
Nodes (33): OutputSink, ProcessRequest, ProcessResult, running, stopProcesses(), answered(), DRAFT, GREP (+25 more)

### Community 59 - "band_host.tsx"
Cohesion: 0.12
Nodes (23): AIR, body(), Cup, CUP_COLUMNS, CUP_ROWS, cupArt, CupFacts, cupOf() (+15 more)

### Community 60 - "parse.ts"
Cohesion: 0.07
Nodes (34): RFC-8785, BUDGET_CAPS, BYTES, CREATED_PATTERN, HASH_PATTERN, ID_PATTERN, LONE_SURROGATE, MAX_DEPTH (+26 more)

### Community 61 - "plan_changes.ts"
Cohesion: 0.11
Nodes (42): Applied, applyPlanChange(), bulk(), childQuest(), found(), linked(), mapIds(), moved() (+34 more)

### Community 62 - "Queue-tea: panel redesign"
Cohesion: 0.22
Nodes (8): Handoff card, Queue-tea: panel redesign, Shortcuts and palette, The images, described, The panel, top to bottom, What Rohan chose, What the panel can draw (this build's mod API), Where to change it

### Community 63 - "ref_types"
Cohesion: 0.04
Nodes (85): loadCodexContext(), After this plan, Feature-first restructure Implementation Plan, Global Constraints, Task 5: The shared resources' data and controllers, Task 9: Keeping usage down, Ctx, Env (+77 more)

### Community 64 - "bookmark_page.ts"
Cohesion: 0.15
Nodes (10): BOOKMARK_AGENT, getOnce(), isPublicAddress(), lookupOf(), PRIVATE, PrivateHost, RANGES, readPage() (+2 more)

### Community 65 - "audit_reply.ts"
Cohesion: 0.12
Nodes (23): alternativesOf(), auditBlockOf(), auditOfReply(), AuditRead, Checked, Dropped, findingOf(), isRaw() (+15 more)

### Community 66 - "filing_controller.ts"
Cohesion: 0.07
Nodes (50): live(), Audit: what the menu exposes of the engine, Order to fix them, Problems not on the list, Task 9: `conversation` and `message_check`, Ask, closeBand(), showBand() (+42 more)

### Community 67 - "Scene"
Cohesion: 0.23
Nodes (8): AUTOSAVE_MS, commit(), History, historyOf(), redo(), undo(), SaveState, Scene

### Community 68 - "commit-chai-n.md"
Cohesion: 0.25
Nodes (7): Branch names, Commits, Merging and pulling, Pull requests, The findings block, The rule you never bend, What you report

### Community 69 - "dependency_setup.ts"
Cohesion: 0.33
Nodes (8): dependencyKinds, DependencySetupRequired, inside(), inspectDependencies(), Lock, Package, quote(), sameDependencies()

### Community 70 - "plan_board.e2e.ts"
Cohesion: 0.17
Nodes (5): APP, TASKS, CALENDAR_HOUR_PX, CALENDAR_OPEN_HOUR, PLAN_CALENDAR_FOLDS_BELOW

### Community 71 - "brew_note.ts"
Cohesion: 0.26
Nodes (11): BREW_NOTE_FOLDER, brewNoteBody(), findingLineOf(), KIND_WORDS, line(), filedQuestsOf(), plain(), attachmentMarkdown() (+3 more)

### Community 72 - "renderer/features/notes/domain/note_canvas.ts"
Cohesion: 0.05
Nodes (69): canvasOf(), canvasText(), edgeOf(), extrasOf(), isId(), isObject(), isPlace(), isSize() (+61 more)

### Community 73 - "observation.ts"
Cohesion: 0.17
Nodes (10): codexEvents, CodexObservation, commandOf(), parse(), Row, textOf(), cache, catalog (+2 more)

### Community 74 - "package.json"
Cohesion: 0.13
Nodes (14): author, description, license, main, name, private, productName, version (+6 more)

### Community 75 - "chai-pter.md"
Cohesion: 0.29
Nodes (6): Before you write, How you write, Keeping docs true, The findings block, What you don't do, What you report

### Community 76 - "ics_import.ts"
Cohesion: 0.12
Nodes (35): addDays(), appOf(), Clock, cut(), durationOf(), hashOf(), IcsRead, isRepeating() (+27 more)

### Community 77 - "engine_api.ts"
Cohesion: 0.04
Nodes (76): cleanLine(), currentStage(), fromCheckpoint(), fromHandoff(), FromNote, isInRoute(), NO_NOTE, reachedOf() (+68 more)

### Community 78 - "plan_rules.spec.ts"
Cohesion: 0.09
Nodes (40): quests(), Backlog, backlogOf(), dropBefore(), foldKey(), isSaga(), pointsOf(), rowsOf() (+32 more)

### Community 79 - "design_editor.tsx"
Cohesion: 0.13
Nodes (41): Box, clamp(), copyWithIds(), duplicateLayer(), Handle, handlesOf(), layerOf(), mapLayers() (+33 more)

### Community 80 - "tea-dd.md"
Cohesion: 0.33
Nodes (5): How you work, Pick a test profile first, The findings block, What you never do, What you report

### Community 81 - "activity.ts"
Cohesion: 0.21
Nodes (10): step(), STEP_SUBJECT_LIMIT, WAITING_LIMIT, ENDED, isTime(), KINDS, Notified, STATUSES (+2 more)

### Community 82 - "scripts"
Cohesion: 0.15
Nodes (13): scripts, build, dev, e2e, e2e:packaged, install-app, package, package:stage (+5 more)

### Community 83 - "Branch workflow in Queue-tea"
Cohesion: 0.18
Nodes (11): Acceptance checks, Branch workflow in Queue-tea, Conflicts and recovery, Data and implementation boundaries, Implemented flow and validation, Keep the app update tied to integrated source, Screen layout, Status and motion (+3 more)

### Community 86 - "notes_backup.spec.ts"
Cohesion: 0.10
Nodes (24): change(), created(), data(), exported(), fillRealm(), historyCount(), LOOSE, NOW (+16 more)

### Community 89 - "projects_api.spec.ts"
Cohesion: 0.20
Nodes (7): list(), logged, NOW, put(), putRecord(), read(), record()

### Community 90 - "calendar_days.ts"
Cohesion: 0.31
Nodes (16): addDays(), addMonths(), CALENDAR_MODES, CalendarMode, dayOfNumber(), daysFrom(), monthStartOf(), monthWeeksOf() (+8 more)

### Community 91 - "en.ts"
Cohesion: 0.03
Nodes (101): clockTime(), EVENING, MORNING, RENDERER, two(), isClaudeOut(), manaLeft(), refillTime() (+93 more)

### Community 92 - "Tea-cide: the design and decision helper"
Cohesion: 0.18
Nodes (11): Audits without a quest, Decisions, Filing these quests in Queue-tea, How it works, Limits, On a quest, Tea-cide: the design and decision helper, The finding (+3 more)

### Community 93 - "settings_api.ts"
Cohesion: 0.10
Nodes (31): cleanHomeNav(), cleanSettings(), DEFAULT_SETTINGS, HOME_GROUPS, homeNavOf(), isFolds(), isHomeNav(), isLastProject() (+23 more)

### Community 94 - "Designs tab"
Cohesion: 0.09
Nodes (22): How you judge, How you label a finding, On a quest, What you answer without a quest, What you look at, outcome(), version(), sources() (+14 more)

### Community 95 - "tasks_controller.ts"
Cohesion: 0.03
Nodes (179): CODEX_LIMITS, CODEX_TEXT, CodexContext, codexOperations(), CodexRefusal, readable(), Features, The eight items (+171 more)

### Community 96 - "Time and mana tracking: proposed design (Q01)"
Cohesion: 0.10
Nodes (18): Daily work time in a Realm, Earlier recorded time, Recording and recovery, Scope, Verification, Where the total appears, Acceptance checks, Capability map (+10 more)

### Community 97 - "Branch workflow completion — 5 November 2026"
Cohesion: 0.40
Nodes (4): Branch workflow completion — 5 November 2026, Completed behavior, Handoff and supported boundaries, Verification commands and actual output

### Community 98 - "edits.e2e.ts"
Cohesion: 0.24
Nodes (5): APP, onDisk(), SEED, stored(), titled()

### Community 100 - "ics.spec.ts"
Cohesion: 0.09
Nodes (32): ownUidOf(), changeIn(), dateOf(), eventLines(), ICS_PRODID, IcsExportContext, icsOf(), localOf() (+24 more)

### Community 101 - "plan_board.ts"
Cohesion: 0.08
Nodes (50): BoardCard, BoardLane, boardOf(), countIn(), DONE_SHOWN, emptyColumns(), FOLD_ORDER, folded() (+42 more)

### Community 102 - "teacide_api.ts"
Cohesion: 0.09
Nodes (27): paste(), BrewSent, EvidenceInput, evidenceInputOf(), idOf(), plain(), setupOf(), TEACIDE_REFUSED_TOOLS (+19 more)

### Community 103 - "Task Log"
Cohesion: 0.40
Nodes (4): 2026-11-03, 2026-11-05, 2026-11-06, Task Log

### Community 104 - "BrewQuest: from a note to quests"
Cohesion: 0.20
Nodes (10): BrewQuest: from a note to quests, Filing, Learning from your reviews, Limits, Q09's child quests, The review, What it reads, What main checks before you see it (+2 more)

### Community 105 - "Gaps"
Cohesion: 0.11
Nodes (19): 2. Codex time, 3. Activity steps, 4. The time budget, Checking the record, G10. Smaller ones, G1. Work outside Claude Code counts nothing, G2. A gap over the limit counts zero, not the limit, G3. A long tool call counts zero (+11 more)

### Community 106 - "workspace-app.md"
Cohesion: 0.16
Nodes (5): Git modes, How it works, What blocked Git before (Q02.1), What Branches already covers, and what's left, Parallel quests: implementation decisions

### Community 107 - "ref_claude_code"
Cohesion: 0.06
Nodes (116): activeOf(), BRANCH_ORDER, criteriaByParentOf(), difficultyOf(), entryOf(), minutesOf(), openQuestCount(), parentLine() (+108 more)

### Community 108 - "audit_shape.ts"
Cohesion: 0.24
Nodes (17): pathOf(), readStore(), StoreDeps, teacideFolder(), writeStore(), auditOf(), emptyStore(), isEvidence() (+9 more)

### Community 109 - "Roadmap: the outside review, checked against the code"
Cohesion: 0.17
Nodes (9): 1. The board: Backlog, In progress, Blocked, Done, 2. Recoverable tasks, 3. Checkpoints in place of the handoff note, Plan: the board, recoverable tasks and checkpoints, Later, Next: smarter filing, Not planned, Roadmap: the outside review, checked against the code (+1 more)

### Community 110 - "notes_backup.e2e.ts"
Cohesion: 0.22
Nodes (4): APP, errors, EXPORTED, PNG

### Community 111 - "brewquest_api.ts"
Cohesion: 0.08
Nodes (37): askOf(), BREW_REFUSED_TOOLS, BREW_RUN, BrewquestApi, BrewquestDeps, realmQuestsOf(), SAID, HelpersApi (+29 more)

### Community 112 - "brew_reply.ts"
Cohesion: 0.06
Nodes (59): BRIEF_LIMITS, BriefInput, briefOf(), clip(), CONTEXT_FILES, DRAFT_BLOCK, EXAMPLE, fenced() (+51 more)

### Community 113 - "Part A: the mod"
Cohesion: 0.14
Nodes (14): Global constraints, Part A: the mod, Part B: the app, Review focus, Task 10: the window's frame, Task 11: Home and Quests, read-only, Task 12: seen working, Task 2: the new record fields (+6 more)

### Community 114 - ".line-check-NZS8Gw/tsconfig.json"
Cohesion: 0.50
Nodes (3): extends, include, ../tsconfig.json

### Community 115 - "Queue-tea in Codex"
Cohesion: 0.22
Nodes (9): report(), Boundaries, Commands and tools, Helpers and companion skills, Queue-tea in Codex, Standalone setup for CLI, desktop or IDE, Start from Queue-tea, Verification (+1 more)

### Community 116 - "mana_api.ts"
Cohesion: 0.15
Nodes (24): activeOf(), allowanceOf(), NOW, ManaActive, Task 3: session files, optionsIn(), readSessions(), readTerminal() (+16 more)

### Community 117 - "view_store.ts"
Cohesion: 0.07
Nodes (28): allowanceAtom, bandAtom, bandQueueAtom, blockingAtom, budgetAtom, busyAtom, canContinueAtom, checkedAtom (+20 more)

### Community 118 - "calendar_time.ts"
Cohesion: 0.27
Nodes (14): daysBetween(), whenOf(), stampOf(), isDay(), isWallTime(), formatterOf(), formatters, instantOf() (+6 more)

### Community 119 - "brew_lessons.ts"
Cohesion: 0.15
Nodes (22): keepOutcome(), OutcomeDeps, outcomesFolder(), pathOf(), readOutcomes(), FIELDS, isCount(), keptOf() (+14 more)

### Community 120 - "main"
Cohesion: 0.10
Nodes (25): main(), Forms, Repository Rules, Visual artifacts, Writing code, Duet execution audit, Root cause, What changed (+17 more)

### Community 121 - "designs.e2e.ts"
Cohesion: 0.17
Nodes (12): APP, CHART, designFile(), errors, json(), layerOn(), onDisk(), PAIR (+4 more)

### Community 122 - "Dialog"
Cohesion: 0.08
Nodes (50): FOCUS_SETTLE_MS, Dialog(), Props, Deciding(), Going(), open(), opener(), Page() (+42 more)

### Community 123 - "Queue-tea, the workspace app"
Cohesion: 0.33
Nodes (6): Branch review and merge, Check it, Flavors, Install it, Queue-tea, the workspace app, Run it

### Community 124 - "library_page.tsx"
Cohesion: 0.10
Nodes (41): bookOf(), isPageCount(), LibraryApi, LibraryDeps, pageIn(), addBook(), changed(), emptyLibrary() (+33 more)

### Community 125 - "Host"
Cohesion: 0.06
Nodes (64): File Structure, Global Constraints, Queue-tea Implementation Plan, Review Focus, Task 8: The task flow, Task 1: the file seam, One engine, two hosts, bytesOf() (+56 more)

### Community 126 - "Calendar"
Cohesion: 0.11
Nodes (17): Acceptance checks, Architecture, Calendar, Decisions, Fields and their checks, Acceptance checks, Architecture, Calendar import and export with ICS (+9 more)

### Community 127 - "plan_filters.tsx"
Cohesion: 0.20
Nodes (16): filterCount(), isChanged(), removeView(), sameFilters(), sameName(), saveView(), state, updateView() (+8 more)

### Community 128 - "4. Screens"
Cohesion: 0.07
Nodes (30): 1. Summary, 2.1 Chosen: "Jade Peaks", 2.2 The game layer, 2.3 Not chosen: "Tea House" (chosen 2026-10-27, replaced 2026-10-28), 2.4 Not chosen: "Neon Lab", 2.5 Not chosen: the other dragon directions (28 Oct), 2. Visual direction, 3. Information architecture (+22 more)

### Community 129 - "Helper policies"
Cohesion: 0.22
Nodes (9): timed(), Helper policies, Routing by profile, What each helper is told, What each helper reports, What is measured, When each helper runs, When Queue-tea turns a start away (+1 more)

### Community 130 - "Design"
Cohesion: 0.11
Nodes (17): Acceptance criteria, Bulk edits, Design, For developers, Goal, How it works, Keys and focus, Limits (+9 more)

### Community 131 - "A task's life"
Cohesion: 0.22
Nodes (9): A task's life, Codex in place of Claude Code, Coming back later, Features, Filing a task, Finishing a task, Parallel quests and branches, Putting a task back (+1 more)

### Community 132 - "Tea-concile"
Cohesion: 0.22
Nodes (8): 1. Find the merge, 2. Read both intents before editing, 3. Resolve by kind, 4. Find what git didn't flag, 5. Hand it back, Common mistakes, Report, Tea-concile

### Community 133 - "design_forms.ts"
Cohesion: 0.12
Nodes (19): colourError(), Drafted, draftOf(), labelError(), lineOf(), NextErrors, NextField, numberError() (+11 more)

### Community 134 - "records.ts"
Cohesion: 0.07
Nodes (30): host, log, Plan, real, store, Budget, Envelope, Evidence (+22 more)

### Community 135 - "audit_brief.ts"
Cohesion: 0.20
Nodes (16): AUDIT_BRIEF_LIMITS, AuditBriefInput, auditBriefOf(), evidenceLabel(), findingLimitOf(), heldOf(), inTag(), lookAgainOf() (+8 more)

### Community 136 - "ref_node_child_process"
Cohesion: 0.07
Nodes (40): esbuild, writeBundle(), run, Deps, setup(), updateService(), majorOf(), setup() (+32 more)

### Community 137 - "Queue-tea"
Cohesion: 0.25
Nodes (8): Commands, Develop, Helpers, Install, License, Queue-tea, Settings, What it does

### Community 138 - "first_window.e2e.ts"
Cohesion: 0.32
Nodes (5): APP, FIRST, record(), recordFile(), replaceRecord()

### Community 139 - "opening_api.ts"
Cohesion: 0.24
Nodes (13): canWrite(), installCommand(), openedFromUrl(), OpeningDeps, commandFileIn(), findCommand(), isOurs(), needsPath() (+5 more)

### Community 140 - "The Academy: entry, states and action rules"
Cohesion: 0.13
Nodes (15): 1. Where it lives, 2. The screen, 3. States, 4. Action rules, 5. Keys and focus, 6. Out of scope here, Comparisons, Evidence (+7 more)

### Community 141 - "agents/tea-concile.md"
Cohesion: 0.29
Nodes (6): How you work, If it goes wrong, The decisions block, The rules you never bend, What you report, Where the work comes from

### Community 142 - "The recipe panel"
Cohesion: 0.13
Nodes (15): Depths (Q07.4), Done and left, Keys and screen readers, Open questions, Options, Tea-DD profile, The depth Rohan picks (Q07.7), The recipe panel (+7 more)

### Community 143 - "UI refinement"
Cohesion: 0.17
Nodes (11): Audit, Goal and limits, Scrolling, States, Task activity, Tokens, Toolbar order, UI refinement (+3 more)

### Community 144 - "Tea-cide — Human-Centric Design & Decision Intelligence Helper"
Cohesion: 0.11
Nodes (18): 10. Structured Audit Findings, 11. Queue-Tea UI Integration, 12. BrewQuest Integration, 13. Tea-DD Integration, 14. Independent Reviewer Context, 15. Realm-Specific Memory and Audit History, 17. Performance and Resource Management, 18. Safety and Execution Boundaries (+10 more)

### Community 145 - "app_menu.ts"
Cohesion: 0.18
Nodes (14): appMenu(), command(), letter(), Send, items(), menu(), named(), TAB_LABELS (+6 more)

### Community 146 - "Queue-tea architecture"
Cohesion: 0.17
Nodes (12): chronicle(), AppError, 1. The shape of the mod, 2. Rules, 3. The layers, in a picture, 4. Pressing Start, step by step, 6. The app: frontend, backend and storage, 7. Tests (+4 more)

### Community 147 - "Architecture"
Cohesion: 0.08
Nodes (28): claude(), Acceptance criteria, Architecture, Build order, for the plan, Checked, Decisions, 4.6 The Start flow and the git hold, Errors and edge cases (+20 more)

### Community 148 - "designs.spec.tsx"
Cohesion: 0.11
Nodes (17): designsOf(), ok(), open(), readEach(), ready(), scene(), versionOf(), NUDGE_PX (+9 more)

### Community 149 - "mocha-mockup.md"
Cohesion: 0.33
Nodes (5): Drafting a version for the Designs tab, How you work, The findings block, What you don't do, What you report

### Community 150 - "comments_panel.tsx"
Cohesion: 0.32
Nodes (7): commentError(), CommentRow(), CommentsPanel(), Props, CommentInput, Layer, Problem

### Community 151 - "ref_node_path"
Cohesion: 0.06
Nodes (31): APP, at, errors, fileTitled(), notesDir(), APP, event(), plantClaude() (+23 more)

### Community 152 - "The quests"
Cohesion: 0.11
Nodes (18): Q13.10 Regression audits with before and after, Q13.11 Competitive review against products Rohan picks, Q13.12 Accessibility checks with a person's review, Q13.13 Targeted tests for Tea-DD, and the finding's quest, Q13.14 Tea-cide joins a quest's helpers, between Mocha Mockup and Tea-DD, Q13.15 The recipe shows both taste-tests, Q13.16 Tea-cide's panel and review sheet on the quest, Q13.17 Tea-cide's agent on a quest, its Guild Hall card, and the audits without a quest (+10 more)

### Community 153 - "list_detail.tsx"
Cohesion: 0.06
Nodes (46): DETAIL_FLOATS_BELOW, DETAIL_IS_PAGE_BELOW, MENU_EDGE_PX, MENU_GAP_PX, SKY_POPOVER_ID, useDismiss(), DetailEscape, escapeInDetails() (+38 more)

### Community 154 - "6. Data"
Cohesion: 0.40
Nodes (5): options(), 6. Data, 8. Decisions, New fields, New files outside the record

### Community 155 - "shell.e2e.ts"
Cohesion: 0.05
Nodes (28): brewQuestDrafts(), brewQuestIsMissing(), line(), plantBrewQuest(), APP, errors, Filed, noteFiles() (+20 more)

### Community 156 - "electron"
Cohesion: 0.50
Nodes (3): engine, CHANNELS, electron

### Community 159 - "finding_detail.tsx"
Cohesion: 0.20
Nodes (15): honestOf(), choicesOf(), shotsOf(), DECISION_ORDER, FindingDetail(), List(), Part(), Props (+7 more)

### Community 160 - "agents/brewquest.md"
Cohesion: 0.50
Nodes (3): Before you draft, How you draft, What you answer

### Community 162 - "teach_store.ts"
Cohesion: 0.14
Nodes (21): Change, Entry, Index, isIndex(), isKind(), isObject(), KINDS, openTeachStore() (+13 more)

### Community 163 - "teach_error.ts"
Cohesion: 0.12
Nodes (33): Composition and trust boundaries, The synthetic loop (TCH-04), Experiment, Receipt, fail(), Result, EvaluatorGateway, EvidenceRepo (+25 more)

### Community 164 - "notes.spec.tsx"
Cohesion: 0.08
Nodes (20): field(), HERE, leave(), memoryNotes(), ok(), open(), sheet(), SYNC (+12 more)

### Community 166 - "emptyRecord"
Cohesion: 0.04
Nodes (50): APP, Box, Account, plantGh(), statusOf(), APP, dayBefore(), records() (+42 more)

### Community 167 - "Guild helpers on tasks"
Cohesion: 0.12
Nodes (15): Keeping usage down, Telling the mod a task looks done, What the mod itself costs, Acceptance criteria, Decisions, Errors, Guild helpers on tasks, How Claude uses them (the mod) (+7 more)

### Community 168 - "list_detail.e2e.ts"
Cohesion: 0.08
Nodes (14): width(), APP, DETAIL_PARTS, isFocusInDetails(), openByKeys(), PAGES, TASKS, APP (+6 more)

### Community 170 - "judgements.spec.ts"
Cohesion: 0.26
Nodes (10): Asked, askedOf(), idOf(), judgementWatch(), asking(), broken, realm(), setup() (+2 more)

### Community 176 - "GitState"
Cohesion: 0.33
Nodes (6): holdCommandOf(), holdKindOf(), HoldKind, Task 3: Reading git and making branches, GitState, fakeGit()

### Community 181 - "Scoped storage (TCH-05)"
Cohesion: 0.15
Nodes (15): add(), pending(), Activation, recovery and native release, Bounds, Damage and other Realms, Decisions and ownership, Experiment, bounds and decision, First pilot and reviewer rubric (+7 more)

### Community 182 - "What Rohan sees"
Cohesion: 0.25
Nodes (8): Commands, Keys, The band above the prompt, The handoff card, The menu, The status line, The tea cup, What Rohan sees

### Community 183 - "ui.test.tsx"
Cohesion: 0.06
Nodes (22): HELP_COMMANDS, answerHost(), toBase64(), BAND, CLEAN, COMMAND, DEEP, DIRTY (+14 more)

### Community 184 - "main.tsx"
Cohesion: 0.29
Nodes (3): workspace, @fontsource/marcellus, @fontsource/nunito-sans

### Community 185 - "app.tsx"
Cohesion: 0.09
Nodes (39): ALL, hrefOf(), MOVED, Route, routeOf(), ROUTES, settled(), Shown() (+31 more)

### Community 186 - "tokens.spec.ts"
Cohesion: 0.22
Nodes (8): components, defined, filesUnder(), RENDERER, setInline, sheets, tokens, uses

### Community 187 - "8. Audit Modes"
Cohesion: 0.22
Nodes (9): 8. Audit Modes, Competitive Review, Decision Review, Deep Audit, Design Critique, Fresh Eyes, Quick Audit, Regression Audit (+1 more)

### Community 188 - "16. Example Evaluation Scenarios"
Cohesion: 0.25
Nodes (8): 16. Example Evaluation Scenarios, Scenario 1: Dragon Placement, Scenario 2: Chronicle and Mana, Scenario 3: Active Quest Selection, Scenario 4: Planning Workspace, Scenario 5: Excessive Recipe Detail, Scenario 6: Helper Discoverability, Scenario 7: Scrolling and Expansion

### Community 189 - "7. Human Perspective Simulation"
Cohesion: 0.25
Nodes (8): 7. Human Perspective Simulation, Accessibility Reviewer, Everyday User, Exploratory Tester, First-Time User, Power User, Product Manager, UI/UX Designer

### Community 190 - "Merge-check dependency setup"
Cohesion: 0.29
Nodes (6): Decision and limits, Merge-check dependency setup, Preparing dependencies, Progress, retries and closing the review, Regression coverage and activation, Verification on 12 November 2026

### Community 192 - "Tea-cide workspace: design record"
Cohesion: 0.29
Nodes (7): pen.dev and the other local tools, Screens to compare, Tea-cide workspace: design record, The rebuild: Tea-cide's panel and sheet on a quest (Q13.14 to Q13.18), What the page takes from them, Where the designs came from, Where the page differs, and why

### Community 193 - "5. Defect Detection Categories"
Cohesion: 0.29
Nodes (7): 5. Defect Detection Categories, A. Visual Design, B. Interaction and Behavioral Design, C. Usability and Cognitive Experience, D. Product Design, E. Accessibility, F. Responsive and Adaptive Design

### Community 195 - "notes.md"
Cohesion: 0.14
Nodes (12): Files and shortcuts, Find a note in a large realm, From a rough idea to a saga, Organize and connect, Save and recover, Using Notes, Goal and limits, List behavior (+4 more)

### Community 196 - "19. Implementation Strategy"
Cohesion: 0.40
Nodes (5): 19. Implementation Strategy, Phase 1 — Foundation and MVP, Phase 2 — Application Interaction, Phase 3 — Decision Intelligence, Phase 4 — Advanced Capabilities

### Community 198 - "Tea-Concile"
Cohesion: 0.40
Nodes (5): Child quests, How it works now, Tea-Concile, The skill it grew from (Q08.1), What waits on Q02

### Community 199 - "overrides"
Cohesion: 0.50
Nodes (4): overrides, d3-dispatch, d3-quadtree, d3-timer

## Knowledge Gaps
- **11 isolated node(s):** `../tsconfig.json`, `RFC-5545`, `RFC-5545`, `@types/d3-force`, `@types/node` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1926 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `vitest` to `meeting_notes.ts`, `brew_quest.tsx`, `designs_api.spec.ts`, `design_forms.ts`, `plan_calendar.tsx`, `audit_brief.ts`, `ref_node_child_process`, `quest_detail.tsx`, `taste_sheet.tsx`, `teach_store.spec.ts`, `Spinner`, `app.tsx`, `app_menu.ts`, `record_source.ts`, `designs.spec.tsx`, `concile_report.ts`, `AT`, `designs.ts`, `ref_node_path`, `list_detail.tsx`, `workspace_store.ts`, `notes_api.ts`, `calendar_items.ts`, `hoard_page.tsx`, `branch_api.ts`, `realms_api.spec.ts`, `EngineApi`, `file`, `notes.spec.tsx`, `emptyRecord`, `design_files.ts`, `calendar_api.ts`, `constants/constants.ts`, `judgements.spec.ts`, `constants/constants.ts`, `claude_code.ts`, `teacide.ts`, `GitState`, `space_api.spec.ts`, `app.tsx`, `helpers_api.spec.ts`, `tokens.spec.ts`, `brew_robot.tsx`, `plan_changes.ts`, `bookmark_page.ts`, `audit_reply.ts`, `Scene`, `renderer/features/notes/domain/note_canvas.ts`, `package.json`, `engine_api.ts`, `plan_rules.spec.ts`, `design_editor.tsx`, `notes_backup.spec.ts`, `projects_api.spec.ts`, `calendar_days.ts`, `en.ts`, `ics.spec.ts`, `plan_board.ts`, `audit_shape.ts`, `brewquest_api.ts`, `brew_reply.ts`, `mana_api.ts`, `calendar_time.ts`, `brew_lessons.ts`, `Dialog`, `library_page.tsx`, `plan_filters.tsx`?**
  _High betweenness centrality (0.119) - this node is a cross-community bridge._
- **What connects `../tsconfig.json`, `RFC-5545`, `RFC-5545` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `meeting_notes.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.0741745816372682 - nodes in this community are weakly interconnected._
- **Why does `Host` connect `Host` to `scope.ts`, `designs_api.spec.ts`, `records.ts`, `register.tsx`, `opening_api.ts`, `teach_store.spec.ts`, `record_source.ts`, `Architecture`, `vitest`, `Part 3: setting out and coming back`, `emptyRecord`, `realms_api.spec.ts`, `teach_store.ts`, `file`, `calendar_api.ts`, `claude_code.ts`, `reply`, `space_api.spec.ts`, `ref_types`, `settings_api.ts`, `audit_shape.ts`, `Part A: the mod`, `mana_api.ts`, `brew_lessons.ts`, `library_page.tsx`?**
  _High betweenness centrality (0.030) - this node is a cross-community bridge._
- **Should `scope.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09614035087719298 - nodes in this community are weakly interconnected._
- **Why does `Tea-cide — Human-Centric Design & Decision Intelligence Helper` connect `Tea-cide — Human-Centric Design & Decision Intelligence Helper` to `5. Defect Detection Categories`, `19. Implementation Strategy`, `8. Audit Modes`, `16. Example Evaluation Scenarios`, `7. Human Perspective Simulation`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **Should `brew_quest.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.09433962264150944 - nodes in this community are weakly interconnected._