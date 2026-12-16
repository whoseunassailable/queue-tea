# Graph Report - tch-04-run-fixture  (2026-12-16)

## Corpus Check
- 901 files · ~1,066,428 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 20 file(s) not represented in the graph (top: .css 12, (none) 4, .pen 4)

## Summary
- 6372 nodes · 21912 edges · 202 communities (195 shown, 7 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 981 edges (avg confidence: 0.92)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `89775422`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- meeting_notes.ts
- detail_api.ts
- projects_api.spec.ts
- brew_quest.tsx
- designs_api.spec.ts
- quest_detail.tsx
- live_api.ts
- taste_sheet.tsx
- checkpoints.ts
- register.tsx
- teacide_page.tsx
- notes.ts
- Spinner
- Meetings
- Queue-tea: design
- tasks_api.ts
- App
- record_source.ts
- main.ts
- version.test.mjs
- concile_report.ts
- workspace_store.ts
- recipe.ts
- designs.ts
- core/logger.ts
- note_attachments.ts
- Part 3: setting out and coming back
- notes_api.ts
- emptyRecord
- calendar_items.ts
- engine_api.ts
- game.ts
- branch_api.ts
- ref_node_path
- palette.ts
- EngineApi
- file
- Task 3: Entities and pure rules
- calendar_api.ts
- helper_card.tsx
- ref_claude_code
- constants/constants.ts
- note_graph.ts
- devDependencies
- claude_code.ts
- commit_guard.ts
- queue_rules.ts
- compilerOptions
- Notes: the knowledge graph view
- plan.ts
- Notes
- github_api.ts
- branch_workflow.e2e.ts
- reply
- teach/fixtures.ts
- harness.ts
- vitest
- server.ts
- helpers_api.spec.ts
- band_host.tsx
- parse.ts
- plan_changes.ts
- Queue-tea: panel redesign
- ref_types
- bookmark_page.ts
- audit_reply.ts
- queue_controller.ts
- list_detail.tsx
- commit-chai-n.md
- checks_api.ts
- flows.spec.tsx
- teacide.ts
- renderer/features/notes/domain/note_canvas.ts
- observation.ts
- package.json
- chai-pter.md
- ics_import.ts
- recipe_panel.tsx
- plan_rules.spec.ts
- design_editor.tsx
- tea-dd.md
- activity.ts
- scripts
- Branch workflow in Queue-tea
- tsconfig.json
- install_app.sh
- notes_backup.spec.ts
- plan_page.tsx
- calendar_days.ts
- chronicle_page.tsx
- quest
- settings_api.ts
- Designs tab
- tasks_controller.ts
- Time and mana tracking: proposed design (Q01)
- Branch workflow completion — 5 November 2026
- sky_time.ts
- release_guard.d.mts
- ics.spec.ts
- plan_board.ts
- teacide_api.ts
- Task Log
- test_support.ts
- Gaps
- workspace-app.md
- project_views.ts
- audit_shape.ts
- Roadmap: the outside review, checked against the code
- core/reply.ts
- scope.ts
- brew_reply.ts
- Part A: the mod
- .line-check-NZS8Gw/tsconfig.json
- chronicle.ts
- mana_api.ts
- view_store.ts
- isDay
- brew_lessons.ts
- main
- designs.e2e.ts
- plan_calendar.tsx
- Queue-tea, the workspace app
- library_api.ts
- git_source.ts
- Calendar
- plan_filters.tsx
- 4. Screens
- Helper policies
- Design
- commit_api.ts
- shell.spec.tsx
- design_forms.ts
- records.ts
- teacide_page.spec.tsx
- release_guard.mjs
- Queue-tea
- flows.e2e.ts
- opening_api.ts
- The Academy: entry, states and action rules
- sky_dial.tsx
- The recipe panel
- UI refinement
- Tea-cide — Human-Centric Design & Decision Intelligence Helper
- app_menu.ts
- Queue-tea architecture
- Architecture
- designs.spec.tsx
- t
- designs.ts
- ref_node_fs
- The quests
- menu_button.tsx
- note_graph_layout.ts
- shell.e2e.ts
- state_management/graph_layout.ts
- home_page.spec.tsx
- workspaceOf
- finding_detail.tsx
- agents/brewquest.md
- helper_stream.ts
- canonical.ts
- teach_error.ts
- notes.spec.tsx
- note_graph_draw.ts
- makeTask
- Guild helpers on tasks
- list_detail.e2e.ts
- note_graph_view.spec.tsx
- judgements.spec.ts
- list_detail.spec.tsx
- start
- detail.spec.tsx
- Home dashboard and quest navigation (Q06)
- json_place.ts
- start_api.ts
- description_files.spec.tsx
- note_canvas_view.spec.tsx
- Part 3: setting out and coming back
- scene_view.tsx
- Tea-ch architecture and first pilot
- What Rohan sees
- ui.test.tsx
- main.tsx
- app.tsx
- tokens.spec.ts
- 8. Audit Modes
- 16. Example Evaluation Scenarios
- 7. Human Perspective Simulation
- Merge-check dependency setup
- Review Focus
- Tea-cide workspace: design record
- 5. Defect Detection Categories
- Calendar import and export with ICS
- Using Notes
- 19. Implementation Strategy
- Notes performance and guide
- Tea-Concile
- overrides
- Git modes

## God Nodes (most connected - your core abstractions)
1. `t` - 182 edges
2. `vitest` - 178 edges
3. `Refusal` - 147 edges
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
- `What blocked Git before (Q02.1)` --references--> `isForbiddenGit()`  [INFERRED]
  docs/git-modes.md → app/main/core/node_host.ts
- `Shortcuts and palette` --references--> `d()`  [INFERRED]
  docs/panel-redesign.md → app/main/features/branches/api/branch_reads.spec.ts

## Import Cycles
- None detected.

## Communities (202 total, 7 thin omitted)

### Community 0 - "meeting_notes.ts"
Cohesion: 0.07
Nodes (56): meetingOf(), MEETING, jsonOr(), meetingLines(), NoteFile, noteText(), OWNED, parseNote() (+48 more)

### Community 1 - "detail_api.ts"
Cohesion: 0.44
Nodes (8): activeOf(), branchToBe(), gitOf(), linesSince(), quietly(), readQuestFacts(), readActivity(), ManaLines

### Community 2 - "projects_api.spec.ts"
Cohesion: 0.09
Nodes (35): projectsFolder(), Logger, readChronicle(), NOW, projects(), seed(), GameDeps, readGame() (+27 more)

### Community 3 - "brew_quest.tsx"
Cohesion: 0.06
Nodes (62): countOf(), criteriaError(), criteriaOf(), errorsOf(), Filed, filedIn(), filedKeysOf(), hasErrors() (+54 more)

### Community 4 - "designs_api.spec.ts"
Cohesion: 0.11
Nodes (16): COMMENTS, data(), git(), gitEnv, json(), NOW, onDisk(), PAIR (+8 more)

### Community 5 - "quest_detail.tsx"
Cohesion: 0.06
Nodes (76): AttachmentInput(), bytesOf(), Props, State, Field(), FieldProps, Group(), Pick() (+68 more)

### Community 6 - "live_api.ts"
Cohesion: 0.24
Nodes (11): setBudget(), mismatchOf(), readLive(), setTimeBudget(), switchBranch(), Task 3: Start in main, SwitchResult, switchToTaskUseCase() (+3 more)

### Community 7 - "taste_sheet.tsx"
Cohesion: 0.08
Nodes (37): isTopModal(), Portal(), useKeys(), useModalKeys(), askNotes(), listeners, NotesAsk, childNote() (+29 more)

### Community 8 - "checkpoints.ts"
Cohesion: 0.06
Nodes (57): Shared resources, Task 5: The shared resources' data and controllers, Task 9: Keeping usage down, once(), running, pad(), shouldFresh(), shouldHandoff() (+49 more)

### Community 9 - "register.tsx"
Cohesion: 0.06
Nodes (102): 5. Features, shared resources and the core, Features, The core and the app, After this plan, Feature-first restructure Implementation Plan, Global Constraints, Review Focus, Task 0: A clean start (Rohan runs these) (+94 more)

### Community 10 - "teacide_page.tsx"
Cohesion: 0.11
Nodes (34): HelperBot(), PIXELS, PROPS, approvedCount(), areaError(), decisionOfKey(), evidenceError(), orderedOf() (+26 more)

### Community 11 - "notes.ts"
Cohesion: 0.10
Nodes (35): filePathOf(), NOW, versionsToKeep(), cardOf(), markdown, linkedNotesOf(), noteFilePath(), backlinksOf() (+27 more)

### Community 12 - "Spinner"
Cohesion: 0.11
Nodes (34): accountsIn(), hasAccounts(), isGone(), isKnown(), needsAnswer(), NO_ACCOUNT, pickedOf(), account() (+26 more)

### Community 13 - "Meetings"
Cohesion: 0.20
Nodes (10): Acceptance checks, Architecture, Decisions, Fields and their checks, Meetings, Not in this quest, Screens, Testing (+2 more)

### Community 14 - "Queue-tea: design"
Cohesion: 0.06
Nodes (36): A task's life, Codex in place of Claude Code, Coming back later, Effort, Errands, Features, Filing a task, Finishing a task (+28 more)

### Community 15 - "tasks_api.ts"
Cohesion: 0.09
Nodes (62): inGameWords(), Refusal, activeTask(), goBack(), lastNoteAt(), putBackNow(), putBackQuest(), finishQuest() (+54 more)

### Community 16 - "App"
Cohesion: 0.08
Nodes (28): App(), moodOf(), tabOf(), useHour(), open(), open(), KNOWN, NEW (+20 more)

### Community 17 - "record_source.ts"
Cohesion: 0.04
Nodes (92): p, loadCodexContext(), readSettingsPage(), realmFile(), realmRecords(), restoreRealm(), setGitMode(), setTaskLog() (+84 more)

### Community 18 - "main.ts"
Cohesion: 0.05
Nodes (56): BUSY_PROBE, COPY_LIMIT, FORBIDDEN_GIT, GH_CODE_WAIT_MS, GH_LOGIN_WAIT_MS, GH_PATHS, LOG_FILE, RESTART_FILE (+48 more)

### Community 19 - "version.test.mjs"
Cohesion: 0.08
Nodes (34): env, run, server, Task 2: The layer check, checkLayers(), CLAUDE_MAY(), cyclesIn(), edgeProblem() (+26 more)

### Community 20 - "concile_report.ts"
Cohesion: 0.23
Nodes (10): CHOICES, clip(), ConcileChoice, ConcileDecision, concileReport, DECISION_LIMITS, decisionOf(), isPath() (+2 more)

### Community 21 - "workspace_store.ts"
Cohesion: 0.03
Nodes (141): HOLD_FILES_SHOWN, HOME_GROUP_PAGE, HOME_SAVE_MS, SAVED_MS, TOASTS_SHOWN, UNDO_DEPTH, Dragon(), GoldReward() (+133 more)

### Community 22 - "recipe.ts"
Cohesion: 0.11
Nodes (30): AT, cleanLine(), currentStage(), fromCheckpoint(), fromHandoff(), FromNote, hasNote(), helpersOf() (+22 more)

### Community 23 - "designs.ts"
Cohesion: 0.10
Nodes (39): counted(), DesignsApi, DesignsDeps, fileOf(), folderArg(), idArg(), idsIn(), jsonOf() (+31 more)

### Community 24 - "core/logger.ts"
Cohesion: 0.05
Nodes (53): createLogger(), stackOf(), UPDATE_TEXT, attempt(), failed(), isForbiddenGit(), nodeHost(), host (+45 more)

### Community 25 - "note_attachments.ts"
Cohesion: 0.18
Nodes (14): bytesOf(), pastedName(), SHOT_ACCEPT, shotError(), EvidenceTray(), Props, attachmentError(), extensionOf() (+6 more)

### Community 26 - "Part 3: setting out and coming back"
Cohesion: 0.09
Nodes (23): Edit, After the first install, Part 2: edits, Part 4: the rest of the screens, Part 5: an app you can install, Review focus, Review focus, Review focus (+15 more)

### Community 27 - "notes_api.ts"
Cohesion: 0.06
Nodes (47): GAME_WORDS, MESSAGES, MEETING, NOW, noteFileResponse(), Asked, askedOf(), Change (+39 more)

### Community 28 - "emptyRecord"
Cohesion: 0.05
Nodes (60): setup(), checkProposal(), CREDITS, creditsClaude(), isPath(), PROPOSAL_LIMITS, ProposalInput, ProposalProblem (+52 more)

### Community 29 - "calendar_items.ts"
Cohesion: 0.08
Nodes (48): CALENDAR_MONTH_DOTS, CALENDAR_MONTH_ITEMS, CALENDAR_OPEN_LEAD_PX, CALENDAR_WEEK_MIN_HOURS, AGENDA_DAYS, CalendarItem, compare(), countsIn() (+40 more)

### Community 30 - "engine_api.ts"
Cohesion: 0.04
Nodes (69): STAGE_SCALE, GAME, Totals, totalsOf(), Coins(), EggArt(), MEDALS, Sky() (+61 more)

### Community 31 - "game.ts"
Cohesion: 0.12
Nodes (25): actualOf(), countBadge(), dayOf(), gameOf(), hourOf(), levelOf(), nextDay(), runsOf() (+17 more)

### Community 32 - "branch_api.ts"
Cohesion: 0.09
Nodes (35): streamProcess(), BranchDeps, readBranch(), readBranches(), readMergeWorkspace(), showBranchFolder(), run, latestChecks() (+27 more)

### Community 33 - "ref_node_path"
Cohesion: 0.06
Nodes (23): Account, plantGh(), statusOf(), APP, dayBefore(), fileOf(), records(), won() (+15 more)

### Community 34 - "palette.ts"
Cohesion: 0.13
Nodes (29): PALETTE_NOTE_ROWS, PALETTE_SNIPPET, actions(), allQuests(), canRun(), creates(), entry(), filterPalette() (+21 more)

### Community 35 - "EngineApi"
Cohesion: 0.05
Nodes (96): Content(), ask(), EngineRead, useEngineRead(), DETAIL_IS_PAGE_BELOW, THUMB_BOX, Back, isGiven() (+88 more)

### Community 36 - "file"
Cohesion: 0.04
Nodes (45): How you work, If it goes wrong, The decisions block, The rules you never bend, What you report, Where the work comes from, APP, change() (+37 more)

### Community 37 - "Task 3: Entities and pure rules"
Cohesion: 0.07
Nodes (37): Task 3: Entities and pure rules, Allowance, Band, Checkpoint, claude-code, CommandRun, CommitProposal, Difficulty (+29 more)

### Community 38 - "calendar_api.ts"
Cohesion: 0.12
Nodes (36): baseName(), CalendarApi, CalendarDeps, icsNameOf(), importItemsOf(), viewOf(), CalendarFile, calendarText() (+28 more)

### Community 39 - "helper_card.tsx"
Cohesion: 0.10
Nodes (27): choicesLeft(), HelperBench(), nameOf(), Props, Report(), fileNamed(), FILES, frontmatter() (+19 more)

### Community 40 - "ref_claude_code"
Cohesion: 0.11
Nodes (52): Task 11: `tasks`: the task's own cycle, Task 7: Split the menu and the band in place, Task 8: `tea_cup`, `history`, `settings` and the Brew view, drawHelp(), HELP_KEYS, drawHome(), ENTRIES, pressMenu() (+44 more)

### Community 41 - "constants/constants.ts"
Cohesion: 0.03
Nodes (153): field(), HERE, leave(), memoryNotes(), ok(), sheet(), SYNC, type() (+145 more)

### Community 42 - "note_graph.ts"
Cohesion: 0.17
Nodes (17): aroundOf(), GraphFilter, GraphNodeKind, graphOf(), GraphSteps, noteGraphOf(), questIdOfNode(), questNodeId() (+9 more)

### Community 43 - "devDependencies"
Cohesion: 0.10
Nodes (20): devDependencies, d3-force, electron, electron-builder, electron-vite, @fontsource/marcellus, @fontsource/nunito-sans, jsdom (+12 more)

### Community 44 - "claude_code.ts"
Cohesion: 0.13
Nodes (32): appleScriptText(), bringForwardArgv(), claudeLine(), codexLine(), codexOptions(), codexPasteLine(), FORWARD_FOUND, FORWARD_MISSING (+24 more)

### Community 45 - "commit_guard.ts"
Cohesion: 0.15
Nodes (15): GIT_OPTIONS_WITH_VALUE, isCommitOrPush(), isRefused(), lex(), Lexed, readParens(), REFUSED_GIT, RESERVED (+7 more)

### Community 46 - "queue_rules.ts"
Cohesion: 0.08
Nodes (44): Read, Problems not on the list, Shared Types (Task 1 writes them; every task uses them), Task 10: The panel, the band, the status line and the commands, Task 11: Live try, move and install, Task 2: The record, Task 5: Time and effort, Task 6: The docs log (+36 more)

### Community 47 - "compilerOptions"
Cohesion: 0.12
Nodes (15): compilerOptions, isolatedModules, jsx, jsxImportSource, lib, module, moduleResolution, noEmit (+7 more)

### Community 48 - "Notes: the knowledge graph view"
Cohesion: 0.10
Nodes (19): Anti-goals, Approaches, Architecture, Clicking, Controls, Docs, Goals, Keys and screen readers (+11 more)

### Community 49 - "plan.ts"
Cohesion: 0.11
Nodes (42): ActSelect(), BulkBar(), Props, targetsOf(), Links(), PlanPane(), Points(), Props (+34 more)

### Community 50 - "Notes"
Cohesion: 0.08
Nodes (26): Acceptance checks, Answered, Architecture, Attachment boundaries and design choice, Attachments, Behaviour, Bookmarks, Decisions (+18 more)

### Community 51 - "github_api.ts"
Cohesion: 0.19
Nodes (13): GithubApi, GithubDeps, Login, login(), accountsOf(), codeOf(), GhAccount, gitProtocolOf() (+5 more)

### Community 52 - "branch_workflow.e2e.ts"
Cohesion: 0.32
Nodes (11): check(), commitSelected(), dialog(), git(), merge(), mergeButton(), openReview(), prepare() (+3 more)

### Community 53 - "reply"
Cohesion: 0.18
Nodes (27): reply(), openMergeFolder(), cancelMergeChecks(), clearAfterMerge(), freeFolderSpace(), readFolderSpace(), removeTaskFolder(), headsOf() (+19 more)

### Community 54 - "teach/fixtures.ts"
Cohesion: 0.09
Nodes (33): EXPERIMENT_STATES, LESSON_STATES, recordHash(), seal(), BASELINE, CANDIDATE, EVIDENCE, KINDS (+25 more)

### Community 55 - "harness.ts"
Cohesion: 0.13
Nodes (19): Composition and trust boundaries, Budget, Evidence, ModelPin, Outcome, Profile, EvidenceRepo, RunResult (+11 more)

### Community 56 - "vitest"
Cohesion: 0.10
Nodes (23): click(), one, open(), openReview(), two, view, open(), pending() (+15 more)

### Community 57 - "server.ts"
Cohesion: 0.13
Nodes (23): log, codexSkills(), companionSkills(), files, helperBody(), helperDefinition(), helperInstructions(), skill() (+15 more)

### Community 58 - "helpers_api.spec.ts"
Cohesion: 0.07
Nodes (26): OutputSink, ProcessRequest, ProcessResult, running, stopProcesses(), DONE, INIT, jobOf() (+18 more)

### Community 59 - "band_host.tsx"
Cohesion: 0.10
Nodes (27): MOOD_COLOR, MOOD_WORD, saveDocsPath(), drawDocsPathBand(), AIR, body(), Cup, CUP_COLUMNS (+19 more)

### Community 60 - "parse.ts"
Cohesion: 0.10
Nodes (21): BUDGET_CAPS, BYTES, CREATED_PATTERN, HASH_PATTERN, ID_PATTERN, MAX_LIST, MAX_PAIRS, SUPPORTED_VERSIONS (+13 more)

### Community 61 - "plan_changes.ts"
Cohesion: 0.10
Nodes (47): changePlan(), refusalText(), Applied, applyPlanChange(), bulk(), childQuest(), found(), linked() (+39 more)

### Community 62 - "Queue-tea: panel redesign"
Cohesion: 0.22
Nodes (8): Handoff card, Queue-tea: panel redesign, Shortcuts and palette, The images, described, The panel, top to bottom, What Rohan chose, What the panel can draw (this build's mod API), Where to change it

### Community 63 - "ref_types"
Cohesion: 0.06
Nodes (58): APP, add(), folders, pending(), realm(), ctx, 1. The session's activity clock, Ctx (+50 more)

### Community 64 - "bookmark_page.ts"
Cohesion: 0.15
Nodes (10): BOOKMARK_AGENT, getOnce(), isPublicAddress(), lookupOf(), PRIVATE, PrivateHost, RANGES, readPage() (+2 more)

### Community 65 - "audit_reply.ts"
Cohesion: 0.16
Nodes (20): evidenceLabel(), findingLimitOf(), alternativesOf(), auditBlockOf(), auditOfReply(), AuditRead, Checked, Dropped (+12 more)

### Community 66 - "queue_controller.ts"
Cohesion: 0.07
Nodes (66): The eight items, Task 10: `tasks`: the queue side, closeBand(), showBand(), DIFFICULTIES, addMessageUseCase(), FileResult, setPriorityUseCase() (+58 more)

### Community 67 - "list_detail.tsx"
Cohesion: 0.24
Nodes (11): DetailEscape, escapeInDetails(), focusTitle(), isHeld(), isTextField(), ListDetail(), ListDetailLayout, ListDetailMode (+3 more)

### Community 68 - "commit-chai-n.md"
Cohesion: 0.25
Nodes (7): Branch names, Commits, Merging and pulling, Pull requests, The findings block, The rule you never bend, What you report

### Community 69 - "checks_api.ts"
Cohesion: 0.10
Nodes (29): d(), executing, runMergeChecks(), manifest, packages, run(), state, CheckDefinition (+21 more)

### Community 70 - "flows.spec.tsx"
Cohesion: 0.08
Nodes (27): realmOf(), realmWith(), ok(), open(), VIEW, BOARD, fromMore(), held() (+19 more)

### Community 71 - "teacide.ts"
Cohesion: 0.08
Nodes (30): BREW_NOTE_FOLDER, brewNoteBody(), brewNoteTitle(), findingLineOf(), KIND_WORDS, line(), filedQuestsOf(), plain() (+22 more)

### Community 72 - "renderer/features/notes/domain/note_canvas.ts"
Cohesion: 0.08
Nodes (40): canvasOf(), canvasText(), edgeOf(), extrasOf(), isId(), isObject(), isPlace(), isSize() (+32 more)

### Community 73 - "observation.ts"
Cohesion: 0.15
Nodes (15): codexEvents, CodexObservation, commandOf(), parse(), Row, textOf(), cache, catalog (+7 more)

### Community 74 - "package.json"
Cohesion: 0.12
Nodes (15): author, description, license, main, name, private, productName, version (+7 more)

### Community 75 - "chai-pter.md"
Cohesion: 0.29
Nodes (6): Before you write, How you write, Keeping docs true, The findings block, What you don't do, What you report

### Community 76 - "ics_import.ts"
Cohesion: 0.11
Nodes (39): addDays(), appOf(), Clock, cut(), durationOf(), hashOf(), IcsRead, isRepeating() (+31 more)

### Community 77 - "recipe_panel.tsx"
Cohesion: 0.11
Nodes (29): checkTally(), DEFAULT_RECIPE_DETAIL, isRecipeDetail(), progressOf(), RECIPE_DETAILS, recipeStatus, showsSteps(), showsTechnical() (+21 more)

### Community 78 - "plan_rules.spec.ts"
Cohesion: 0.17
Nodes (22): quests(), dropBefore(), stepBefore(), AddChild(), BacklogTree(), Dragging, Props, Row() (+14 more)

### Community 79 - "design_editor.tsx"
Cohesion: 0.11
Nodes (40): AUTOSAVE_MS, commit(), History, historyOf(), redo(), undo(), Box, clamp() (+32 more)

### Community 80 - "tea-dd.md"
Cohesion: 0.33
Nodes (5): How you work, Pick a test profile first, The findings block, What you never do, What you report

### Community 81 - "activity.ts"
Cohesion: 0.17
Nodes (20): log, step(), STEP_SUBJECT_LIMIT, WAITING_LIMIT, checked(), ENDED, finishNotified(), fromOldLog() (+12 more)

### Community 82 - "scripts"
Cohesion: 0.15
Nodes (13): scripts, build, dev, e2e, e2e:packaged, install-app, package, package:stage (+5 more)

### Community 83 - "Branch workflow in Queue-tea"
Cohesion: 0.18
Nodes (11): Acceptance checks, Branch workflow in Queue-tea, Conflicts and recovery, Data and implementation boundaries, Implemented flow and validation, Keep the app update tied to integrated source, Screen layout, Status and motion (+3 more)

### Community 86 - "notes_backup.spec.ts"
Cohesion: 0.10
Nodes (25): change(), created(), data(), exported(), fillRealm(), historyCount(), LOOSE, NOW (+17 more)

### Community 89 - "plan_page.tsx"
Cohesion: 0.11
Nodes (29): openCountOf(), Backlog, backlogOf(), foldKey(), isSaga(), pointsOf(), rowsOf(), rows() (+21 more)

### Community 90 - "calendar_days.ts"
Cohesion: 0.31
Nodes (16): addDays(), addMonths(), CALENDAR_MODES, CalendarMode, dayOfNumber(), daysFrom(), monthStartOf(), monthWeeksOf() (+8 more)

### Community 91 - "chronicle_page.tsx"
Cohesion: 0.06
Nodes (54): clockTime(), EVENING, MORNING, RENDERER, two(), dayName(), isClaudeOut(), manaLeft() (+46 more)

### Community 92 - "quest"
Cohesion: 0.07
Nodes (22): BOARD, FIRST, open(), SAGA, SECOND, one(), BOARD, CHOICES (+14 more)

### Community 93 - "settings_api.ts"
Cohesion: 0.14
Nodes (24): cleanHomeNav(), cleanSettings(), DEFAULT_SETTINGS, HOME_GROUPS, homeNavOf(), isFolds(), isHomeNav(), isLastProject() (+16 more)

### Community 94 - "Designs tab"
Cohesion: 0.09
Nodes (22): How you judge, How you label a finding, On a quest, What you answer without a quest, What you look at, outcome(), version(), sources() (+14 more)

### Community 95 - "tasks_controller.ts"
Cohesion: 0.03
Nodes (133): codexOperations(), CodexRefusal, readable(), The review points, Global constraints, Guild helpers on tasks: implementation plan, Review focus, Task 4: The turn's instruction and the first message (+125 more)

### Community 96 - "Time and mana tracking: proposed design (Q01)"
Cohesion: 0.10
Nodes (18): Daily work time in a Realm, Earlier recorded time, Recording and recovery, Scope, Verification, Where the total appears, Acceptance checks, Capability map (+10 more)

### Community 97 - "Branch workflow completion — 5 November 2026"
Cohesion: 0.40
Nodes (4): Branch workflow completion — 5 November 2026, Completed behavior, Handoff and supported boundaries, Verification commands and actual output

### Community 98 - "sky_time.ts"
Cohesion: 0.70
Nodes (3): skyAt(), skyOf(), SkyTime

### Community 100 - "ics.spec.ts"
Cohesion: 0.10
Nodes (31): ownUidOf(), changeIn(), dateOf(), eventLines(), ICS_PRODID, IcsExportContext, icsOf(), localOf() (+23 more)

### Community 101 - "plan_board.ts"
Cohesion: 0.11
Nodes (34): BoardCard, BoardLane, boardOf(), countIn(), DONE_SHOWN, emptyColumns(), FOLD_ORDER, folded() (+26 more)

### Community 102 - "teacide_api.ts"
Cohesion: 0.15
Nodes (20): BrewSent, EvidenceInput, evidenceInputOf(), idOf(), plain(), setupOf(), TeacideApi, TeacideDeps (+12 more)

### Community 103 - "Task Log"
Cohesion: 0.40
Nodes (4): 2026-11-03, 2026-11-05, 2026-11-06, Task Log

### Community 104 - "test_support.ts"
Cohesion: 0.09
Nodes (22): ACCOUNTS, BOARD, input(), open(), chronicle(), questAheadOf(), game(), QUEST (+14 more)

### Community 105 - "Gaps"
Cohesion: 0.11
Nodes (19): 2. Codex time, 3. Activity steps, 4. The time budget, Checking the record, G10. Smaller ones, G1. Work outside Claude Code counts nothing, G2. A gap over the limit counts zero, not the limit, G3. A long tool call counts zero (+11 more)

### Community 107 - "project_views.ts"
Cohesion: 0.04
Nodes (111): xpOf(), activeOf(), BRANCH_ORDER, criteriaByParentOf(), difficultyOf(), entryOf(), minutesOf(), openQuestCount() (+103 more)

### Community 108 - "audit_shape.ts"
Cohesion: 0.18
Nodes (21): pathOf(), readStore(), StoreDeps, teacideFolder(), writeStore(), auditOf(), emptyStore(), isEvidence() (+13 more)

### Community 109 - "Roadmap: the outside review, checked against the code"
Cohesion: 0.15
Nodes (10): Audit: what the menu exposes of the engine, 1. The board: Backlog, In progress, Blocked, Done, 2. Recoverable tasks, 3. Checkpoints in place of the handoff note, Plan: the board, recoverable tasks and checkpoints, Later, Next: smarter filing, Not planned (+2 more)

### Community 110 - "core/reply.ts"
Cohesion: 0.20
Nodes (24): preview(), readPush(), ancestor(), digest(), gitIn(), graphOf(), headOf(), pendingGit() (+16 more)

### Community 111 - "scope.ts"
Cohesion: 0.12
Nodes (21): TREE, operation, state, HelpersApi, HelpersDeps, concileSides(), clip(), CONCILE_HELPER (+13 more)

### Community 112 - "brew_reply.ts"
Cohesion: 0.05
Nodes (75): askOf(), BREW_REFUSED_TOOLS, BREW_RUN, BrewquestApi, BrewquestDeps, realmQuestsOf(), SAID, answered() (+67 more)

### Community 113 - "Part A: the mod"
Cohesion: 0.14
Nodes (14): Global constraints, Part A: the mod, Part B: the app, Review focus, Task 10: the window's frame, Task 11: Home and Quests, read-only, Task 12: seen working, Task 2: the new record fields (+6 more)

### Community 114 - ".line-check-NZS8Gw/tsconfig.json"
Cohesion: 0.50
Nodes (3): extends, include, ../tsconfig.json

### Community 115 - "chronicle.ts"
Cohesion: 0.21
Nodes (16): chronicleOf(), dayBefore(), dayTimeOf(), hasTimeIn(), hasTimeThisWeek(), lineOf(), minutesIn(), minutesOf() (+8 more)

### Community 116 - "mana_api.ts"
Cohesion: 0.14
Nodes (27): readMana(), activeOf(), allowanceOf(), NOW, sessionFor(), sessionsIn(), ManaActive, Task 3: session files (+19 more)

### Community 117 - "view_store.ts"
Cohesion: 0.07
Nodes (28): allowanceAtom, bandAtom, bandQueueAtom, blockingAtom, budgetAtom, busyAtom, canContinueAtom, checkedAtom (+20 more)

### Community 118 - "isDay"
Cohesion: 0.26
Nodes (11): daysBetween(), whenOf(), dayError(), lengthError(), timeError(), validateEvent(), timeError(), whenErrors() (+3 more)

### Community 119 - "brew_lessons.ts"
Cohesion: 0.16
Nodes (21): keepOutcome(), OutcomeDeps, outcomesFolder(), pathOf(), readOutcomes(), FIELDS, isCount(), keptOf() (+13 more)

### Community 120 - "main"
Cohesion: 0.07
Nodes (33): main(), Forms, Repository Rules, Visual artifacts, Writing code, Duet execution audit, Root cause, What changed (+25 more)

### Community 121 - "designs.e2e.ts"
Cohesion: 0.17
Nodes (12): APP, CHART, designFile(), errors, json(), layerOn(), onDisk(), PAIR (+4 more)

### Community 122 - "plan_calendar.tsx"
Cohesion: 0.05
Nodes (71): CALENDAR_IMPORT_ROWS, FOCUS_SETTLE_MS, TOAST_ACTION_MS, TOAST_MS, Dialog(), Props, Deciding(), Going() (+63 more)

### Community 123 - "Queue-tea, the workspace app"
Cohesion: 0.33
Nodes (6): Branch review and merge, Check it, Flavors, Install it, Queue-tea, the workspace app, Run it

### Community 124 - "library_api.ts"
Cohesion: 0.20
Nodes (20): bookOf(), isPageCount(), LibraryApi, LibraryDeps, pageIn(), addBook(), changed(), emptyLibrary() (+12 more)

### Community 125 - "git_source.ts"
Cohesion: 0.20
Nodes (24): Task 8: The task flow, Already built, commitsBetween(), diffSince(), git(), lastCommit(), listBranches(), makeBranch() (+16 more)

### Community 126 - "Calendar"
Cohesion: 0.22
Nodes (9): Acceptance checks, Architecture, Calendar, Decisions, Fields and their checks, Not in this quest, Screens, The calendar file (+1 more)

### Community 127 - "plan_filters.tsx"
Cohesion: 0.21
Nodes (16): filterCount(), isChanged(), removeView(), sameFilters(), sameName(), saveView(), state, updateView() (+8 more)

### Community 128 - "4. Screens"
Cohesion: 0.06
Nodes (34): options(), 1. Summary, 2.1 Chosen: "Jade Peaks", 2.2 The game layer, 2.3 Not chosen: "Tea House" (chosen 2026-10-27, replaced 2026-10-28), 2.4 Not chosen: "Neon Lab", 2.5 Not chosen: the other dragon directions (28 Oct), 2. Visual direction (+26 more)

### Community 129 - "Helper policies"
Cohesion: 0.11
Nodes (18): timed(), report(), Boundaries, Commands and tools, Helpers and companion skills, Queue-tea in Codex, Standalone setup for CLI, desktop or IDE, Start from Queue-tea (+10 more)

### Community 130 - "Design"
Cohesion: 0.11
Nodes (17): Acceptance criteria, Bulk edits, Design, For developers, Goal, How it works, Keys and focus, Limits (+9 more)

### Community 131 - "commit_api.ts"
Cohesion: 0.25
Nodes (12): freshReview(), messageOf(), requestOf(), taskOf(), commitBranchFiles(), readCommitProgress(), writeReceipt(), operationsFolder() (+4 more)

### Community 132 - "shell.spec.tsx"
Cohesion: 0.08
Nodes (17): open(), BOARD, FIRST, key(), open(), palette(), SECOND, BOARD (+9 more)

### Community 133 - "design_forms.ts"
Cohesion: 0.12
Nodes (25): colourError(), Drafted, draftOf(), labelError(), lineOf(), NextErrors, NextField, NextForm (+17 more)

### Community 134 - "records.ts"
Cohesion: 0.11
Nodes (20): Envelope, ExperimentState, Hash, Kind, LearningKind, LearningRecord, Lesson, LessonState (+12 more)

### Community 135 - "teacide_page.spec.tsx"
Cohesion: 0.31
Nodes (6): AuditBriefInput, input(), audit(), evidence(), finding(), TeacideView

### Community 136 - "release_guard.mjs"
Cohesion: 0.11
Nodes (20): esbuild, writeBundle(), majorOf(), setup(), updateWatch(), WatchDeps, AppIdentity, AppUpdate (+12 more)

### Community 137 - "Queue-tea"
Cohesion: 0.25
Nodes (8): Commands, Develop, Helpers, Install, License, Queue-tea, Settings, What it does

### Community 138 - "flows.e2e.ts"
Cohesion: 0.15
Nodes (9): APP, change(), editTask(), git(), noRequests(), onDisk(), run, session() (+1 more)

### Community 139 - "opening_api.ts"
Cohesion: 0.18
Nodes (17): canWrite(), installCommand(), openedFromUrl(), OpeningDeps, commandFileIn(), findCommand(), isOurs(), needsPath() (+9 more)

### Community 140 - "The Academy: entry, states and action rules"
Cohesion: 0.13
Nodes (15): 1. Where it lives, 2. The screen, 3. States, 4. Action rules, 5. Keys and focus, 6. Out of scope here, Comparisons, Evidence (+7 more)

### Community 141 - "sky_dial.tsx"
Cohesion: 0.36
Nodes (7): SKY_POPOVER_ID, useDismiss(), CHOICES, Mark(), Props, SkyButton(), SkyDial()

### Community 142 - "The recipe panel"
Cohesion: 0.13
Nodes (15): Depths (Q07.4), Done and left, Keys and screen readers, Open questions, Options, Tea-DD profile, The depth Rohan picks (Q07.7), The recipe panel (+7 more)

### Community 143 - "UI refinement"
Cohesion: 0.15
Nodes (12): Audit, Buttons and card grids, Goal and limits, Scrolling, States, Task activity, Tokens, Toolbar order (+4 more)

### Community 144 - "Tea-cide — Human-Centric Design & Decision Intelligence Helper"
Cohesion: 0.11
Nodes (18): 10. Structured Audit Findings, 11. Queue-Tea UI Integration, 12. BrewQuest Integration, 13. Tea-DD Integration, 14. Independent Reviewer Context, 15. Realm-Specific Memory and Audit History, 17. Performance and Resource Management, 18. Safety and Execution Boundaries (+10 more)

### Community 145 - "app_menu.ts"
Cohesion: 0.14
Nodes (16): appMenu(), command(), letter(), Send, items(), menu(), named(), TAB_LABELS (+8 more)

### Community 146 - "Queue-tea architecture"
Cohesion: 0.20
Nodes (10): AppError, 1. The shape of the mod, 2. Rules, 3. The layers, in a picture, 4. Pressing Start, step by step, 7. Tests, 8. Getting there, 9. Not part of the restructure (+2 more)

### Community 147 - "Architecture"
Cohesion: 0.06
Nodes (38): claude(), BrewQuest: from a note to quests, Filing, Learning from your reviews, Limits, Q09's child quests, The review, What it reads (+30 more)

### Community 148 - "designs.spec.tsx"
Cohesion: 0.12
Nodes (14): designsOf(), ok(), readEach(), ready(), scene(), versionOf(), NUDGE_PX, Badge() (+6 more)

### Community 149 - "t"
Cohesion: 0.08
Nodes (34): Answer, ACTIVITY_REFRESH_MS, LINES_REFRESH_MS, dayAndTime(), running, StepLine(), BookErrors, BookField (+26 more)

### Community 150 - "designs.ts"
Cohesion: 0.18
Nodes (14): commentError(), ids(), CommentRow(), CommentsPanel(), Props, CommentInput, DESIGN_FORMAT, DesignComment (+6 more)

### Community 151 - "ref_node_fs"
Cohesion: 0.03
Nodes (42): APP, at, errors, fileTitled(), notesDir(), APP, FIRST, record() (+34 more)

### Community 152 - "The quests"
Cohesion: 0.07
Nodes (29): Audits without a quest, Decisions, Filing these quests in Queue-tea, How it works, Limits, On a quest, Q13.10 Regression audits with before and after, Q13.11 Competitive review against products Rohan picks (+21 more)

### Community 153 - "menu_button.tsx"
Cohesion: 0.22
Nodes (12): MENU_EDGE_PX, MENU_GAP_PX, Box, lift(), MenuButton(), MenuChoice, MenuItem, placeMenu() (+4 more)

### Community 154 - "note_graph_layout.ts"
Cohesion: 0.14
Nodes (15): GRAPH_CHARGE, GRAPH_GRAVITY, GRAPH_LINK_DISTANCE, GRAPH_PROGRESS_TICKS, GRAPH_THETA, GRAPH_TICKS, GRAPH_WARM_ALPHA, GraphEdge (+7 more)

### Community 155 - "shell.e2e.ts"
Cohesion: 0.05
Nodes (28): brewQuestDrafts(), brewQuestIsMissing(), line(), plantBrewQuest(), APP, errors, Filed, noteFiles() (+20 more)

### Community 156 - "state_management/graph_layout.ts"
Cohesion: 0.16
Nodes (11): LayoutInput, layoutOf(), GraphLayoutState, LAYING, LayoutMessage, LayoutRun, Run, useGraphLayout() (+3 more)

### Community 157 - "home_page.spec.tsx"
Cohesion: 0.12
Nodes (11): BOARD, button(), group(), MAIN, MANA, open(), OTHER, PAUSED (+3 more)

### Community 158 - "workspaceOf"
Cohesion: 0.35
Nodes (16): abandonMerge(), completeMerge(), prepareMerge(), resolveMergeFile(), restoreConflict(), runStep(), pushMerge(), conflictEntries() (+8 more)

### Community 159 - "finding_detail.tsx"
Cohesion: 0.25
Nodes (12): choicesOf(), shotsOf(), DECISION_ORDER, FindingDetail(), List(), Part(), Props, FindingList() (+4 more)

### Community 160 - "agents/brewquest.md"
Cohesion: 0.50
Nodes (3): Before you draft, How you draft, What you answer

### Community 161 - "helper_stream.ts"
Cohesion: 0.21
Nodes (14): Block, clip(), doingOf(), fileOf(), HELPER_LIMITS, lineReader(), parse(), Seen (+6 more)

### Community 162 - "canonical.ts"
Cohesion: 0.17
Nodes (14): RFC-8785, LONE_SURROGATE, MAX_DEPTH, UNHASHED_KEYS, canonical(), isPlain(), text(), at() (+6 more)

### Community 163 - "teach_error.ts"
Cohesion: 0.16
Nodes (21): The synthetic loop (TCH-04), Experiment, Receipt, fail(), Result, TeachError, EvaluatorGateway, LearningStore (+13 more)

### Community 164 - "notes.spec.tsx"
Cohesion: 0.16
Nodes (9): body(), brewTransfer(), dragBrew(), layouts, memoryNotes(), ok(), open(), write() (+1 more)

### Community 165 - "note_graph_draw.ts"
Cohesion: 0.18
Nodes (13): GRAPH_LABEL_CHARS, GraphNode, NoteGraph, drawGraph(), GraphColours, GraphFrame, GraphViewBox, radiusOf() (+5 more)

### Community 166 - "makeTask"
Cohesion: 0.06
Nodes (32): APP, Box, BUNDLE, git(), plist(), run, STAGE, NOW (+24 more)

### Community 167 - "Guild helpers on tasks"
Cohesion: 0.18
Nodes (10): Acceptance criteria, Decisions, Errors, Guild helpers on tasks, Out of scope, Tests, The reminder at "done", What's saved (+2 more)

### Community 168 - "list_detail.e2e.ts"
Cohesion: 0.06
Nodes (17): Drafting a version for the Designs tab, How you work, The findings block, What you don't do, What you report, width(), APP, DETAIL_PARTS (+9 more)

### Community 169 - "note_graph_view.spec.tsx"
Cohesion: 0.20
Nodes (11): GRAPH_START, aimedAt(), fakeRun(), graphArea(), hoverOn(), press(), Props, propsOf() (+3 more)

### Community 170 - "judgements.spec.ts"
Cohesion: 0.26
Nodes (10): Asked, askedOf(), idOf(), judgementWatch(), asking(), broken, realm(), setup() (+2 more)

### Community 171 - "list_detail.spec.tsx"
Cohesion: 0.26
Nodes (9): DETAIL_FLOATS_BELOW, listDetailModeOf(), Page(), PausePage(), resize(), setWidth(), Sheet(), SheetBody() (+1 more)

### Community 172 - "start"
Cohesion: 0.24
Nodes (10): hasChanged(), Stamps, stampsOf(), watchFolders(), WatchOptions, checkJudgements, checkUpdate, sendMenu() (+2 more)

### Community 173 - "detail.spec.tsx"
Cohesion: 0.18
Nodes (8): ACTIVE, BOARD, FIRST, HELD, open(), RECIPE, QUEST_FACTS, QuestFacts

### Community 174 - "Home dashboard and quest navigation (Q06)"
Cohesion: 0.15
Nodes (13): Acceptance criteria, Design, Goal, Home dashboard and quest navigation (Q06), Keys, Limits, Narrow window, One layout, shared with Quests (+5 more)

### Community 175 - "json_place.ts"
Cohesion: 0.36
Nodes (7): Fault, isDigit(), isHex(), isSpace(), jsonFaultPlace(), Place, scan()

### Community 176 - "start_api.ts"
Cohesion: 0.14
Nodes (25): isSessionOpen(), openSessionIn(), checkStart(), continueIn(), goneSentence(), handOver(), holdOf(), isClaudeWorking() (+17 more)

### Community 177 - "description_files.spec.tsx"
Cohesion: 0.29
Nodes (6): box(), drop(), open(), pane(), pick(), saved()

### Community 178 - "note_canvas_view.spec.tsx"
Cohesion: 0.25
Nodes (5): BOARD, NOTES, ok(), open(), CanvasView

### Community 179 - "Part 3: setting out and coming back"
Cohesion: 0.22
Nodes (9): Part 3: setting out and coming back, Review focus, Task 1: the mod's half, Task 2: the terminals, Task 4: Judgement, Finish and Back in main, Task 5: the flows in the window, Task 6: the cards and sheets, Task 7: seen working (+1 more)

### Community 180 - "scene_view.tsx"
Cohesion: 0.46
Nodes (7): copyWithIds(), LayerView(), SceneThumb(), SceneView(), textStyle(), childrenOf(), isFrame()

### Community 181 - "Tea-ch architecture and first pilot"
Cohesion: 0.29
Nodes (7): Activation, recovery and native release, Decisions and ownership, Experiment, bounds and decision, First pilot and reviewer rubric, Ground and evidence, Handoff checks, Tea-ch architecture and first pilot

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
Cohesion: 0.05
Nodes (63): ContentProps, MORE_PAGES, SheetProps, SheetView(), TABS, ALL, hrefOf(), MOVED (+55 more)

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

### Community 191 - "Review Focus"
Cohesion: 0.40
Nodes (5): NoteMode, Global Constraints, Notes knowledge graph view Implementation Plan, Review Focus, Task 6: End to end, the docs and the final checks

### Community 192 - "Tea-cide workspace: design record"
Cohesion: 0.29
Nodes (7): pen.dev and the other local tools, Screens to compare, Tea-cide workspace: design record, The rebuild: Tea-cide's panel and sheet on a quest (Q13.14 to Q13.18), What the page takes from them, Where the designs came from, Where the page differs, and why

### Community 193 - "5. Defect Detection Categories"
Cohesion: 0.29
Nodes (7): 5. Defect Detection Categories, A. Visual Design, B. Interaction and Behavioral Design, C. Usability and Cognitive Experience, D. Product Design, E. Accessibility, F. Responsive and Adaptive Design

### Community 194 - "Calendar import and export with ICS"
Cohesion: 0.25
Nodes (8): Acceptance checks, Architecture, Calendar import and export with ICS, Decisions, Not in this quest, Screens, The calendar file, What the user can do

### Community 195 - "Using Notes"
Cohesion: 0.33
Nodes (6): Files and shortcuts, Find a note in a large realm, From a rough idea to a saga, Organize and connect, Save and recover, Using Notes

### Community 196 - "19. Implementation Strategy"
Cohesion: 0.40
Nodes (5): 19. Implementation Strategy, Phase 1 — Foundation and MVP, Phase 2 — Application Interaction, Phase 3 — Decision Intelligence, Phase 4 — Advanced Capabilities

### Community 197 - "Notes performance and guide"
Cohesion: 0.33
Nodes (6): Goal and limits, List behavior, Notes performance and guide, Open questions, Options, Verification

### Community 198 - "Tea-Concile"
Cohesion: 0.40
Nodes (5): Child quests, How it works now, Tea-Concile, The skill it grew from (Q08.1), What waits on Q02

### Community 199 - "overrides"
Cohesion: 0.50
Nodes (4): overrides, d3-dispatch, d3-quadtree, d3-timer

### Community 200 - "Git modes"
Cohesion: 0.50
Nodes (4): Git modes, How it works, What blocked Git before (Q02.1), What Branches already covers, and what's left

## Knowledge Gaps
- **11 isolated node(s):** `../tsconfig.json`, `RFC-5545`, `RFC-5545`, `@types/d3-force`, `@types/node` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1895 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `vitest` to `meeting_notes.ts`, `projects_api.spec.ts`, `brew_quest.tsx`, `designs_api.spec.ts`, `quest_detail.tsx`, `taste_sheet.tsx`, `notes.ts`, `Spinner`, `App`, `concile_report.ts`, `workspace_store.ts`, `recipe.ts`, `designs.ts`, `core/logger.ts`, `notes_api.ts`, `engine_api.ts`, `game.ts`, `branch_api.ts`, `ref_node_path`, `EngineApi`, `file`, `helper_card.tsx`, `constants/constants.ts`, `note_graph.ts`, `claude_code.ts`, `github_api.ts`, `reply`, `server.ts`, `helpers_api.spec.ts`, `plan_changes.ts`, `ref_types`, `bookmark_page.ts`, `audit_reply.ts`, `checks_api.ts`, `flows.spec.tsx`, `teacide.ts`, `renderer/features/notes/domain/note_canvas.ts`, `package.json`, `recipe_panel.tsx`, `plan_rules.spec.ts`, `design_editor.tsx`, `activity.ts`, `notes_backup.spec.ts`, `calendar_days.ts`, `chronicle_page.tsx`, `quest`, `sky_time.ts`, `ics.spec.ts`, `plan_board.ts`, `test_support.ts`, `audit_shape.ts`, `scope.ts`, `brew_reply.ts`, `chronicle.ts`, `mana_api.ts`, `isDay`, `brew_lessons.ts`, `plan_calendar.tsx`, `library_api.ts`, `plan_filters.tsx`, `shell.spec.tsx`, `design_forms.ts`, `teacide_page.spec.tsx`, `release_guard.mjs`, `sky_dial.tsx`, `app_menu.ts`, `designs.spec.tsx`, `t`, `designs.ts`, `ref_node_fs`, `menu_button.tsx`, `note_graph_layout.ts`, `state_management/graph_layout.ts`, `home_page.spec.tsx`, `helper_stream.ts`, `notes.spec.tsx`, `note_graph_draw.ts`, `makeTask`, `note_graph_view.spec.tsx`, `judgements.spec.ts`, `list_detail.spec.tsx`, `detail.spec.tsx`, `start_api.ts`, `description_files.spec.tsx`, `note_canvas_view.spec.tsx`, `app.tsx`, `tokens.spec.ts`?**
  _High betweenness centrality (0.088) - this node is a cross-community bridge._
- **What connects `../tsconfig.json`, `RFC-5545`, `RFC-5545` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `meeting_notes.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.075 - nodes in this community are weakly interconnected._
- **Why does `claude()` connect `Architecture` to `Tea-cide workspace: design record`, `4. Screens`, `Queue-tea: design`, `brew_reply.ts`, `record_source.ts`, `Part 3: setting out and coming back`, `Queue-tea, the workspace app`, `engine_api.ts`?**
  _High betweenness centrality (0.024) - this node is a cross-community bridge._
- **Should `projects_api.spec.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09158186864014801 - nodes in this community are weakly interconnected._
- **Why does `emptyRecord()` connect `emptyRecord` to `4. Screens`, `projects_api.spec.ts`, `designs_api.spec.ts`, `opening_api.ts`, `record_source.ts`, `ref_node_fs`, `core/logger.ts`, `notes_api.ts`, `game.ts`, `branch_api.ts`, `ref_node_path`, `file`, `makeTask`, `judgements.spec.ts`, `queue_rules.ts`, `branch_workflow.e2e.ts`, `ui.test.tsx`, `server.ts`, `helpers_api.spec.ts`, `band_host.tsx`, `plan_changes.ts`, `ref_types`, `queue_controller.ts`, `notes_backup.spec.ts`, `tasks_controller.ts`, `project_views.ts`, `brew_reply.ts`, `chronicle.ts`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **Should `brew_quest.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.05997778600518327 - nodes in this community are weakly interconnected._