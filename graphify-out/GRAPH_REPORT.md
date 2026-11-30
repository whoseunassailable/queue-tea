# Graph Report - fix-helper-orchestration  (2026-11-27)

## Corpus Check
- 785 files · ~873,490 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 17 file(s) not represented in the graph (top: .css 9, (none) 4, .pen 4)

## Summary
- 5510 nodes · 19395 edges · 175 communities (169 shown, 6 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 920 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `f442dc96`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- meeting_notes.ts
- ref_types
- Refusal
- brew_quest.tsx
- designs_api.spec.ts
- new_quest_sheet.tsx
- vitest
- queue_controller.ts
- checkpoints.ts
- register.tsx
- project_views.ts
- note_workspace.tsx
- Spinner
- Using Notes
- Queue-tea: design
- ui.test.tsx
- space_source.ts
- checkpoints.ts
- main.ts
- version.test.mjs
- concile_report.ts
- home_page.tsx
- recipe.ts
- designs.ts
- vitest
- notes_api.ts
- Part 3: setting out and coming back
- ref_types
- ref_claude_code
- calendar_items.ts
- Tea-concile
- game.ts
- branch_api.ts
- meeting_notes.spec.tsx
- palette.ts
- t
- record_source.ts
- Task 3: Entities and pure rules
- calendar_api.ts
- chronicle.ts
- menu_frame.tsx
- notes.ts
- constants/constants.ts
- devDependencies
- claude_code.ts
- commit_guard.ts
- families.ts
- compilerOptions
- Notes: the knowledge graph view
- plan.ts
- Notes
- feedback.e2e.ts
- branch_workflow.e2e.ts
- space_api.spec.ts
- hoard_page.tsx
- 4. Screens
- file
- server.ts
- brewquest_api.spec.ts
- band_host.tsx
- brewquest_api.ts
- plan_changes.ts
- Queue-tea: panel redesign
- ref_types
- messages.ts
- Queue-tea: workspace app UI design
- filing_controller.ts
- File Structure
- commit-chai-n.md
- note_graph_view.tsx
- Guild helpers on tasks
- design_forms.ts
- renderer/features/notes/domain/note_canvas.ts
- codex_source.ts
- package.json
- chai-pter.md
- ics_import.ts
- engine_api.ts
- plan_rules.spec.ts
- design_editor.tsx
- tea-dd.md
- claude
- scripts
- Branch workflow in Queue-tea
- tsconfig.json
- install_app.sh
- notes_backup.spec.ts
- services/helpers.ts
- calendar_days.ts
- domain/format.ts
- ref_node_child_process
- settings_api.ts
- Designs tab
- tasks_controller.ts
- Time and mana tracking: proposed design (Q01)
- Branch workflow completion — 5 November 2026
- library_page.tsx
- release_guard.d.mts
- ics.spec.ts
- plan_board.ts
- concile_brief.ts
- Task Log
- shell.e2e.ts
- Gaps
- workspace-app.md
- Shared Types (Task 1 writes them; every task uses them)
- session_rules.ts
- spec.md
- designs_api.ts
- edits.e2e.ts
- brew_reply.ts
- Part A: the mod
- .line-check-NZS8Gw/tsconfig.json
- What Rohan sees
- scope.ts
- view_store.ts
- calendar_page.tsx
- brew_lessons.ts
- main
- designs.e2e.ts
- emptyRecord
- Queue-tea, the workspace app
- library_api.ts
- brew_draft.ts
- Calendar
- plan_filters.tsx
- ranking.ts
- Helper policies
- Design
- plan_rules.spec.ts
- designs.spec.tsx
- first_window.e2e.ts
- helper_reports.ts
- brew_brief.ts
- Merge-check dependency setup
- designs.ts
- opening_api.ts
- designs_page.tsx
- start_task.ts
- The recipe panel
- UI refinement
- plan_pane.tsx
- app_menu.ts
- Queue-tea architecture
- Architecture
- file_task.ts
- Meetings
- Scene
- ref_node_path
- Guild helpers on tasks
- dependency_setup.ts
- brew_drafts.ts
- notes.e2e.ts
- A task's life
- GitState
- app_menu.spec.ts
- Part 2: edits
- agents/brewquest.md
- Repository Rules
- Time and mana tracking: audit (Q01.1)
- inspector.tsx
- Queue-tea: workspace app
- agents/tea-concile.md
- main.tsx
- claude_host.ts
- The record
- Part 4: the rest of the screens
- overrides
- NoteMode
- Queue-tea
- file_task.ts
- app.tsx

## God Nodes (most connected - your core abstractions)
1. `vitest` - 156 edges
2. `t` - 153 edges
3. `Refusal` - 136 edges
4. `emptyRecord()` - 105 edges
5. `preact` - 90 edges
6. `EngineApi` - 88 edges
7. `reply()` - 87 edges
8. `Reply` - 80 edges
9. `fakeEngine()` - 73 edges
10. `ask()` - 72 edges

## Surprising Connections (you probably didn't know these)
- `Writing code` --references--> `main()`  [INFERRED]
  CLAUDE.md → app/main/codex.ts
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

## Communities (175 total, 6 thin omitted)

### Community 0 - "meeting_notes.ts"
Cohesion: 0.07
Nodes (57): meetingOf(), MEETING, jsonOr(), meetingLines(), NoteFile, noteText(), OWNED, parseNote() (+49 more)

### Community 1 - "ref_types"
Cohesion: 0.08
Nodes (28): Task 10: The panel, the band, the status line and the commands, Proposed, Block, withBlock(), AddResult, BlockResult, blockTaskUseCase(), Deps (+20 more)

### Community 2 - "Refusal"
Cohesion: 0.11
Nodes (53): inGameWords(), Refusal, activeTask(), goBack(), lastNoteAt(), putBackNow(), putBackQuest(), finishQuest() (+45 more)

### Community 3 - "brew_quest.tsx"
Cohesion: 0.12
Nodes (39): countOf(), criteriaError(), criteriaOf(), errorsOf(), Filed, filedIn(), filedKeysOf(), hasErrors() (+31 more)

### Community 4 - "designs_api.spec.ts"
Cohesion: 0.11
Nodes (16): COMMENTS, data(), git(), gitEnv, json(), NOW, onDisk(), PAIR (+8 more)

### Community 5 - "new_quest_sheet.tsx"
Cohesion: 0.07
Nodes (58): SheetView(), DEFAULT_LOG_PATH, Field(), FieldProps, Group(), Pick(), Tick(), NextVersionSheet() (+50 more)

### Community 6 - "vitest"
Cohesion: 0.02
Nodes (155): App(), open(), BOARD, FIRST, open(), SAGA, SECOND, click() (+147 more)

### Community 7 - "queue_controller.ts"
Cohesion: 0.09
Nodes (60): Features, The eight items, Task 10: `tasks`: the queue side, Task 11: `tasks`: the task's own cycle, markFor(), KEYS, moveTaskUseCase(), setPriorityUseCase() (+52 more)

### Community 8 - "checkpoints.ts"
Cohesion: 0.11
Nodes (30): The review points, How Claude uses them (the mod), criteriaSetsOf(), CODEX_RULES(), FIRST_MESSAGE_LABELS, cardNote, HandoffSection, handoffSections() (+22 more)

### Community 9 - "register.tsx"
Cohesion: 0.06
Nodes (100): live(), The core and the app, Review Focus, Task 0: A clean start (Rohan runs these), Task 12: `app/`, and the end of the flat files, Task 13: Docs, then the real thing, Task 1: Pin what the tests don't cover yet, Task 4: The core (+92 more)

### Community 10 - "project_views.ts"
Cohesion: 0.18
Nodes (16): activeOf(), BRANCH_ORDER, criteriaByParentOf(), difficultyOf(), minutesOf(), parentLine(), questOf(), rowOf() (+8 more)

### Community 11 - "note_workspace.tsx"
Cohesion: 0.07
Nodes (47): bookmarkOf(), ENTITIES, textOf(), NOTE_AUTOSAVE_MS, NOTE_PICKER_QUEST_ROWS, NOTE_PICKER_ROWS, AttachmentInput(), bytesOf() (+39 more)

### Community 12 - "Spinner"
Cohesion: 0.08
Nodes (49): Dialog(), accountsIn(), hasAccounts(), isGone(), isKnown(), needsAnswer(), NO_ACCOUNT, pickedOf() (+41 more)

### Community 13 - "Using Notes"
Cohesion: 0.14
Nodes (12): Files and shortcuts, Find a note in a large realm, From a rough idea to a saga, Organize and connect, Save and recover, Using Notes, Goal and limits, List behavior (+4 more)

### Community 14 - "Queue-tea: design"
Cohesion: 0.11
Nodes (18): Errands, Helpers, Not included, Priority and difficulty, Queue-tea: design, Settings, Test profiles, Testing (+10 more)

### Community 15 - "ui.test.tsx"
Cohesion: 0.06
Nodes (20): HELP_COMMANDS, BAND, CLEAN, COMMAND, DEEP, DIRTY, ENTRIES, FILE (+12 more)

### Community 16 - "space_source.ts"
Cohesion: 0.13
Nodes (42): clearAfterMerge(), freeFolderSpace(), readFolderSpace(), removeTaskFolder(), ancestor(), gitIn(), graphOf(), headsOf() (+34 more)

### Community 17 - "checkpoints.ts"
Cohesion: 0.25
Nodes (21): Task 8: The task flow, What each screen reads from existing data, commitsBetween(), diffSince(), git(), lastCommit(), listBranches(), makeBranch() (+13 more)

### Community 18 - "main.ts"
Cohesion: 0.04
Nodes (61): BUSY_PROBE, COPY_LIMIT, FORBIDDEN_GIT, GH_CODE_WAIT_MS, GH_LOGIN_WAIT_MS, GH_PATHS, LOG_FILE, RESTART_FILE (+53 more)

### Community 19 - "version.test.mjs"
Cohesion: 0.08
Nodes (34): env, run, server, Task 2: The layer check, checkLayers(), CLAUDE_MAY(), cyclesIn(), edgeProblem() (+26 more)

### Community 20 - "concile_report.ts"
Cohesion: 0.21
Nodes (9): CHOICES, clip(), ConcileChoice, ConcileDecision, DECISION_LIMITS, decisionOf(), isPath(), parsed() (+1 more)

### Community 21 - "home_page.tsx"
Cohesion: 0.04
Nodes (128): GROWS_AT, Dragon(), GoldReward(), PriorityTag(), XpReward(), useWindowKeys(), allItemsOf(), canStartRow() (+120 more)

### Community 22 - "recipe.ts"
Cohesion: 0.12
Nodes (28): AT, step(), cleanLine(), currentStage(), fromCheckpoint(), fromHandoff(), FromNote, hasNote() (+20 more)

### Community 23 - "designs.ts"
Cohesion: 0.16
Nodes (21): DESIGNS, folders, approvalOf(), checkScene(), isComment(), isNumberIn(), isObject(), isText() (+13 more)

### Community 24 - "vitest"
Cohesion: 0.04
Nodes (58): APP, errors, log, WATCH_SETTLE_MS, createLogger(), stackOf(), attempt(), isForbiddenGit() (+50 more)

### Community 25 - "notes_api.ts"
Cohesion: 0.05
Nodes (81): noteFileResponse(), Asked, askedOf(), Change, changeOf(), folderNameOf(), linesOf(), LINK_KINDS (+73 more)

### Community 26 - "Part 3: setting out and coming back"
Cohesion: 0.11
Nodes (19): After the first install, Part 3: setting out and coming back, Part 5: an app you can install, Review focus, Review focus, Review focus, Stage A: the quest in hand, in full, Stage B: the ways in (+11 more)

### Community 27 - "ref_types"
Cohesion: 0.08
Nodes (52): 5. Features, shared resources and the core, Shared resources, After this plan, Feature-first restructure Implementation Plan, Global Constraints, Task 5: The shared resources' data and controllers, File Structure, Task 9: Keeping usage down (+44 more)

### Community 28 - "ref_claude_code"
Cohesion: 0.05
Nodes (51): View, sendToCodexUseCase(), finishBackgroundStep(), finishNotified(), notifiedEnds(), waitingFor(), beginActivity(), finishNotifiedActivity() (+43 more)

### Community 29 - "calendar_items.ts"
Cohesion: 0.09
Nodes (43): CALENDAR_HOUR_PX, CALENDAR_MONTH_ITEMS, CALENDAR_OPEN_HOUR, AGENDA_DAYS, CalendarItem, compare(), dueItemsOf(), DueState (+35 more)

### Community 30 - "Tea-concile"
Cohesion: 0.22
Nodes (8): 1. Find the merge, 2. Read both intents before editing, 3. Resolve by kind, 4. Find what git didn't flag, 5. Hand it back, Common mistakes, Report, Tea-concile

### Community 31 - "game.ts"
Cohesion: 0.19
Nodes (20): actualOf(), countBadge(), dayOf(), gameOf(), hourOf(), levelOf(), nextDay(), runsOf() (+12 more)

### Community 32 - "branch_api.ts"
Cohesion: 0.06
Nodes (92): abandonMerge(), BranchDeps, completeMerge(), freshReview(), messageOf(), openMergeFolder(), prepareMerge(), readBranch() (+84 more)

### Community 33 - "meeting_notes.spec.tsx"
Cohesion: 0.21
Nodes (11): field(), HERE, leave(), memoryNotes(), ok(), sheet(), SYNC, type() (+3 more)

### Community 34 - "palette.ts"
Cohesion: 0.13
Nodes (29): actions(), allQuests(), canRun(), creates(), entry(), filterPalette(), GO_TO, isStatus() (+21 more)

### Community 35 - "t"
Cohesion: 0.03
Nodes (132): Content(), Answer, ask(), EngineRead, useEngineRead(), Props, State, NoteAttachment() (+124 more)

### Community 36 - "record_source.ts"
Cohesion: 0.05
Nodes (68): p, onDisk(), loadCodexContext(), AS_OF_27_OCT, NOW, record(), log, game() (+60 more)

### Community 37 - "Task 3: Entities and pure rules"
Cohesion: 0.08
Nodes (35): Task 3: Entities and pure rules, Allowance, Band, Checkpoint, claude-code, CommandRun, CommitProposal, Difficulty (+27 more)

### Community 38 - "calendar_api.ts"
Cohesion: 0.08
Nodes (52): baseName(), CalendarApi, CalendarDeps, icsNameOf(), importItemsOf(), viewOf(), CalendarFile, calendarText() (+44 more)

### Community 39 - "chronicle.ts"
Cohesion: 0.22
Nodes (16): chronicleOf(), dayBefore(), dayTimeOf(), lineOf(), minutesOf(), RANK, totalOf(), winsIn() (+8 more)

### Community 40 - "menu_frame.tsx"
Cohesion: 0.15
Nodes (32): Task 7: Split the menu and the band in place, Task 8: `tea_cup`, `history`, `settings` and the Brew view, drawHelp(), HELP_KEYS, drawHome(), ENTRIES, pressMenu(), pressOpenApp() (+24 more)

### Community 41 - "notes.ts"
Cohesion: 0.05
Nodes (77): BREW_REACTION_MS, useWindowWidth(), BREW_MOODS, BrewActivity, brewLineOf(), BrewMood, brewMoodOf(), BrewReaction (+69 more)

### Community 42 - "constants/constants.ts"
Cohesion: 0.05
Nodes (39): ACTIVITY_REFRESH_MS, CALENDAR_CLOCK_MS, CALENDAR_IMPORT_ROWS, CANVAS_DRAG_PX, CANVAS_EXCERPT, CANVAS_FIT_PX, CANVAS_STEP_PX, CANVAS_ZOOM_MAX (+31 more)

### Community 43 - "devDependencies"
Cohesion: 0.10
Nodes (20): devDependencies, d3-force, electron, electron-builder, electron-vite, @fontsource/marcellus, @fontsource/nunito-sans, jsdom (+12 more)

### Community 44 - "claude_code.ts"
Cohesion: 0.13
Nodes (33): appleScriptText(), bringForwardArgv(), claudeLine(), codexLine(), codexOptions(), codexPasteLine(), FORWARD_FOUND, FORWARD_MISSING (+25 more)

### Community 45 - "commit_guard.ts"
Cohesion: 0.15
Nodes (15): GIT_OPTIONS_WITH_VALUE, isCommitOrPush(), isRefused(), lex(), Lexed, readParens(), REFUSED_GIT, RESERVED (+7 more)

### Community 46 - "families.ts"
Cohesion: 0.16
Nodes (32): entryOf(), viewOf(), readChoices(), 4.5 New task, and Add child task inline, checkPrompt(), checkTypedMessage(), TypedVerdict, FeatureFound (+24 more)

### Community 47 - "compilerOptions"
Cohesion: 0.12
Nodes (15): compilerOptions, isolatedModules, jsx, jsxImportSource, lib, module, moduleResolution, noEmit (+7 more)

### Community 48 - "Notes: the knowledge graph view"
Cohesion: 0.10
Nodes (19): Anti-goals, Approaches, Architecture, Clicking, Controls, Docs, Goals, Keys and screen readers (+11 more)

### Community 49 - "plan.ts"
Cohesion: 0.17
Nodes (27): ActSelect(), BulkBar(), Props, targetsOf(), BulkOp, bulkOpOf(), EFFORT_POINTS, filtersOf() (+19 more)

### Community 50 - "Notes"
Cohesion: 0.08
Nodes (26): Acceptance checks, Answered, Architecture, Attachment boundaries and design choice, Attachments, Behaviour, Bookmarks, Decisions (+18 more)

### Community 51 - "feedback.e2e.ts"
Cohesion: 0.08
Nodes (18): Account, plantGh(), statusOf(), APP, dayBefore(), fileOf(), records(), won() (+10 more)

### Community 52 - "branch_workflow.e2e.ts"
Cohesion: 0.33
Nodes (9): check(), commitSelected(), dialog(), merge(), mergeButton(), openReview(), prepare(), Acceptance criteria (+1 more)

### Community 53 - "space_api.spec.ts"
Cohesion: 0.08
Nodes (24): OutputSink, running, stopProcesses(), streamProcess(), addThree(), fill(), folderOf(), git() (+16 more)

### Community 54 - "hoard_page.tsx"
Cohesion: 0.13
Nodes (19): STAGE_SCALE, Coins(), EggArt(), Sky(), StageArt(), FIRST_LEVEL, STAGES, stageState() (+11 more)

### Community 55 - "4. Screens"
Cohesion: 0.11
Nodes (19): 4.0 The Tasks layout decision, 4.10 History (here: All projects, last week), 4.11 Usage & time, 4.12 Settings, 4.13 Guild Hall, formerly the Tea Room, 4.14 First run with no projects, 4.16 States across screens, 4.17 Narrow window and the command palette (+11 more)

### Community 56 - "file"
Cohesion: 0.03
Nodes (53): APP, change(), git(), onDisk(), run, stored(), APP, change() (+45 more)

### Community 57 - "server.ts"
Cohesion: 0.16
Nodes (20): codexSkills(), companionSkills(), files, helperBody(), helperDefinition(), helperInstructions(), skill(), skills (+12 more)

### Community 58 - "brewquest_api.spec.ts"
Cohesion: 0.08
Nodes (21): ProcessRequest, ProcessResult, answered(), DRAFT, GREP, INIT, line(), NOW (+13 more)

### Community 59 - "band_host.tsx"
Cohesion: 0.10
Nodes (27): MOOD_COLOR, MOOD_WORD, saveDocsPath(), drawDocsPathBand(), AIR, body(), Cup, CUP_COLUMNS (+19 more)

### Community 60 - "brewquest_api.ts"
Cohesion: 0.12
Nodes (25): askOf(), BREW_REFUSED_TOOLS, BREW_RUN, BrewquestApi, BrewquestDeps, realmQuestsOf(), SAID, CONTEXT_FILES (+17 more)

### Community 61 - "plan_changes.ts"
Cohesion: 0.10
Nodes (44): Applied, applyPlanChange(), bulk(), childQuest(), found(), linked(), mapIds(), moved() (+36 more)

### Community 62 - "Queue-tea: panel redesign"
Cohesion: 0.20
Nodes (9): plain(), Handoff card, Queue-tea: panel redesign, Shortcuts and palette, The images, described, The panel, top to bottom, What Rohan chose, What the panel can draw (this build's mod API) (+1 more)

### Community 63 - "ref_types"
Cohesion: 0.10
Nodes (35): add(), pending(), 1. The session's activity clock, FinishResult, finishTaskUseCase(), leaveCodexUseCase(), applyPending(), CHANGES (+27 more)

### Community 64 - "messages.ts"
Cohesion: 0.15
Nodes (10): BOOKMARK_AGENT, getOnce(), isPublicAddress(), lookupOf(), PRIVATE, PrivateHost, RANGES, readPage() (+2 more)

### Community 65 - "Queue-tea: workspace app UI design"
Cohesion: 0.13
Nodes (16): options(), 1. Summary, 2.1 Chosen: "Jade Peaks", 2.2 The game layer, 2.3 Not chosen: "Tea House" (chosen 2026-10-27, replaced 2026-10-28), 2.4 Not chosen: "Neon Lab", 2.5 Not chosen: the other dragon directions (28 Oct), 2. Visual direction (+8 more)

### Community 66 - "filing_controller.ts"
Cohesion: 0.06
Nodes (53): Audit: what the menu exposes of the engine, Order to fix them, Problems not on the list, Task 9: `conversation` and `message_check`, drawQuestion(), Ask, closeBand(), showBand() (+45 more)

### Community 67 - "File Structure"
Cohesion: 0.23
Nodes (13): addRow(), capital(), escapeCell(), HEAD, rowLine(), TABLE, writeDocsLog(), DocsRow (+5 more)

### Community 68 - "commit-chai-n.md"
Cohesion: 0.25
Nodes (7): Branch names, Commits, Merging and pulling, Pull requests, The findings block, The rule you never bend, What you report

### Community 69 - "note_graph_view.tsx"
Cohesion: 0.05
Nodes (78): failed(), GRAPH_CHARGE, GRAPH_GRAVITY, GRAPH_LINK_DISTANCE, GRAPH_PROGRESS_TICKS, GRAPH_THETA, GRAPH_TICKS, GRAPH_WARM_ALPHA (+70 more)

### Community 70 - "Guild helpers on tasks"
Cohesion: 0.17
Nodes (12): Boundaries, Commands and tools, Helpers and companion skills, Queue-tea in Codex, Standalone setup for CLI, desktop or IDE, Start from Queue-tea, Verification, Keeping usage down (+4 more)

### Community 71 - "design_forms.ts"
Cohesion: 0.18
Nodes (18): colourError(), Drafted, draftOf(), labelError(), lineOf(), NextErrors, NextField, NextForm (+10 more)

### Community 72 - "renderer/features/notes/domain/note_canvas.ts"
Cohesion: 0.08
Nodes (40): canvasOf(), edgeOf(), extrasOf(), isId(), isObject(), isPlace(), isSize(), isUnique() (+32 more)

### Community 73 - "codex_source.ts"
Cohesion: 0.10
Nodes (17): codexEvents, CodexObservation, commandOf(), parse(), Row, textOf(), cache, catalog (+9 more)

### Community 74 - "package.json"
Cohesion: 0.12
Nodes (15): author, description, license, main, name, private, productName, version (+7 more)

### Community 75 - "chai-pter.md"
Cohesion: 0.29
Nodes (6): Before you write, How you write, Keeping docs true, The findings block, What you don't do, What you report

### Community 76 - "ics_import.ts"
Cohesion: 0.11
Nodes (37): addDays(), appOf(), Clock, cut(), durationOf(), hashOf(), IcsRead, isRepeating() (+29 more)

### Community 77 - "engine_api.ts"
Cohesion: 0.05
Nodes (66): dayAndTime(), MEDALS, withoutReview(), stepLine(), checkTally(), DEFAULT_RECIPE_DETAIL, isRecipeDetail(), progressOf() (+58 more)

### Community 78 - "plan_rules.spec.ts"
Cohesion: 0.11
Nodes (31): Backlog, backlogOf(), dropBefore(), foldKey(), isSaga(), pointsOf(), rowsOf(), stepBefore() (+23 more)

### Community 79 - "design_editor.tsx"
Cohesion: 0.14
Nodes (36): AUTOSAVE_MS, Box, clamp(), copyWithIds(), DESIGN_FRAME, duplicateLayer(), Handle, handlesOf() (+28 more)

### Community 80 - "tea-dd.md"
Cohesion: 0.33
Nodes (5): How you work, Pick a test profile first, The findings block, What you never do, What you report

### Community 81 - "claude"
Cohesion: 0.14
Nodes (15): claude(), BrewQuest: from a note to quests, Filing, Learning from your reviews, Limits, Q09's child quests, The review, What it reads (+7 more)

### Community 82 - "scripts"
Cohesion: 0.15
Nodes (13): scripts, build, dev, e2e, e2e:packaged, install-app, package, package:stage (+5 more)

### Community 83 - "Branch workflow in Queue-tea"
Cohesion: 0.18
Nodes (11): Acceptance checks, Branch workflow in Queue-tea, Conflicts and recovery, Data and implementation boundaries, Implemented flow and validation, Keep the app update tied to integrated source, Screen layout, Status and motion (+3 more)

### Community 86 - "notes_backup.spec.ts"
Cohesion: 0.10
Nodes (24): change(), created(), data(), exported(), fillRealm(), historyCount(), LOOSE, NOW (+16 more)

### Community 89 - "services/helpers.ts"
Cohesion: 0.17
Nodes (19): HELPER_POLICIES, HelperRoute, Invocation, isQuickRoute(), namesHelper(), SKIPPED_AT, spawnDecision, addRun() (+11 more)

### Community 90 - "calendar_days.ts"
Cohesion: 0.39
Nodes (13): addDays(), addMonths(), dayOfNumber(), daysFrom(), monthStartOf(), monthWeeksOf(), numberOf(), rangeOf() (+5 more)

### Community 91 - "domain/format.ts"
Cohesion: 0.13
Nodes (34): clockTime(), dayName(), dayOf(), isClaudeOut(), manaLeft(), refillTime(), NOW, weekdayIndex() (+26 more)

### Community 92 - "ref_node_child_process"
Cohesion: 0.07
Nodes (38): esbuild, writeBundle(), run, Deps, setup(), updateService(), majorOf(), setup() (+30 more)

### Community 93 - "settings_api.ts"
Cohesion: 0.06
Nodes (48): GithubApi, GithubDeps, Login, login(), accountsOf(), codeOf(), GhAccount, gitProtocolOf() (+40 more)

### Community 94 - "Designs tab"
Cohesion: 0.17
Nodes (12): version(), Acceptance checks, Architecture, Behaviour, Decisions, Designs tab, Implemented, Screens (+4 more)

### Community 95 - "tasks_controller.ts"
Cohesion: 0.04
Nodes (91): codexOperations(), CodexRefusal, readable(), Global constraints, Guild helpers on tasks: implementation plan, Review focus, Task 4: The turn's instruction and the first message, Task 5: Noting helper runs and the reminder at done (+83 more)

### Community 96 - "Time and mana tracking: proposed design (Q01)"
Cohesion: 0.10
Nodes (18): Daily work time in a Realm, Earlier recorded time, Recording and recovery, Scope, Verification, Where the total appears, Acceptance checks, Capability map (+10 more)

### Community 97 - "Branch workflow completion — 5 November 2026"
Cohesion: 0.40
Nodes (4): Branch workflow completion — 5 November 2026, Completed behavior, Handoff and supported boundaries, Verification commands and actual output

### Community 98 - "library_page.tsx"
Cohesion: 0.20
Nodes (18): BookErrors, BookField, BookForm, bookOf(), EMPTY_BOOK, pageError(), FORM, startError() (+10 more)

### Community 100 - "ics.spec.ts"
Cohesion: 0.10
Nodes (30): ownUidOf(), changeIn(), dateOf(), eventLines(), ICS_PRODID, IcsExportContext, icsOf(), localOf() (+22 more)

### Community 101 - "plan_board.ts"
Cohesion: 0.14
Nodes (25): BoardCard, BoardLane, boardOf(), countIn(), DONE_SHOWN, emptyColumns(), laneOf(), Move (+17 more)

### Community 102 - "concile_brief.ts"
Cohesion: 0.17
Nodes (15): checkPath(), HelpersApi, HelpersDeps, concileSides(), clip(), CONCILE_HELPER, CONCILE_LIMITS, CONCILE_ONLY (+7 more)

### Community 103 - "Task Log"
Cohesion: 0.40
Nodes (4): 2026-11-03, 2026-11-05, 2026-11-06, Task Log

### Community 104 - "shell.e2e.ts"
Cohesion: 0.22
Nodes (4): APP, expectStripClear(), stored(), titleStrip()

### Community 105 - "Gaps"
Cohesion: 0.18
Nodes (11): G10. Smaller ones, G1. Work outside Claude Code counts nothing, G2. A gap over the limit counts zero, not the limit, G3. A long tool call counts zero, G4. Time sticks to Elsewhere after a quick question, G5. Parallel sessions add up, G6. Errands count on the quest, G7. A session that ends abruptly loses its unsaved minutes (+3 more)

### Community 106 - "workspace-app.md"
Cohesion: 0.19
Nodes (5): Git modes, How it works, What blocked Git before (Q02.1), What Branches already covers, and what's left, Parallel quests: implementation decisions

### Community 107 - "Shared Types (Task 1 writes them; every task uses them)"
Cohesion: 0.16
Nodes (15): Read, held(), hold(), Shared Types (Task 1 writes them; every task uses them), Task 11: Live try, move and install, Task 1: Scaffold, contract and queue order, Task 2: The record, Task 3: Reading git and making branches (+7 more)

### Community 108 - "session_rules.ts"
Cohesion: 0.22
Nodes (17): Task 3: session files, readSessions(), readTerminal(), removeSessionFile(), TERMINAL_LINE, writeSessionFile(), SessionFile, HEARTBEAT_MS (+9 more)

### Community 109 - "spec.md"
Cohesion: 0.17
Nodes (9): 1. The board: Backlog, In progress, Blocked, Done, 2. Recoverable tasks, 3. Checkpoints in place of the handoff note, Plan: the board, recoverable tasks and checkpoints, Later, Next: smarter filing, Not planned, Roadmap: the outside review, checked against the code (+1 more)

### Community 110 - "designs_api.ts"
Cohesion: 0.17
Nodes (17): counted(), DesignsApi, DesignsDeps, fileOf(), folderArg(), idArg(), idsIn(), jsonOf() (+9 more)

### Community 111 - "edits.e2e.ts"
Cohesion: 0.24
Nodes (5): APP, onDisk(), SEED, stored(), titled()

### Community 112 - "brew_reply.ts"
Cohesion: 0.13
Nodes (26): blockOf(), DIFFICULTIES, draftOfReply(), isOpenTopLevel(), isRaw(), matchOf(), parentOf(), PRIORITIES (+18 more)

### Community 113 - "Part A: the mod"
Cohesion: 0.14
Nodes (14): Global constraints, Part A: the mod, Part B: the app, Review focus, Task 10: the window's frame, Task 11: Home and Quests, read-only, Task 12: seen working, Task 2: the new record fields (+6 more)

### Community 114 - ".line-check-NZS8Gw/tsconfig.json"
Cohesion: 0.50
Nodes (3): extends, include, ../tsconfig.json

### Community 115 - "What Rohan sees"
Cohesion: 0.25
Nodes (8): Commands, Keys, The band above the prompt, The handoff card, The menu, The status line, The tea cup, What Rohan sees

### Community 116 - "scope.ts"
Cohesion: 0.07
Nodes (81): projectsFolder(), Logger, GAME_WORDS, MESSAGES, reply(), readPush(), readChronicle(), GameDeps (+73 more)

### Community 117 - "view_store.ts"
Cohesion: 0.07
Nodes (28): allowanceAtom, bandAtom, bandQueueAtom, blockingAtom, budgetAtom, busyAtom, canContinueAtom, checkedAtom (+20 more)

### Community 118 - "calendar_page.tsx"
Cohesion: 0.11
Nodes (38): CALENDAR_MODES, CalendarMode, dayError(), EVENT_FIELDS, EventErrors, EventField, EventForm, eventInputOf() (+30 more)

### Community 119 - "brew_lessons.ts"
Cohesion: 0.15
Nodes (21): keepOutcome(), OutcomeDeps, outcomesFolder(), pathOf(), readOutcomes(), FIELDS, isCount(), keptOf() (+13 more)

### Community 120 - "main"
Cohesion: 0.13
Nodes (21): main(), Duet execution audit, Root cause, What changed, What's left, and where it belongs, Current, graphify's cache is tracked by git, Marked done, but the code was never committed (+13 more)

### Community 121 - "designs.e2e.ts"
Cohesion: 0.17
Nodes (12): APP, CHART, designFile(), errors, json(), layerOn(), onDisk(), PAIR (+4 more)

### Community 122 - "emptyRecord"
Cohesion: 0.05
Nodes (46): git(), record(), run, start(), git(), run, BUNDLE, git() (+38 more)

### Community 123 - "Queue-tea, the workspace app"
Cohesion: 0.33
Nodes (6): Branch review and merge, Check it, Flavors, Install it, Queue-tea, the workspace app, Run it

### Community 124 - "library_api.ts"
Cohesion: 0.21
Nodes (19): bookOf(), isPageCount(), LibraryApi, LibraryDeps, pageIn(), addBook(), changed(), emptyLibrary() (+11 more)

### Community 125 - "brew_draft.ts"
Cohesion: 0.17
Nodes (15): checklistDraftOf(), DRAFT_KEY, draftKeyOf(), DraftMatch, EffortPoints, likeness(), OVERLAPS_AT, pointsNear() (+7 more)

### Community 126 - "Calendar"
Cohesion: 0.10
Nodes (18): detail(), Acceptance checks, Architecture, Calendar, Decisions, Fields and their checks, Acceptance checks, Architecture (+10 more)

### Community 127 - "plan_filters.tsx"
Cohesion: 0.20
Nodes (17): filterCount(), isChanged(), removeView(), sameFilters(), sameName(), saveView(), state, updateView() (+9 more)

### Community 128 - "ranking.ts"
Cohesion: 0.22
Nodes (17): Already built, blockedTasks(), BUDGETS, canWaitFor(), DEFAULT_MINUTES, effectivePriority(), estimateMinutes(), isOpen() (+9 more)

### Community 129 - "Helper policies"
Cohesion: 0.20
Nodes (10): timed(), Helper policies, Routing by profile, What each helper is told, What each helper reports, What is measured, When a helper fails, When each helper runs (+2 more)

### Community 130 - "Design"
Cohesion: 0.12
Nodes (16): Acceptance criteria, Bulk edits, Design, Goal, How it works, Keys and focus, Limits, Not in this release (+8 more)

### Community 131 - "plan_rules.spec.ts"
Cohesion: 0.23
Nodes (15): quests(), rows(), planQuest(), planRealm(), planView(), byIdOf(), compareSiblings(), containerOf() (+7 more)

### Community 132 - "designs.spec.tsx"
Cohesion: 0.11
Nodes (16): designsOf(), ok(), readEach(), ready(), scene(), versionOf(), NUDGE_PX, Badge() (+8 more)

### Community 133 - "first_window.e2e.ts"
Cohesion: 0.38
Nodes (5): APP, FIRST, record(), recordFile(), replaceRecord()

### Community 135 - "helper_reports.ts"
Cohesion: 0.18
Nodes (13): clip(), helperFindings(), isObject(), KINDS, noteOf(), notesOf(), readHelperReports(), REPORT_LIMITS (+5 more)

### Community 136 - "brew_brief.ts"
Cohesion: 0.21
Nodes (15): BRIEF_LIMITS, BriefInput, briefOf(), clip(), DRAFT_BLOCK, EXAMPLE, fenced(), oneLine() (+7 more)

### Community 137 - "Merge-check dependency setup"
Cohesion: 0.29
Nodes (6): Decision and limits, Merge-check dependency setup, Preparing dependencies, Progress, retries and closing the review, Regression coverage and activation, Verification on 12 November 2026

### Community 138 - "designs.ts"
Cohesion: 0.18
Nodes (13): commentError(), CommentRow(), CommentsPanel(), Props, Approval, Author, CommentInput, DESIGN_FORMAT (+5 more)

### Community 139 - "opening_api.ts"
Cohesion: 0.24
Nodes (13): canWrite(), installCommand(), openedFromUrl(), OpeningDeps, commandFileIn(), findCommand(), isOurs(), needsPath() (+5 more)

### Community 140 - "designs_page.tsx"
Cohesion: 0.19
Nodes (15): DETAIL_IS_PAGE_BELOW, questOfNext(), ApprovalRow(), ApprovalState, BrokenVersion(), DesignsPage(), EditorLoader(), Filed (+7 more)

### Community 141 - "start_task.ts"
Cohesion: 0.31
Nodes (13): ParallelDeps, startParallelTaskUseCase(), StartResult, startTaskUseCase(), keepStep(), blockedText(), blockersOf(), isBlocked() (+5 more)

### Community 142 - "The recipe panel"
Cohesion: 0.13
Nodes (15): Depths (Q07.4), Done and left, Keys and screen readers, Open questions, Options, Tea-DD profile, The depth Rohan picks (Q07.7), The recipe panel (+7 more)

### Community 143 - "UI refinement"
Cohesion: 0.17
Nodes (11): Audit, Goal and limits, Scrolling, States, Task activity, Tokens, Toolbar order, UI refinement (+3 more)

### Community 144 - "plan_pane.tsx"
Cohesion: 0.22
Nodes (13): Links(), PlanPane(), Points(), Props, tagProblem(), Tags(), unlinkOf(), blocksOf() (+5 more)

### Community 145 - "app_menu.ts"
Cohesion: 0.23
Nodes (11): appMenu(), command(), letter(), Send, menu(), TAB_LABELS, TABS, TAB_ORDER (+3 more)

### Community 146 - "Queue-tea architecture"
Cohesion: 0.15
Nodes (13): chronicle(), mana(), AppError, 1. The shape of the mod, 2. Rules, 3. The layers, in a picture, 4. Pressing Start, step by step, 6. The app: frontend, backend and storage (+5 more)

### Community 147 - "Architecture"
Cohesion: 0.15
Nodes (13): Architecture, Files in a quest's description, One engine, two hosts, Opening on a project, Parallel quests and the Branches tab, Review, Sessions: the mod tells the app where Claude Code is, Several sagas (+5 more)

### Community 148 - "file_task.ts"
Cohesion: 0.32
Nodes (11): Task 2: Filing and editing carry the choice, FileInput, FileResult, fileTaskUseCase(), NEW_PARENT, partsOf(), setsOf(), parentsRefusal() (+3 more)

### Community 149 - "Meetings"
Cohesion: 0.20
Nodes (10): Acceptance checks, Architecture, Decisions, Fields and their checks, Meetings, Not in this quest, Screens, Testing (+2 more)

### Community 150 - "Scene"
Cohesion: 0.33
Nodes (6): commit(), History, historyOf(), redo(), undo(), Scene

### Community 151 - "ref_node_path"
Cohesion: 0.04
Nodes (33): APP, at, errors, fileTitled(), notesDir(), APP, event(), plantClaude() (+25 more)

### Community 152 - "Guild helpers on tasks"
Cohesion: 0.20
Nodes (9): Acceptance criteria, Decisions, Errors, Guild helpers on tasks, Out of scope, Tests, What's saved, Where Rohan chooses (+1 more)

### Community 153 - "dependency_setup.ts"
Cohesion: 0.33
Nodes (8): dependencyKinds, DependencySetupRequired, inside(), inspectDependencies(), Lock, Package, quote(), sameDependencies()

### Community 154 - "brew_drafts.ts"
Cohesion: 0.31
Nodes (8): DRAFT_KEPT_MS, drafts, forgetDraft(), keepDraft(), Kept, keptDraft(), keyOf(), BrewDraft

### Community 155 - "notes.e2e.ts"
Cohesion: 0.18
Nodes (12): brewQuestDrafts(), brewQuestIsMissing(), line(), plantBrewQuest(), APP, errors, noteFiles(), notesDir() (+4 more)

### Community 156 - "A task's life"
Cohesion: 0.22
Nodes (9): A task's life, Codex in place of Claude Code, Coming back later, Features, Filing a task, Finishing a task, Parallel quests and branches, Putting a task back (+1 more)

### Community 157 - "GitState"
Cohesion: 0.57
Nodes (3): holdCommandOf(), holdKindOf(), GitState

### Community 158 - "app_menu.spec.ts"
Cohesion: 0.29
Nodes (5): items(), named(), engine, CHANNELS, electron

### Community 159 - "Part 2: edits"
Cohesion: 0.25
Nodes (8): Edit, Part 2: edits, Review focus, Task 1: the engine's three additions, Task 3: edits in the window, Task 4: the forms, Task 5: the board and the detail pane, Task 6: seen working

### Community 160 - "agents/brewquest.md"
Cohesion: 0.50
Nodes (3): Before you draft, How you draft, What you answer

### Community 161 - "Repository Rules"
Cohesion: 0.40
Nodes (4): Forms, Repository Rules, Visual artifacts, Writing code

### Community 162 - "Time and mana tracking: audit (Q01.1)"
Cohesion: 0.25
Nodes (8): 2. Codex time, 3. Activity steps, 4. The time budget, Checking the record, Time and mana tracking: audit (Q01.1), What each child quest starts from, What is measured, Where it is kept

### Community 163 - "inspector.tsx"
Cohesion: 0.23
Nodes (13): numberError(), TextEdit(), Inspector(), InspectorProps, number(), Small(), WEIGHTS, LayerView() (+5 more)

### Community 164 - "Queue-tea: workspace app"
Cohesion: 0.25
Nodes (8): Build order, for the plan, Checked, Decisions, In this release, Not in this release, Queue-tea: workspace app, Testing, What it is

### Community 165 - "agents/tea-concile.md"
Cohesion: 0.29
Nodes (6): How you work, If it goes wrong, The decisions block, The rules you never bend, What you report, Where the work comes from

### Community 166 - "main.tsx"
Cohesion: 0.29
Nodes (3): workspace, @fontsource/marcellus, @fontsource/nunito-sans

### Community 167 - "claude_host.ts"
Cohesion: 0.48
Nodes (5): bytesOf(), hostOf(), readInRanges(), ENGINE_FILE_LIMIT, unixFiles()

### Community 168 - "The record"
Cohesion: 0.33
Nodes (6): Effort, The record, Time, What a task holds, Where, Writing it

### Community 169 - "Part 4: the rest of the screens"
Cohesion: 0.40
Nodes (5): Part 4: the rest of the screens, Review focus, Stage A: the pages that only read, Stage C: the board's tools, Stage D: the palette, the menu bar and the narrow window

### Community 170 - "overrides"
Cohesion: 0.50
Nodes (4): overrides, d3-dispatch, d3-quadtree, d3-timer

### Community 171 - "NoteMode"
Cohesion: 0.67
Nodes (3): NoteMode, Global Constraints, Notes knowledge graph view Implementation Plan

### Community 178 - "Queue-tea"
Cohesion: 0.25
Nodes (8): Commands, Develop, Helpers, Install, License, Queue-tea, Settings, What it does

### Community 182 - "file_task.ts"
Cohesion: 0.17
Nodes (14): Drafting a version for the Designs tab, How you work, The findings block, What you don't do, What you report, Files on disk, cleared(), edited() (+6 more)

### Community 185 - "app.tsx"
Cohesion: 0.06
Nodes (51): ContentProps, moodOf(), MORE_PAGES, SheetProps, tabOf(), TABS, useHour(), ALL (+43 more)

## Knowledge Gaps
- **10 isolated node(s):** `../tsconfig.json`, `RFC-5545`, `RFC-5545`, `@types/d3-force`, `@types/node` (+5 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1569 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `vitest` to `meeting_notes.ts`, `plan_rules.spec.ts`, `designs_api.spec.ts`, `designs.spec.tsx`, `vitest`, `brew_quest.tsx`, `brew_brief.ts`, `new_quest_sheet.tsx`, `note_workspace.tsx`, `Spinner`, `space_source.ts`, `concile_report.ts`, `home_page.tsx`, `recipe.ts`, `designs.ts`, `ref_node_path`, `notes_api.ts`, `Scene`, `GitState`, `app_menu.spec.ts`, `calendar_items.ts`, `branch_api.ts`, `meeting_notes.spec.tsx`, `palette.ts`, `t`, `record_source.ts`, `calendar_api.ts`, `notes.ts`, `claude_code.ts`, `feedback.e2e.ts`, `space_api.spec.ts`, `file`, `server.ts`, `brewquest_api.spec.ts`, `app.tsx`, `brewquest_api.ts`, `plan_changes.ts`, `messages.ts`, `note_graph_view.tsx`, `design_forms.ts`, `renderer/features/notes/domain/note_canvas.ts`, `codex_source.ts`, `package.json`, `engine_api.ts`, `design_editor.tsx`, `notes_backup.spec.ts`, `calendar_days.ts`, `domain/format.ts`, `ref_node_child_process`, `settings_api.ts`, `library_page.tsx`, `ics.spec.ts`, `plan_board.ts`, `concile_brief.ts`, `designs_api.ts`, `brew_reply.ts`, `calendar_page.tsx`, `brew_lessons.ts`, `emptyRecord`, `library_api.ts`, `brew_draft.ts`, `plan_filters.tsx`?**
  _High betweenness centrality (0.104) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `emptyRecord()` (e.g. with `Task 2: The record` and `4.14 First run with no projects`) actually correct?**
  _`emptyRecord()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `../tsconfig.json`, `RFC-5545`, `RFC-5545` to the rest of the system?**
  _10 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `meeting_notes.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.07365967365967366 - nodes in this community are weakly interconnected._
- **Why does `d()` connect `branch_api.ts` to `Queue-tea`, `What Rohan sees`, `space_api.spec.ts`, `vitest`, `Queue-tea: panel redesign`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._
- **Should `ref_types` be split into smaller, more focused modules?**
  _Cohesion score 0.07987012987012987 - nodes in this community are weakly interconnected._
- **Why does `The recipe panel` connect `The recipe panel` to `workspace-app.md`, `engine_api.ts`, `recipe.ts`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._