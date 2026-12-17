# Graph Report - tch-05-persist-scoped  (2026-12-17)

## Corpus Check
- 907 files · ~1,076,022 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 20 file(s) not represented in the graph (top: .css 12, (none) 4, .pen 4)

## Summary
- 6459 nodes · 22179 edges · 186 communities (179 shown, 7 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 1005 edges (avg confidence: 0.92)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `56ee5402`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- meeting_notes.ts
- detail_api.ts
- scope.ts
- brew_quest.tsx
- designs_api.spec.ts
- designs.ts
- event_form.ts
- taste_sheet.tsx
- checkpoints.ts
- register.tsx
- teacide_page.tsx
- teach_store.spec.ts
- Spinner
- Meetings
- Queue-tea: design
- tasks_api.ts
- start_api.ts
- record_source.ts
- main.ts
- version.test.mjs
- helper_card.tsx
- workspace_store.ts
- recipe.ts
- main
- vitest
- week_panel.tsx
- Part 3: setting out and coming back
- notes_api.ts
- emptyRecord
- calendar_items.ts
- engine_api.ts
- github_api.ts
- branch_api.ts
- realms_api.spec.ts
- palette.ts
- EngineApi
- file
- Task 3: Entities and pure rules
- calendar_api.ts
- design_files.ts
- audit_shape.ts
- constants/constants.ts
- constants/constants.ts
- devDependencies
- claude_code.ts
- commit_guard.ts
- modal_focus.ts
- compilerOptions
- Notes: the knowledge graph view
- plan_pane.tsx
- Notes
- list_detail.spec.tsx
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
- services/time.ts
- bookmark_page.ts
- audit_reply.ts
- filing_controller.ts
- withDefaults
- commit-chai-n.md
- dependency_setup.ts
- queue_controller.ts
- brew_note.ts
- renderer/features/notes/domain/note_canvas.ts
- observation.ts
- package.json
- chai-pter.md
- ics_import.ts
- UI refinement
- plan_rules.spec.ts
- design_editor.tsx
- tea-dd.md
- activity.ts
- scripts
- Branch workflow in Queue-tea
- tsconfig.json
- install_app.sh
- notes_backup.spec.ts
- judgements.spec.ts
- calendar_days.ts
- quest_detail.tsx
- vitest
- settings_api.ts
- Designs tab
- tasks_controller.ts
- Time and mana tracking: proposed design (Q01)
- Branch workflow completion — 5 November 2026
- projects_api.spec.ts
- release_guard.d.mts
- ics.spec.ts
- plan_board.ts
- teacide_api.ts
- Task Log
- plan_view.ts
- Gaps
- workspace-app.md
- ref_claude_code
- list_detail.tsx
- Roadmap: the outside review, checked against the code
- version_rail.tsx
- brewquest_api.ts
- brew_reply.ts
- Part A: the mod
- .line-check-NZS8Gw/tsconfig.json
- Helper policies
- mana_api.ts
- view_store.ts
- engine_api.ts
- brew_lessons.ts
- server.spec.ts
- designs.e2e.ts
- Dialog
- Queue-tea, the workspace app
- library_api.ts
- Host
- Calendar
- plan_filters.tsx
- 4. Screens
- concile_report.ts
- Design
- A task's life
- game.ts
- designs_page.tsx
- records.ts
- audit_brief.ts
- ref_node_child_process
- Queue-tea
- BrewQuest: from a note to quests
- opening_api.ts
- The Academy: entry, states and action rules
- notes_backup.e2e.ts
- The recipe panel
- plan_calendar.tsx
- Tea-cide — Human-Centric Design & Decision Intelligence Helper
- Tea-concile
- Queue-tea architecture
- Architecture
- designs.spec.tsx
- first_window.e2e.ts
- main.tsx
- plan_pane.e2e.ts
- The quests
- menu_button.tsx
- daily_notes.e2e.ts
- shell.e2e.ts
- guild.e2e.ts
- Repository Rules
- Q04.1 What's open
- finding_detail.tsx
- agents/brewquest.md
- inspector.tsx
- teach_store.ts
- teach_error.ts
- emptyRecord
- Guild helpers on tasks
- list_detail.e2e.ts
- Home dashboard and quest navigation (Q06)
- Part 2: edits
- Time and mana tracking: audit (Q01.1)
- Scoped storage (TCH-05)
- What Rohan sees
- ui.test.tsx
- The record
- app.tsx
- tokens.spec.ts
- 8. Audit Modes
- 16. Example Evaluation Scenarios
- 7. Human Perspective Simulation
- Merge-check dependency setup
- 5. Defect Detection Categories
- Git modes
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
- `Writing code` --references--> `main()`  [INFERRED]
  CLAUDE.md → app/main/codex.ts
- `Parallel quests and branches` --references--> `main()`  [INFERRED]
  docs/spec.md → app/main/codex.ts
- `Current` --references--> `main()`  [INFERRED]
  docs/stabilization-audit.md → app/main/codex.ts
- `G5. Parallel sessions add up` --references--> `main()`  [INFERRED]
  docs/time-tracking-audit.md → app/main/codex.ts

## Import Cycles
- None detected.

## Communities (186 total, 7 thin omitted)

### Community 0 - "meeting_notes.ts"
Cohesion: 0.07
Nodes (57): meetingOf(), MEETING, jsonOr(), meetingLines(), NoteFile, noteText(), OWNED, parseNote() (+49 more)

### Community 1 - "detail_api.ts"
Cohesion: 0.24
Nodes (14): readCodexSession(), Observation, observeTask(), activeOf(), branchToBe(), gitOf(), linesSince(), quietly() (+6 more)

### Community 2 - "scope.ts"
Cohesion: 0.11
Nodes (42): projectsFolder(), Logger, readChronicle(), GameDeps, readGame(), readHoard(), readMana(), activeOf() (+34 more)

### Community 3 - "brew_quest.tsx"
Cohesion: 0.09
Nodes (49): countOf(), criteriaError(), criteriaOf(), errorsOf(), Filed, filedIn(), filedKeysOf(), hasErrors() (+41 more)

### Community 4 - "designs_api.spec.ts"
Cohesion: 0.11
Nodes (15): COMMENTS, data(), git(), gitEnv, json(), NOW, onDisk(), PAIR (+7 more)

### Community 5 - "designs.ts"
Cohesion: 0.13
Nodes (16): commentError(), CommentRow(), CommentsPanel(), Props, Approval, Author, CommentInput, DESIGN_FORMAT (+8 more)

### Community 6 - "event_form.ts"
Cohesion: 0.15
Nodes (27): daysBetween(), whenOf(), dayError(), EVENT_FIELDS, EventErrors, EventField, EventForm, eventInputOf() (+19 more)

### Community 7 - "taste_sheet.tsx"
Cohesion: 0.10
Nodes (30): askNotes(), listeners, NotesAsk, childNote(), CHOICE_KEYS, CHOICES, RANK, rowOf() (+22 more)

### Community 8 - "checkpoints.ts"
Cohesion: 0.06
Nodes (60): Task 5: The shared resources' data and controllers, Task 9: Keeping usage down, once(), running, pad(), shouldFresh(), shouldHandoff(), windowKey() (+52 more)

### Community 9 - "register.tsx"
Cohesion: 0.06
Nodes (101): live(), 5. Features, shared resources and the core, Features, Shared resources, The core and the app, After this plan, Feature-first restructure Implementation Plan, Global Constraints (+93 more)

### Community 10 - "teacide_page.tsx"
Cohesion: 0.09
Nodes (41): HelperBot(), PIXELS, PROPS, bytesOf(), pastedName(), SHOT_ACCEPT, shotError(), approvedCount() (+33 more)

### Community 11 - "teach_store.spec.ts"
Cohesion: 0.07
Nodes (29): APP, audit(), auditNames(), Call, CHILD, Damage, deps(), EV0 (+21 more)

### Community 12 - "Spinner"
Cohesion: 0.11
Nodes (34): accountsIn(), hasAccounts(), isGone(), isKnown(), needsAnswer(), NO_ACCOUNT, pickedOf(), account() (+26 more)

### Community 13 - "Meetings"
Cohesion: 0.09
Nodes (21): Acceptance checks, Decisions, Fields and their checks, Meetings, Not in this quest, Screens, Testing, The note file (+13 more)

### Community 14 - "Queue-tea: design"
Cohesion: 0.10
Nodes (21): Errands, Helpers, Keeping usage down, Not included, Priority and difficulty, Queue-tea: design, Settings, Telling the mod a task looks done (+13 more)

### Community 15 - "tasks_api.ts"
Cohesion: 0.07
Nodes (82): inGameWords(), Refusal, reply(), showBranchFolder(), addProject(), fileOf(), nameOf(), openFolder() (+74 more)

### Community 16 - "start_api.ts"
Cohesion: 0.23
Nodes (17): checkStart(), continueIn(), goneSentence(), handOver(), holdOf(), isClaudeWorking(), needFolder(), openClaude() (+9 more)

### Community 17 - "record_source.ts"
Cohesion: 0.06
Nodes (47): p, onDisk(), git(), NOW, onDisk(), run, seed(), session() (+39 more)

### Community 18 - "main.ts"
Cohesion: 0.04
Nodes (67): BUSY_PROBE, COPY_LIMIT, FORBIDDEN_GIT, GH_CODE_WAIT_MS, GH_LOGIN_WAIT_MS, GH_PATHS, LOG_FILE, RESTART_FILE (+59 more)

### Community 19 - "version.test.mjs"
Cohesion: 0.07
Nodes (36): env, run, server, Task 2: The layer check, @modelcontextprotocol/sdk, checkLayers(), CLAUDE_MAY(), cyclesIn() (+28 more)

### Community 20 - "helper_card.tsx"
Cohesion: 0.13
Nodes (22): fileNamed(), FILES, frontmatter(), Helper, helperOf(), HELPERS, KINDS, LOGOS (+14 more)

### Community 21 - "workspace_store.ts"
Cohesion: 0.04
Nodes (112): Dragon(), GoldReward(), PriorityTag(), XpReward(), allItemsOf(), canStartRow(), Dashboard, dashboardOf() (+104 more)

### Community 22 - "recipe.ts"
Cohesion: 0.11
Nodes (30): AT, cleanLine(), currentStage(), fromCheckpoint(), fromHandoff(), FromNote, hasNote(), helpersOf() (+22 more)

### Community 23 - "main"
Cohesion: 0.16
Nodes (17): main(), Duet execution audit, Root cause, What changed, What's left, and where it belongs, graphify's cache is tracked by git, Marked done, but the code was never committed, Marked done, with a commit left off `main` (+9 more)

### Community 24 - "vitest"
Cohesion: 0.03
Nodes (68): APP, errors, PNG, APP, APP, Board, APP, errors (+60 more)

### Community 25 - "week_panel.tsx"
Cohesion: 0.27
Nodes (12): Column(), dayTotal(), Legend(), mostOf(), totalText(), WeekChart(), WeekProps, ByQuest() (+4 more)

### Community 26 - "Part 3: setting out and coming back"
Cohesion: 0.10
Nodes (20): After the first install, Part 3: setting out and coming back, Part 5: an app you can install, Review focus, Review focus, Review focus, Stage A: the quest in hand, in full, Stage B: the ways in (+12 more)

### Community 27 - "notes_api.ts"
Cohesion: 0.05
Nodes (86): noteFileResponse(), Asked, askedOf(), Change, changeOf(), folderNameOf(), linesOf(), LINK_KINDS (+78 more)

### Community 28 - "emptyRecord"
Cohesion: 0.04
Nodes (73): checkProposal(), CREDITS, creditsClaude(), isPath(), PROPOSAL_LIMITS, ProposalInput, ProposalProblem, addRequestUseCase() (+65 more)

### Community 29 - "calendar_items.ts"
Cohesion: 0.08
Nodes (45): CALENDAR_HOUR_PX, CALENDAR_MONTH_DOTS, CALENDAR_MONTH_ITEMS, CALENDAR_OPEN_LEAD_PX, CALENDAR_WEEK_MIN_HOURS, AGENDA_DAYS, CalendarItem, compare() (+37 more)

### Community 30 - "engine_api.ts"
Cohesion: 0.03
Nodes (80): STAGE_SCALE, clockTime(), EVENING, MORNING, RENDERER, two(), isClaudeOut(), manaLeft() (+72 more)

### Community 31 - "github_api.ts"
Cohesion: 0.20
Nodes (12): GithubApi, GithubDeps, Login, login(), accountsOf(), codeOf(), GhAccount, gitProtocolOf() (+4 more)

### Community 32 - "branch_api.ts"
Cohesion: 0.06
Nodes (100): LockBusy, withFolderLock(), OutputSink, streamProcess(), abandonMerge(), BranchDeps, completeMerge(), freshReview() (+92 more)

### Community 33 - "realms_api.spec.ts"
Cohesion: 0.11
Nodes (18): LOCK_RETRY_MS, LOCK_STALE_MS, held, LockDeps, olderThanStale(), ownerGone(), leave(), lock() (+10 more)

### Community 34 - "palette.ts"
Cohesion: 0.10
Nodes (33): appMenu(), command(), letter(), Send, menu(), TAB_LABELS, TABS, PALETTE_NOTE_ROWS (+25 more)

### Community 35 - "EngineApi"
Cohesion: 0.04
Nodes (98): Content(), ask(), EngineRead, useEngineRead(), AttachmentInput(), bytesOf(), Props, State (+90 more)

### Community 36 - "file"
Cohesion: 0.03
Nodes (53): How you work, If it goes wrong, The decisions block, The rules you never bend, What you report, Where the work comes from, APP, change() (+45 more)

### Community 37 - "Task 3: Entities and pure rules"
Cohesion: 0.07
Nodes (38): Task 3: Entities and pure rules, Allowance, Band, Checkpoint, claude-code, CommandRun, CommitProposal, Difficulty (+30 more)

### Community 38 - "calendar_api.ts"
Cohesion: 0.13
Nodes (33): baseName(), CalendarApi, CalendarDeps, icsNameOf(), importItemsOf(), viewOf(), CalendarFile, calendarText() (+25 more)

### Community 39 - "design_files.ts"
Cohesion: 0.11
Nodes (36): counted(), DesignsApi, DesignsDeps, fileOf(), folderArg(), idArg(), idsIn(), jsonOf() (+28 more)

### Community 40 - "audit_shape.ts"
Cohesion: 0.49
Nodes (9): auditOf(), isEvidence(), isFinding(), isIn(), isRaw(), Raw, storeOf(), str() (+1 more)

### Community 41 - "constants/constants.ts"
Cohesion: 0.06
Nodes (86): BREW_REACTION_MS, NOTE_BREW_DRAG_TYPE, dayName(), dayOf(), Field(), BREW_MOODS, BrewActivity, brewLineOf() (+78 more)

### Community 42 - "constants/constants.ts"
Cohesion: 0.03
Nodes (120): APP, TASKS, failed(), ACTIVITY_REFRESH_MS, CALENDAR_CLOCK_MS, CALENDAR_IMPORT_ROWS, CALENDAR_OPEN_HOUR, CANVAS_CURVE_PX (+112 more)

### Community 43 - "devDependencies"
Cohesion: 0.10
Nodes (20): devDependencies, d3-force, electron, electron-builder, electron-vite, @fontsource/marcellus, @fontsource/nunito-sans, jsdom (+12 more)

### Community 44 - "claude_code.ts"
Cohesion: 0.14
Nodes (32): appleScriptText(), bringForwardArgv(), claudeLine(), codexLine(), codexOptions(), codexPasteLine(), FORWARD_FOUND, FORWARD_MISSING (+24 more)

### Community 45 - "commit_guard.ts"
Cohesion: 0.15
Nodes (15): GIT_OPTIONS_WITH_VALUE, isCommitOrPush(), isRefused(), lex(), Lexed, readParens(), REFUSED_GIT, RESERVED (+7 more)

### Community 46 - "modal_focus.ts"
Cohesion: 0.21
Nodes (18): FOCUS_SETTLE_MS, canTakeFocus(), coverBehind(), focusDialog(), focusFallback(), focusFirstIn(), isModalOpen(), isShown() (+10 more)

### Community 47 - "compilerOptions"
Cohesion: 0.12
Nodes (15): compilerOptions, isolatedModules, jsx, jsxImportSource, lib, module, moduleResolution, noEmit (+7 more)

### Community 48 - "Notes: the knowledge graph view"
Cohesion: 0.10
Nodes (19): Anti-goals, Approaches, Architecture, Clicking, Controls, Docs, Goals, Keys and screen readers (+11 more)

### Community 49 - "plan_pane.tsx"
Cohesion: 0.11
Nodes (35): ActSelect(), BulkBar(), Props, targetsOf(), Links(), PlanPane(), Points(), Props (+27 more)

### Community 50 - "Notes"
Cohesion: 0.08
Nodes (26): Acceptance checks, Answered, Architecture, Attachment boundaries and design choice, Attachments, Behaviour, Bookmarks, Decisions (+18 more)

### Community 51 - "list_detail.spec.tsx"
Cohesion: 0.23
Nodes (10): DETAIL_IS_PAGE_BELOW, listDetailModeOf(), Page(), PausePage(), resize(), setWidth(), Sheet(), SheetBody() (+2 more)

### Community 52 - "branch_workflow.e2e.ts"
Cohesion: 0.32
Nodes (11): check(), commitSelected(), dialog(), git(), merge(), mergeButton(), openReview(), prepare() (+3 more)

### Community 53 - "reply"
Cohesion: 0.12
Nodes (40): clearAfterMerge(), freeFolderSpace(), readFolderSpace(), removeTaskFolder(), ancestor(), gitIn(), graphOf(), headsOf() (+32 more)

### Community 54 - "teach/fixtures.ts"
Cohesion: 0.09
Nodes (32): EXPERIMENT_STATES, LESSON_STATES, recordHash(), BASELINE, CANDIDATE, EVIDENCE, EXPERIMENT, KINDS (+24 more)

### Community 55 - "space_api.spec.ts"
Cohesion: 0.16
Nodes (12): addThree(), fill(), folderOf(), git(), Id, mergeIntoMain(), NOW, quest() (+4 more)

### Community 56 - "Shared Types (Task 1 writes them; every task uses them)"
Cohesion: 0.18
Nodes (14): Read, held(), hold(), Shared Types (Task 1 writes them; every task uses them), Task 11: Live try, move and install, Task 1: Scaffold, contract and queue order, Task 2: The record, Task 3: Reading git and making branches (+6 more)

### Community 57 - "brew_robot.tsx"
Cohesion: 0.15
Nodes (11): BrewMood, ARM_UP, ARMS_DOWN, EYES, Paint, pixels(), Pose, Px (+3 more)

### Community 58 - "helpers_api.spec.ts"
Cohesion: 0.06
Nodes (31): ProcessRequest, ProcessResult, running, answered(), DRAFT, GREP, INIT, line() (+23 more)

### Community 59 - "band_host.tsx"
Cohesion: 0.12
Nodes (23): AIR, body(), Cup, CUP_COLUMNS, CUP_ROWS, cupArt, CupFacts, cupOf() (+15 more)

### Community 60 - "parse.ts"
Cohesion: 0.07
Nodes (34): RFC-8785, BUDGET_CAPS, BYTES, CREATED_PATTERN, HASH_PATTERN, ID_PATTERN, LONE_SURROGATE, MAX_DEPTH (+26 more)

### Community 61 - "plan_changes.ts"
Cohesion: 0.13
Nodes (33): Applied, applyPlanChange(), bulk(), childQuest(), found(), linked(), mapIds(), moved() (+25 more)

### Community 62 - "Queue-tea: panel redesign"
Cohesion: 0.22
Nodes (8): Handoff card, Queue-tea: panel redesign, Shortcuts and palette, The images, described, The panel, top to bottom, What Rohan chose, What the panel can draw (this build's mod API), Where to change it

### Community 63 - "services/time.ts"
Cohesion: 0.06
Nodes (61): ctx, Task 10: The panel, the band, the status line and the commands, 1. The session's activity clock, Ctx, Env, Proposed, Block, withBlock() (+53 more)

### Community 64 - "bookmark_page.ts"
Cohesion: 0.15
Nodes (10): BOOKMARK_AGENT, getOnce(), isPublicAddress(), lookupOf(), PRIVATE, PrivateHost, RANGES, readPage() (+2 more)

### Community 65 - "audit_reply.ts"
Cohesion: 0.09
Nodes (37): alternativesOf(), auditBlockOf(), auditOfReply(), AuditRead, Checked, Dropped, findingOf(), honestOf() (+29 more)

### Community 66 - "filing_controller.ts"
Cohesion: 0.06
Nodes (55): Audit: what the menu exposes of the engine, Order to fix them, Problems not on the list, Task 9: `conversation` and `message_check`, drawQuestion(), closeBand(), showBand(), checkMessage() (+47 more)

### Community 67 - "withDefaults"
Cohesion: 0.22
Nodes (13): What's saved, areMinutes(), arePeriods(), criteriaSetsRead(), isDay(), isLines(), isObject(), isRealmTime() (+5 more)

### Community 68 - "commit-chai-n.md"
Cohesion: 0.25
Nodes (7): Branch names, Commits, Merging and pulling, Pull requests, The findings block, The rule you never bend, What you report

### Community 69 - "dependency_setup.ts"
Cohesion: 0.33
Nodes (8): dependencyKinds, DependencySetupRequired, inside(), inspectDependencies(), Lock, Package, quote(), sameDependencies()

### Community 70 - "queue_controller.ts"
Cohesion: 0.06
Nodes (107): xpOf(), activeOf(), BRANCH_ORDER, criteriaByParentOf(), difficultyOf(), entryOf(), minutesOf(), parentLine() (+99 more)

### Community 71 - "brew_note.ts"
Cohesion: 0.23
Nodes (12): BREW_NOTE_FOLDER, brewNoteBody(), brewNoteTitle(), findingLineOf(), KIND_WORDS, line(), filedQuestsOf(), plain() (+4 more)

### Community 72 - "renderer/features/notes/domain/note_canvas.ts"
Cohesion: 0.06
Nodes (63): edgeOf(), extrasOf(), isId(), isObject(), isPlace(), isSize(), isUnique(), isValue() (+55 more)

### Community 73 - "observation.ts"
Cohesion: 0.17
Nodes (10): codexEvents, CodexObservation, commandOf(), parse(), Row, textOf(), cache, catalog (+2 more)

### Community 74 - "package.json"
Cohesion: 0.12
Nodes (15): author, description, license, main, name, private, productName, version (+7 more)

### Community 75 - "chai-pter.md"
Cohesion: 0.29
Nodes (6): Before you write, How you write, Keeping docs true, The findings block, What you don't do, What you report

### Community 76 - "ics_import.ts"
Cohesion: 0.11
Nodes (37): addDays(), appOf(), Clock, cut(), durationOf(), hashOf(), IcsRead, isRepeating() (+29 more)

### Community 77 - "UI refinement"
Cohesion: 0.15
Nodes (12): Audit, Buttons and card grids, Goal and limits, Scrolling, States, Task activity, Tokens, Toolbar order (+4 more)

### Community 78 - "plan_rules.spec.ts"
Cohesion: 0.09
Nodes (36): quests(), openCountOf(), Backlog, backlogOf(), dropBefore(), foldKey(), isSaga(), pointsOf() (+28 more)

### Community 79 - "design_editor.tsx"
Cohesion: 0.12
Nodes (41): commit(), History, historyOf(), redo(), undo(), Box, clamp(), copyWithIds() (+33 more)

### Community 80 - "tea-dd.md"
Cohesion: 0.33
Nodes (5): How you work, Pick a test profile first, The findings block, What you never do, What you report

### Community 81 - "activity.ts"
Cohesion: 0.18
Nodes (19): log, step(), STEP_SUBJECT_LIMIT, WAITING_LIMIT, ENDED, finishBackgroundStep(), finishNotified(), fromOldLog() (+11 more)

### Community 82 - "scripts"
Cohesion: 0.15
Nodes (13): scripts, build, dev, e2e, e2e:packaged, install-app, package, package:stage (+5 more)

### Community 83 - "Branch workflow in Queue-tea"
Cohesion: 0.18
Nodes (11): Acceptance checks, Branch workflow in Queue-tea, Conflicts and recovery, Data and implementation boundaries, Implemented flow and validation, Keep the app update tied to integrated source, Screen layout, Status and motion (+3 more)

### Community 86 - "notes_backup.spec.ts"
Cohesion: 0.10
Nodes (24): change(), created(), data(), exported(), fillRealm(), historyCount(), LOOSE, NOW (+16 more)

### Community 89 - "judgements.spec.ts"
Cohesion: 0.26
Nodes (10): Asked, askedOf(), idOf(), judgementWatch(), asking(), broken, realm(), setup() (+2 more)

### Community 90 - "calendar_days.ts"
Cohesion: 0.31
Nodes (16): addDays(), addMonths(), CALENDAR_MODES, CalendarMode, dayOfNumber(), daysFrom(), monthStartOf(), monthWeeksOf() (+8 more)

### Community 91 - "quest_detail.tsx"
Cohesion: 0.06
Nodes (56): dayAndTime(), NoteAttachment(), checkTally(), DEFAULT_RECIPE_DETAIL, isRecipeDetail(), progressOf(), RECIPE_DETAILS, recipeStatus (+48 more)

### Community 92 - "vitest"
Cohesion: 0.02
Nodes (175): App(), moodOf(), open(), tabOf(), useHour(), BOARD, FIRST, open() (+167 more)

### Community 93 - "settings_api.ts"
Cohesion: 0.15
Nodes (23): cleanHomeNav(), cleanSettings(), DEFAULT_SETTINGS, HOME_GROUPS, homeNavOf(), isFolds(), isHomeNav(), isLastProject() (+15 more)

### Community 94 - "Designs tab"
Cohesion: 0.08
Nodes (25): How you judge, How you label a finding, On a quest, What you answer without a quest, What you look at, outcome(), version(), sources() (+17 more)

### Community 95 - "tasks_controller.ts"
Cohesion: 0.03
Nodes (157): codexOperations(), CodexRefusal, readable(), The review points, Global constraints, Guild helpers on tasks: implementation plan, Review focus, Task 1: The helper list and the record field (+149 more)

### Community 96 - "Time and mana tracking: proposed design (Q01)"
Cohesion: 0.10
Nodes (18): Daily work time in a Realm, Earlier recorded time, Recording and recovery, Scope, Verification, Where the total appears, Acceptance checks, Capability map (+10 more)

### Community 97 - "Branch workflow completion — 5 November 2026"
Cohesion: 0.40
Nodes (4): Branch workflow completion — 5 November 2026, Completed behavior, Handoff and supported boundaries, Verification commands and actual output

### Community 98 - "projects_api.spec.ts"
Cohesion: 0.18
Nodes (8): ProjectsDeps, list(), logged, NOW, put(), putRecord(), read(), record()

### Community 100 - "ics.spec.ts"
Cohesion: 0.10
Nodes (30): ownUidOf(), changeIn(), dateOf(), eventLines(), ICS_PRODID, IcsExportContext, icsOf(), localOf() (+22 more)

### Community 101 - "plan_board.ts"
Cohesion: 0.12
Nodes (33): BoardCard, BoardLane, boardOf(), countIn(), DONE_SHOWN, emptyColumns(), FOLD_ORDER, folded() (+25 more)

### Community 102 - "teacide_api.ts"
Cohesion: 0.14
Nodes (22): BrewSent, EvidenceInput, evidenceInputOf(), idOf(), plain(), setupOf(), TEACIDE_REFUSED_TOOLS, TeacideApi (+14 more)

### Community 103 - "Task Log"
Cohesion: 0.40
Nodes (4): 2026-11-03, 2026-11-05, 2026-11-06, Task Log

### Community 104 - "plan_view.ts"
Cohesion: 0.18
Nodes (26): snapshotOf(), minutesOf(), parentQuestsOf(), planRealmOf(), statusOf(), openQuestCount(), bulkOpOf(), filtersOf() (+18 more)

### Community 105 - "Gaps"
Cohesion: 0.18
Nodes (11): G10. Smaller ones, G1. Work outside Claude Code counts nothing, G2. A gap over the limit counts zero, not the limit, G3. A long tool call counts zero, G4. Time sticks to Elsewhere after a quick question, G5. Parallel sessions add up, G6. Errands count on the quest, G7. A session that ends abruptly loses its unsaved minutes (+3 more)

### Community 107 - "ref_claude_code"
Cohesion: 0.06
Nodes (83): chronicleOf(), dayBefore(), dayTimeOf(), hasTimeIn(), hasTimeThisWeek(), lineOf(), minutesIn(), minutesOf() (+75 more)

### Community 108 - "list_detail.tsx"
Cohesion: 0.24
Nodes (11): DetailEscape, escapeInDetails(), focusTitle(), isHeld(), isTextField(), ListDetail(), ListDetailLayout, ListDetailMode (+3 more)

### Community 109 - "Roadmap: the outside review, checked against the code"
Cohesion: 0.17
Nodes (9): 1. The board: Backlog, In progress, Blocked, Done, 2. Recoverable tasks, 3. Checkpoints in place of the handoff note, Plan: the board, recoverable tasks and checkpoints, Later, Next: smarter filing, Not planned, Roadmap: the outside review, checked against the code (+1 more)

### Community 110 - "version_rail.tsx"
Cohesion: 0.33
Nodes (8): Badge(), badgeOf(), Props, Row(), VersionMenu(), VersionRail(), DesignsView, VersionRow

### Community 111 - "brewquest_api.ts"
Cohesion: 0.09
Nodes (36): checkPath(), askOf(), BREW_REFUSED_TOOLS, BREW_RUN, BrewquestApi, BrewquestDeps, realmQuestsOf(), SAID (+28 more)

### Community 112 - "brew_reply.ts"
Cohesion: 0.06
Nodes (57): BRIEF_LIMITS, BriefInput, briefOf(), clip(), CONTEXT_FILES, DRAFT_BLOCK, EXAMPLE, fenced() (+49 more)

### Community 113 - "Part A: the mod"
Cohesion: 0.13
Nodes (15): Global constraints, Part A: the mod, Part B: the app, Review focus, Task 10: the window's frame, Task 11: Home and Quests, read-only, Task 12: seen working, Task 1: the file seam (+7 more)

### Community 114 - ".line-check-NZS8Gw/tsconfig.json"
Cohesion: 0.50
Nodes (3): extends, include, ../tsconfig.json

### Community 115 - "Helper policies"
Cohesion: 0.10
Nodes (20): timed(), report(), Boundaries, Commands and tools, Helpers and companion skills, Queue-tea in Codex, Standalone setup for CLI, desktop or IDE, Start from Queue-tea (+12 more)

### Community 116 - "mana_api.ts"
Cohesion: 0.21
Nodes (18): Task 3: session files, optionsIn(), readSessions(), readTerminal(), removeSessionFile(), TERMINAL_LINE, writeSessionFile(), SessionFile (+10 more)

### Community 117 - "view_store.ts"
Cohesion: 0.07
Nodes (28): allowanceAtom, bandAtom, bandQueueAtom, blockingAtom, budgetAtom, busyAtom, canContinueAtom, checkedAtom (+20 more)

### Community 118 - "engine_api.ts"
Cohesion: 0.08
Nodes (38): items(), named(), Change, changeEntry(), changeQuests(), dropQuest(), withoutQuest(), withoutReview() (+30 more)

### Community 119 - "brew_lessons.ts"
Cohesion: 0.15
Nodes (22): keepOutcome(), OutcomeDeps, outcomesFolder(), pathOf(), readOutcomes(), FIELDS, isCount(), keptOf() (+14 more)

### Community 120 - "server.spec.ts"
Cohesion: 0.14
Nodes (20): codexSkills(), companionSkills(), files, helperBody(), helperDefinition(), helperInstructions(), skill(), skills (+12 more)

### Community 121 - "designs.e2e.ts"
Cohesion: 0.17
Nodes (12): APP, CHART, designFile(), errors, json(), layerOn(), onDisk(), PAIR (+4 more)

### Community 122 - "Dialog"
Cohesion: 0.04
Nodes (98): SheetView(), DEFAULT_LOG_PATH, TOAST_ACTION_MS, TOAST_MS, Dialog(), Props, Deciding(), Going() (+90 more)

### Community 123 - "Queue-tea, the workspace app"
Cohesion: 0.33
Nodes (6): Branch review and merge, Check it, Flavors, Install it, Queue-tea, the workspace app, Run it

### Community 124 - "library_api.ts"
Cohesion: 0.21
Nodes (19): bookOf(), isPageCount(), LibraryApi, LibraryDeps, pageIn(), addBook(), changed(), emptyLibrary() (+11 more)

### Community 125 - "Host"
Cohesion: 0.09
Nodes (48): loadCodexContext(), File Structure, Task 8: The task flow, Already built, 4.1 Home, What each screen reads from existing data, addRow(), capital() (+40 more)

### Community 126 - "Calendar"
Cohesion: 0.11
Nodes (17): Acceptance checks, Architecture, Calendar, Decisions, Fields and their checks, Acceptance checks, Architecture, Calendar import and export with ICS (+9 more)

### Community 127 - "plan_filters.tsx"
Cohesion: 0.21
Nodes (16): filterCount(), isChanged(), removeView(), sameFilters(), sameName(), saveView(), state, updateView() (+8 more)

### Community 128 - "4. Screens"
Cohesion: 0.06
Nodes (34): options(), 1. Summary, 2.1 Chosen: "Jade Peaks", 2.2 The game layer, 2.3 Not chosen: "Tea House" (chosen 2026-10-27, replaced 2026-10-28), 2.4 Not chosen: "Neon Lab", 2.5 Not chosen: the other dragon directions (28 Oct), 2. Visual direction (+26 more)

### Community 129 - "concile_report.ts"
Cohesion: 0.21
Nodes (9): CHOICES, clip(), ConcileChoice, ConcileDecision, DECISION_LIMITS, decisionOf(), isPath(), parsed() (+1 more)

### Community 130 - "Design"
Cohesion: 0.11
Nodes (17): Acceptance criteria, Bulk edits, Design, For developers, Goal, How it works, Keys and focus, Limits (+9 more)

### Community 131 - "A task's life"
Cohesion: 0.22
Nodes (9): A task's life, Codex in place of Claude Code, Coming back later, Features, Filing a task, Finishing a task, Parallel quests and branches, Putting a task back (+1 more)

### Community 132 - "game.ts"
Cohesion: 0.15
Nodes (23): actualOf(), countBadge(), dayOf(), gameOf(), hourOf(), levelOf(), nextDay(), runsOf() (+15 more)

### Community 133 - "designs_page.tsx"
Cohesion: 0.10
Nodes (41): useWindowWidth(), colourError(), Drafted, draftOf(), labelError(), lineOf(), Names, NextErrors (+33 more)

### Community 134 - "records.ts"
Cohesion: 0.07
Nodes (30): host, log, Plan, real, store, Budget, Envelope, Evidence (+22 more)

### Community 135 - "audit_brief.ts"
Cohesion: 0.20
Nodes (16): AUDIT_BRIEF_LIMITS, AuditBriefInput, auditBriefOf(), evidenceLabel(), findingLimitOf(), heldOf(), inTag(), lookAgainOf() (+8 more)

### Community 136 - "ref_node_child_process"
Cohesion: 0.07
Nodes (39): esbuild, writeBundle(), Deps, setup(), updateService(), majorOf(), setup(), updateWatch() (+31 more)

### Community 137 - "Queue-tea"
Cohesion: 0.25
Nodes (8): Commands, Develop, Helpers, Install, License, Queue-tea, Settings, What it does

### Community 138 - "BrewQuest: from a note to quests"
Cohesion: 0.20
Nodes (10): BrewQuest: from a note to quests, Filing, Learning from your reviews, Limits, Q09's child quests, The review, What it reads, What main checks before you see it (+2 more)

### Community 139 - "opening_api.ts"
Cohesion: 0.24
Nodes (13): canWrite(), installCommand(), openedFromUrl(), OpeningDeps, commandFileIn(), findCommand(), isOurs(), needsPath() (+5 more)

### Community 140 - "The Academy: entry, states and action rules"
Cohesion: 0.13
Nodes (15): 1. Where it lives, 2. The screen, 3. States, 4. Action rules, 5. Keys and focus, 6. Out of scope here, Comparisons, Evidence (+7 more)

### Community 141 - "notes_backup.e2e.ts"
Cohesion: 0.22
Nodes (4): APP, errors, EXPORTED, PNG

### Community 142 - "The recipe panel"
Cohesion: 0.13
Nodes (15): Depths (Q07.4), Done and left, Keys and screen readers, Open questions, Options, Tea-DD profile, The depth Rohan picks (Q07.7), The recipe panel (+7 more)

### Community 143 - "plan_calendar.tsx"
Cohesion: 0.07
Nodes (39): Answer, todayIn(), countsIn(), eventItemOf(), itemsOf(), realmOf(), Props, Realm (+31 more)

### Community 144 - "Tea-cide — Human-Centric Design & Decision Intelligence Helper"
Cohesion: 0.11
Nodes (18): 10. Structured Audit Findings, 11. Queue-Tea UI Integration, 12. BrewQuest Integration, 13. Tea-DD Integration, 14. Independent Reviewer Context, 15. Realm-Specific Memory and Audit History, 17. Performance and Resource Management, 18. Safety and Execution Boundaries (+10 more)

### Community 145 - "Tea-concile"
Cohesion: 0.22
Nodes (8): 1. Find the merge, 2. Read both intents before editing, 3. Resolve by kind, 4. Find what git didn't flag, 5. Hand it back, Common mistakes, Report, Tea-concile

### Community 146 - "Queue-tea architecture"
Cohesion: 0.11
Nodes (19): chronicle(), game(), AppError, 1. The shape of the mod, 2. Rules, 3. The layers, in a picture, 4. Pressing Start, step by step, 6. The app: frontend, backend and storage (+11 more)

### Community 147 - "Architecture"
Cohesion: 0.06
Nodes (35): claude(), pen.dev and the other local tools, Screens to compare, Tea-cide workspace: design record, The rebuild: Tea-cide's panel and sheet on a quest (Q13.14 to Q13.18), What the page takes from them, Where the designs came from, Where the page differs, and why (+27 more)

### Community 148 - "designs.spec.tsx"
Cohesion: 0.17
Nodes (8): designsOf(), ok(), open(), readEach(), ready(), scene(), versionOf(), AUTOSAVE_MS

### Community 149 - "first_window.e2e.ts"
Cohesion: 0.32
Nodes (5): APP, FIRST, record(), recordFile(), replaceRecord()

### Community 150 - "main.tsx"
Cohesion: 0.29
Nodes (3): workspace, @fontsource/marcellus, @fontsource/nunito-sans

### Community 151 - "plan_pane.e2e.ts"
Cohesion: 0.11
Nodes (13): Drafting a version for the Designs tab, How you work, The findings block, What you don't do, What you report, width(), APP, SAGAS (+5 more)

### Community 152 - "The quests"
Cohesion: 0.07
Nodes (29): Audits without a quest, Decisions, Filing these quests in Queue-tea, How it works, Limits, On a quest, Q13.10 Regression audits with before and after, Q13.11 Competitive review against products Rohan picks (+21 more)

### Community 153 - "menu_button.tsx"
Cohesion: 0.20
Nodes (13): MENU_EDGE_PX, MENU_GAP_PX, useDismiss(), Box, lift(), MenuButton(), MenuChoice, MenuItem (+5 more)

### Community 154 - "daily_notes.e2e.ts"
Cohesion: 0.40
Nodes (5): APP, at, errors, fileTitled(), notesDir()

### Community 155 - "shell.e2e.ts"
Cohesion: 0.05
Nodes (28): brewQuestDrafts(), brewQuestIsMissing(), line(), plantBrewQuest(), APP, errors, Filed, noteFiles() (+20 more)

### Community 156 - "guild.e2e.ts"
Cohesion: 0.40
Nodes (3): APP, event(), plantClaude()

### Community 157 - "Repository Rules"
Cohesion: 0.40
Nodes (4): Forms, Repository Rules, Visual artifacts, Writing code

### Community 158 - "Q04.1 What's open"
Cohesion: 0.50
Nodes (4): Current, Q04.1 What's open, Queued, Removed

### Community 159 - "finding_detail.tsx"
Cohesion: 0.21
Nodes (14): choicesOf(), shotsOf(), DECISION_ORDER, FindingDetail(), List(), Part(), Props, FindingList() (+6 more)

### Community 160 - "agents/brewquest.md"
Cohesion: 0.50
Nodes (3): Before you draft, How you draft, What you answer

### Community 161 - "inspector.tsx"
Cohesion: 0.21
Nodes (12): numberError(), TextEdit(), Inspector(), InspectorProps, number(), Small(), WEIGHTS, LayerView() (+4 more)

### Community 162 - "teach_store.ts"
Cohesion: 0.14
Nodes (21): Change, Entry, Index, isIndex(), isKind(), isObject(), KINDS, openTeachStore() (+13 more)

### Community 163 - "teach_error.ts"
Cohesion: 0.12
Nodes (33): Composition and trust boundaries, The synthetic loop (TCH-04), Experiment, Receipt, fail(), Result, EvaluatorGateway, EvidenceRepo (+25 more)

### Community 166 - "emptyRecord"
Cohesion: 0.04
Nodes (48): APP, Box, Account, plantGh(), statusOf(), APP, dayBefore(), fileOf() (+40 more)

### Community 167 - "Guild helpers on tasks"
Cohesion: 0.20
Nodes (9): Acceptance criteria, Decisions, Errors, Guild helpers on tasks, How Claude uses them (the mod), Out of scope, Tests, Where Rohan chooses (+1 more)

### Community 168 - "list_detail.e2e.ts"
Cohesion: 0.14
Nodes (7): APP, DETAIL_PARTS, isFocusInDetails(), openByKeys(), PAGES, TASKS, DETAIL_FLOATS_BELOW

### Community 171 - "Home dashboard and quest navigation (Q06)"
Cohesion: 0.15
Nodes (13): Acceptance criteria, Design, Goal, Home dashboard and quest navigation (Q06), Keys, Limits, Narrow window, One layout, shared with Quests (+5 more)

### Community 176 - "Part 2: edits"
Cohesion: 0.25
Nodes (8): Edit, Part 2: edits, Review focus, Task 1: the engine's three additions, Task 3: edits in the window, Task 4: the forms, Task 5: the board and the detail pane, Task 6: seen working

### Community 178 - "Time and mana tracking: audit (Q01.1)"
Cohesion: 0.25
Nodes (8): 2. Codex time, 3. Activity steps, 4. The time budget, Checking the record, Time and mana tracking: audit (Q01.1), What each child quest starts from, What is measured, Where it is kept

### Community 181 - "Scoped storage (TCH-05)"
Cohesion: 0.15
Nodes (15): add(), pending(), Activation, recovery and native release, Bounds, Damage and other Realms, Decisions and ownership, Experiment, bounds and decision, First pilot and reviewer rubric (+7 more)

### Community 182 - "What Rohan sees"
Cohesion: 0.25
Nodes (8): Commands, Keys, The band above the prompt, The handoff card, The menu, The status line, The tea cup, What Rohan sees

### Community 183 - "ui.test.tsx"
Cohesion: 0.06
Nodes (22): HELP_COMMANDS, answerHost(), toBase64(), BAND, CLEAN, COMMAND, DEEP, DIRTY (+14 more)

### Community 184 - "The record"
Cohesion: 0.33
Nodes (6): Effort, The record, Time, What a task holds, Where, Writing it

### Community 185 - "app.tsx"
Cohesion: 0.04
Nodes (85): ContentProps, MORE_PAGES, SheetProps, TABS, ALL, hrefOf(), MOVED, Route (+77 more)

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

### Community 193 - "5. Defect Detection Categories"
Cohesion: 0.29
Nodes (7): 5. Defect Detection Categories, A. Visual Design, B. Interaction and Behavioral Design, C. Usability and Cognitive Experience, D. Product Design, E. Accessibility, F. Responsive and Adaptive Design

### Community 194 - "Git modes"
Cohesion: 0.50
Nodes (4): Git modes, How it works, What blocked Git before (Q02.1), What Branches already covers, and what's left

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
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1928 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `vitest` to `meeting_notes.ts`, `concile_report.ts`, `scope.ts`, `brew_quest.tsx`, `designs_api.spec.ts`, `designs.ts`, `event_form.ts`, `game.ts`, `audit_brief.ts`, `ref_node_child_process`, `designs_page.tsx`, `teach_store.spec.ts`, `Spinner`, `taste_sheet.tsx`, `plan_calendar.tsx`, `start_api.ts`, `record_source.ts`, `main.ts`, `designs.spec.tsx`, `helper_card.tsx`, `recipe.ts`, `workspace_store.ts`, `vitest`, `menu_button.tsx`, `notes_api.ts`, `engine_api.ts`, `github_api.ts`, `branch_api.ts`, `realms_api.spec.ts`, `EngineApi`, `file`, `emptyRecord`, `design_files.ts`, `constants/constants.ts`, `constants/constants.ts`, `claude_code.ts`, `plan_pane.tsx`, `list_detail.spec.tsx`, `reply`, `space_api.spec.ts`, `app.tsx`, `helpers_api.spec.ts`, `tokens.spec.ts`, `brew_robot.tsx`, `plan_changes.ts`, `services/time.ts`, `bookmark_page.ts`, `audit_reply.ts`, `brew_note.ts`, `renderer/features/notes/domain/note_canvas.ts`, `package.json`, `plan_rules.spec.ts`, `design_editor.tsx`, `activity.ts`, `notes_backup.spec.ts`, `judgements.spec.ts`, `calendar_days.ts`, `quest_detail.tsx`, `projects_api.spec.ts`, `ics.spec.ts`, `plan_board.ts`, `ref_claude_code`, `brewquest_api.ts`, `brew_reply.ts`, `engine_api.ts`, `brew_lessons.ts`, `server.spec.ts`, `Dialog`, `library_api.ts`, `plan_filters.tsx`?**
  _High betweenness centrality (0.113) - this node is a cross-community bridge._
- **What connects `../tsconfig.json`, `RFC-5545`, `RFC-5545` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `meeting_notes.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.07319347319347319 - nodes in this community are weakly interconnected._
- **Why does `Tea-cide — Human-Centric Design & Decision Intelligence Helper` connect `Tea-cide — Human-Centric Design & Decision Intelligence Helper` to `5. Defect Detection Categories`, `19. Implementation Strategy`, `8. Audit Modes`, `16. Example Evaluation Scenarios`, `7. Human Perspective Simulation`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **Should `scope.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10584415584415584 - nodes in this community are weakly interconnected._
- **Why does `The recipe panel` connect `The recipe panel` to `workspace-app.md`, `quest_detail.tsx`, `recipe.ts`?**
  _High betweenness centrality (0.027) - this node is a cross-community bridge._
- **Should `brew_quest.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.09090909090909091 - nodes in this community are weakly interconnected._