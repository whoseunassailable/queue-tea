# Graph Report - tch-05-persist-scoped  (2026-12-17)

## Corpus Check
- 907 files · ~1,075,696 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 20 file(s) not represented in the graph (top: .css 12, (none) 4, .pen 4)

## Summary
- 6457 nodes · 22176 edges · 200 communities (193 shown, 7 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 1005 edges (avg confidence: 0.92)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `c607454d`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- meeting_notes.ts
- detail_api.ts
- scope.ts
- brew_quest.tsx
- designs_api.spec.ts
- quest_detail.tsx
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
- feedback.spec.tsx
- record_source.ts
- main.ts
- version.test.mjs
- helper_card.tsx
- workspace_store.ts
- recipe.ts
- designs_api.ts
- vitest
- t
- Part 3: setting out and coming back
- notes_api.ts
- emptyRecord
- calendar_items.ts
- engine_api.ts
- chronicle.ts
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
- file_task.ts
- compilerOptions
- Notes: the knowledge graph view
- plan_pane.tsx
- Notes
- constants/constants.ts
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
- Scene
- commit-chai-n.md
- dependency_setup.ts
- queue_controller.ts
- brew_note.ts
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
- realms_api.spec.ts
- calendar_days.ts
- Spinner
- App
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
- plan.ts
- Gaps
- workspace-app.md
- ref_claude_code
- vitest
- Roadmap: the outside review, checked against the code
- useWindowKeys
- brewquest_api.ts
- brew_reply.ts
- Part A: the mod
- .line-check-NZS8Gw/tsconfig.json
- Helper policies
- mana_api.ts
- view_store.ts
- projectView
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
- test_support.ts
- Design
- A task's life
- game.ts
- design_forms.ts
- records.ts
- audit_brief.ts
- ref_node_child_process
- Queue-tea
- project_views.ts
- opening_api.ts
- The Academy: entry, states and action rules
- agents/tea-concile.md
- The recipe panel
- plan_calendar.spec.tsx
- Tea-cide — Human-Centric Design & Decision Intelligence Helper
- app_menu.ts
- Queue-tea architecture
- Architecture
- designs.spec.tsx
- mocha-mockup.md
- quest
- ref_node_path
- The quests
- calendar_files.tsx
- Queue-tea: workspace app UI design
- shell.e2e.ts
- flows.e2e.ts
- home_page.spec.tsx
- Queue-tea: workspace app
- finding_detail.tsx
- agents/brewquest.md
- inspector.tsx
- teach_store.ts
- teach_error.ts
- notes.spec.tsx
- flows.spec.tsx
- emptyRecord
- Guild helpers on tasks
- list_detail.e2e.ts
- note_attachments.ts
- recipe_panel.spec.tsx
- Home dashboard and quest navigation (Q06)
- board.spec.tsx
- description_files.spec.tsx
- teacide_store.ts
- shell.spec.tsx
- Part 2: edits
- Calendar import and export with ICS
- Time and mana tracking: audit (Q01.1)
- AT
- victory.ts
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
- sky_time.ts
- parseRecord
- 5. Defect Detection Categories
- Git modes
- Notes performance and guide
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

## Communities (200 total, 7 thin omitted)

### Community 0 - "meeting_notes.ts"
Cohesion: 0.07
Nodes (57): meetingOf(), MEETING, jsonOr(), meetingLines(), NoteFile, noteText(), OWNED, parseNote() (+49 more)

### Community 1 - "detail_api.ts"
Cohesion: 0.24
Nodes (14): readCodexSession(), Observation, observeTask(), activeOf(), branchToBe(), gitOf(), linesSince(), quietly() (+6 more)

### Community 2 - "scope.ts"
Cohesion: 0.08
Nodes (66): projectsFolder(), Logger, GAME_WORDS, MESSAGES, reply(), readChronicle(), readGame(), readHoard() (+58 more)

### Community 3 - "brew_quest.tsx"
Cohesion: 0.09
Nodes (49): countOf(), criteriaError(), criteriaOf(), errorsOf(), Filed, filedIn(), filedKeysOf(), hasErrors() (+41 more)

### Community 4 - "designs_api.spec.ts"
Cohesion: 0.11
Nodes (16): COMMENTS, data(), git(), gitEnv, json(), NOW, onDisk(), PAIR (+8 more)

### Community 5 - "quest_detail.tsx"
Cohesion: 0.10
Nodes (40): FieldProps, Group(), Pick(), NextForm, Props, asksCriteriaMode(), CriteriaMode, emptyQuestForm() (+32 more)

### Community 6 - "event_form.ts"
Cohesion: 0.13
Nodes (31): daysBetween(), whenOf(), stampOf(), daysFrom(), dayError(), EVENT_FIELDS, EventErrors, EventField (+23 more)

### Community 7 - "taste_sheet.tsx"
Cohesion: 0.06
Nodes (54): DETAIL_FLOATS_BELOW, DETAIL_IS_PAGE_BELOW, DetailEscape, escapeInDetails(), focusTitle(), isHeld(), isTextField(), ListDetail() (+46 more)

### Community 8 - "checkpoints.ts"
Cohesion: 0.07
Nodes (50): 5. Features, shared resources and the core, Shared resources, The review points, Task 9: Keeping usage down, Env, pad(), shouldFresh(), shouldHandoff() (+42 more)

### Community 9 - "register.tsx"
Cohesion: 0.07
Nodes (98): live(), The core and the app, After this plan, Feature-first restructure Implementation Plan, Global Constraints, Review Focus, Task 0: A clean start (Rohan runs these), Task 12: `app/`, and the end of the flat files (+90 more)

### Community 10 - "teacide_page.tsx"
Cohesion: 0.12
Nodes (34): bytesOf(), pastedName(), SHOT_ACCEPT, shotError(), approvedCount(), areaError(), decisionOfKey(), evidenceError() (+26 more)

### Community 11 - "teach_store.spec.ts"
Cohesion: 0.07
Nodes (28): APP, audit(), auditNames(), Call, CHILD, Damage, deps(), EV0 (+20 more)

### Community 12 - "Spinner"
Cohesion: 0.09
Nodes (40): HOLD_FILES_SHOWN, accountsIn(), hasAccounts(), isGone(), isKnown(), needsAnswer(), NO_ACCOUNT, pickedOf() (+32 more)

### Community 13 - "Meetings"
Cohesion: 0.12
Nodes (16): Acceptance checks, Architecture, Decisions, Fields and their checks, Meetings, Not in this quest, Screens, Testing (+8 more)

### Community 14 - "Queue-tea: design"
Cohesion: 0.11
Nodes (18): Errands, Helpers, Not included, Priority and difficulty, Queue-tea: design, Settings, Test profiles, Testing (+10 more)

### Community 15 - "tasks_api.ts"
Cohesion: 0.08
Nodes (74): inGameWords(), Refusal, activeTask(), goBack(), lastNoteAt(), putBackNow(), putBackQuest(), notYet() (+66 more)

### Community 16 - "feedback.spec.tsx"
Cohesion: 0.07
Nodes (24): ACCOUNTS, BOARD, input(), open(), KNOWN, NEW, open(), TWO (+16 more)

### Community 17 - "record_source.ts"
Cohesion: 0.06
Nodes (53): p, onDisk(), fileOf(), logged, NOW, onDisk(), seed(), stored() (+45 more)

### Community 18 - "main.ts"
Cohesion: 0.04
Nodes (64): BUSY_PROBE, COPY_LIMIT, FORBIDDEN_GIT, GH_CODE_WAIT_MS, GH_LOGIN_WAIT_MS, GH_PATHS, LOG_FILE, RESTART_FILE (+56 more)

### Community 19 - "version.test.mjs"
Cohesion: 0.08
Nodes (35): env, run, server, Task 2: The layer check, checkLayers(), CLAUDE_MAY(), cyclesIn(), edgeProblem() (+27 more)

### Community 20 - "helper_card.tsx"
Cohesion: 0.07
Nodes (40): CHOICES, clip(), ConcileChoice, ConcileDecision, concileReport, DECISION_LIMITS, decisionOf(), isPath() (+32 more)

### Community 21 - "workspace_store.ts"
Cohesion: 0.04
Nodes (102): HOME_GROUP_PAGE, Dragon(), PriorityTag(), allItemsOf(), canStartRow(), Dashboard, dashboardOf(), FIRST_NAV (+94 more)

### Community 22 - "recipe.ts"
Cohesion: 0.13
Nodes (24): cleanLine(), currentStage(), fromCheckpoint(), fromHandoff(), FromNote, hasNote(), helpersOf(), isInRoute() (+16 more)

### Community 23 - "designs_api.ts"
Cohesion: 0.32
Nodes (11): counted(), DesignsApi, DesignsDeps, fileOf(), folderArg(), idArg(), idsIn(), jsonOf() (+3 more)

### Community 24 - "vitest"
Cohesion: 0.04
Nodes (58): took(), createLogger(), fileSink(), stackOf(), attempt(), failed(), isForbiddenGit(), nodeHost() (+50 more)

### Community 25 - "t"
Cohesion: 0.09
Nodes (46): dayAndTime(), dayName(), dayOf(), isClaudeOut(), refillTime(), NOW, weekdayIndex(), weekdayOf() (+38 more)

### Community 26 - "Part 3: setting out and coming back"
Cohesion: 0.10
Nodes (20): After the first install, Part 3: setting out and coming back, Part 5: an app you can install, Review focus, Review focus, Review focus, Stage A: the quest in hand, in full, Stage B: the ways in (+12 more)

### Community 27 - "notes_api.ts"
Cohesion: 0.06
Nodes (72): Asked, Change, changeOf(), folderNameOf(), LINK_KINDS, linkOf(), Loaded, NotesApi (+64 more)

### Community 28 - "emptyRecord"
Cohesion: 0.05
Nodes (56): checkProposal(), CREDITS, creditsClaude(), isPath(), PROPOSAL_LIMITS, ProposalInput, ProposalProblem, proposeCommitUseCase() (+48 more)

### Community 29 - "calendar_items.ts"
Cohesion: 0.06
Nodes (50): APP, TASKS, CALENDAR_HOUR_PX, CALENDAR_MONTH_DOTS, CALENDAR_MONTH_ITEMS, CALENDAR_OPEN_HOUR, CALENDAR_OPEN_LEAD_PX, CALENDAR_WEEK_MIN_HOURS (+42 more)

### Community 30 - "engine_api.ts"
Cohesion: 0.04
Nodes (71): STAGE_SCALE, clockTime(), EVENING, MORNING, RENDERER, two(), Coins(), EggArt() (+63 more)

### Community 31 - "chronicle.ts"
Cohesion: 0.18
Nodes (19): chronicleOf(), dayBefore(), dayTimeOf(), hasTimeIn(), hasTimeThisWeek(), lineOf(), minutesIn(), minutesOf() (+11 more)

### Community 32 - "branch_api.ts"
Cohesion: 0.07
Nodes (99): abandonMerge(), BranchDeps, completeMerge(), freshReview(), messageOf(), openMergeFolder(), prepareMerge(), readBranch() (+91 more)

### Community 33 - "realms_api.spec.ts"
Cohesion: 0.21
Nodes (11): LOCK_RETRY_MS, LOCK_STALE_MS, held, LockBusy, LockDeps, olderThanStale(), ownerGone(), leave() (+3 more)

### Community 34 - "palette.ts"
Cohesion: 0.14
Nodes (28): PALETTE_NOTE_ROWS, PALETTE_SNIPPET, actions(), allQuests(), canRun(), creates(), entry(), filterPalette() (+20 more)

### Community 35 - "EngineApi"
Cohesion: 0.05
Nodes (105): Content(), Answer, ask(), EngineRead, useEngineRead(), manaLeft(), Props, State (+97 more)

### Community 36 - "file"
Cohesion: 0.04
Nodes (47): APP, change(), git(), onDisk(), run, stored(), paste(), APP (+39 more)

### Community 37 - "Task 3: Entities and pure rules"
Cohesion: 0.07
Nodes (38): Task 3: Entities and pure rules, Allowance, Band, Checkpoint, claude-code, CommandRun, CommitProposal, Difficulty (+30 more)

### Community 38 - "calendar_api.ts"
Cohesion: 0.11
Nodes (39): baseName(), CalendarApi, CalendarDeps, icsNameOf(), importItemsOf(), viewOf(), CalendarFile, calendarText() (+31 more)

### Community 39 - "design_files.ts"
Cohesion: 0.11
Nodes (30): DESIGNS, folders, approvalOf(), checkScene(), CommentsFile, isComment(), isNumberIn(), isObject() (+22 more)

### Community 40 - "teacide.ts"
Cohesion: 0.13
Nodes (26): auditOf(), isEvidence(), isFinding(), isIn(), isRaw(), Raw, storeOf(), str() (+18 more)

### Community 41 - "constants/constants.ts"
Cohesion: 0.05
Nodes (80): BREW_REACTION_MS, BREW_MOODS, BrewActivity, brewLineOf(), BrewMood, brewMoodOf(), BrewReaction, byName (+72 more)

### Community 42 - "constants/constants.ts"
Cohesion: 0.04
Nodes (82): GRAPH_CHARGE, GRAPH_DRAG_PX, GRAPH_FIT_PX, GRAPH_GRAVITY, GRAPH_HIT_PX, GRAPH_LABEL_CHARS, GRAPH_LABEL_ZOOM, GRAPH_LINK_DISTANCE (+74 more)

### Community 43 - "devDependencies"
Cohesion: 0.10
Nodes (20): devDependencies, d3-force, electron, electron-builder, electron-vite, @fontsource/marcellus, @fontsource/nunito-sans, jsdom (+12 more)

### Community 44 - "claude_code.ts"
Cohesion: 0.13
Nodes (33): appleScriptText(), bringForwardArgv(), claudeLine(), codexLine(), codexOptions(), codexPasteLine(), FORWARD_FOUND, FORWARD_MISSING (+25 more)

### Community 45 - "commit_guard.ts"
Cohesion: 0.15
Nodes (15): GIT_OPTIONS_WITH_VALUE, isCommitOrPush(), isRefused(), lex(), Lexed, readParens(), REFUSED_GIT, RESERVED (+7 more)

### Community 46 - "file_task.ts"
Cohesion: 0.17
Nodes (21): questOfNext(), Task 2: Filing and editing carry the choice, One engine, two hosts, cleared(), edited(), editTaskUseCase(), TaskEdit, withoutDue() (+13 more)

### Community 47 - "compilerOptions"
Cohesion: 0.12
Nodes (15): compilerOptions, isolatedModules, jsx, jsxImportSource, lib, module, moduleResolution, noEmit (+7 more)

### Community 48 - "Notes: the knowledge graph view"
Cohesion: 0.10
Nodes (19): Anti-goals, Approaches, Architecture, Clicking, Controls, Docs, Goals, Keys and screen readers (+11 more)

### Community 49 - "plan_pane.tsx"
Cohesion: 0.14
Nodes (20): ActSelect(), BulkBar(), Props, targetsOf(), Links(), PlanPane(), Points(), Props (+12 more)

### Community 50 - "Notes"
Cohesion: 0.08
Nodes (25): Acceptance checks, Answered, Architecture, Attachment boundaries and design choice, Attachments, Behaviour, Bookmarks, Decisions (+17 more)

### Community 51 - "constants/constants.ts"
Cohesion: 0.04
Nodes (66): CALENDAR_CLOCK_MS, CANVAS_DRAG_PX, CANVAS_EXCERPT, CANVAS_FIT_PX, CANVAS_STEP_PX, CANVAS_ZOOM_MAX, CANVAS_ZOOM_MIN, DRAG_SLOP_PX (+58 more)

### Community 52 - "branch_workflow.e2e.ts"
Cohesion: 0.32
Nodes (11): check(), commitSelected(), dialog(), git(), merge(), mergeButton(), openReview(), prepare() (+3 more)

### Community 53 - "reply"
Cohesion: 0.16
Nodes (25): clearAfterMerge(), freeFolderSpace(), readFolderSpace(), removeTaskFolder(), headsOf(), taskReads(), buildFoldersOf(), bytesOf() (+17 more)

### Community 54 - "teach/fixtures.ts"
Cohesion: 0.10
Nodes (31): evidence(), recordHash(), seal(), BASELINE, CANDIDATE, EVIDENCE, KINDS, MALFORMED (+23 more)

### Community 55 - "space_api.spec.ts"
Cohesion: 0.16
Nodes (12): addThree(), fill(), folderOf(), git(), Id, mergeIntoMain(), NOW, quest() (+4 more)

### Community 56 - "Shared Types (Task 1 writes them; every task uses them)"
Cohesion: 0.21
Nodes (12): Read, Shared Types (Task 1 writes them; every task uses them), Task 11: Live try, move and install, Task 2: The record, Task 3: Reading git and making branches, Task 5: Time and effort, Task 6: The docs log, Task 7: The message check (+4 more)

### Community 57 - "brew_robot.tsx"
Cohesion: 0.15
Nodes (11): BrewQuestCard(), ARM_UP, ARMS_DOWN, EYES, Paint, pixels(), Pose, Px (+3 more)

### Community 58 - "helpers_api.spec.ts"
Cohesion: 0.05
Nodes (33): ProcessRequest, ProcessResult, BREW_REFUSED_TOOLS, answered(), DRAFT, GREP, INIT, line() (+25 more)

### Community 59 - "band_host.tsx"
Cohesion: 0.10
Nodes (29): drawCup(), MOOD_COLOR, MOOD_WORD, stillCup(), saveDocsPath(), drawDocsPathBand(), AIR, body() (+21 more)

### Community 60 - "parse.ts"
Cohesion: 0.09
Nodes (25): RFC-8785, BUDGET_CAPS, BYTES, CREATED_PATTERN, LONE_SURROGATE, MAX_DEPTH, MAX_LIST, MAX_PAIRS (+17 more)

### Community 61 - "plan_changes.ts"
Cohesion: 0.10
Nodes (44): Applied, applyPlanChange(), bulk(), childQuest(), found(), linked(), mapIds(), moved() (+36 more)

### Community 62 - "Queue-tea: panel redesign"
Cohesion: 0.22
Nodes (8): Handoff card, Queue-tea: panel redesign, Shortcuts and palette, The images, described, The panel, top to bottom, What Rohan chose, What the panel can draw (this build's mod API), Where to change it

### Community 63 - "services/time.ts"
Cohesion: 0.05
Nodes (71): ctx, Task 10: The panel, the band, the status line and the commands, 1. The session's activity clock, Ctx, once(), running, Block, withBlock() (+63 more)

### Community 64 - "bookmark_page.ts"
Cohesion: 0.15
Nodes (10): BOOKMARK_AGENT, getOnce(), isPublicAddress(), lookupOf(), PRIVATE, PrivateHost, RANGES, readPage() (+2 more)

### Community 65 - "audit_reply.ts"
Cohesion: 0.14
Nodes (20): alternativesOf(), auditBlockOf(), auditOfReply(), AuditRead, Checked, Dropped, findingOf(), isRaw() (+12 more)

### Community 66 - "filing_controller.ts"
Cohesion: 0.08
Nodes (41): Audit: what the menu exposes of the engine, Order to fix them, Problems not on the list, Task 9: `conversation` and `message_check`, drawQuestion(), closeBand(), showBand(), checkMessage() (+33 more)

### Community 67 - "Scene"
Cohesion: 0.15
Nodes (17): AUTOSAVE_MS, commit(), History, historyOf(), redo(), undo(), SaveState, useAutosave() (+9 more)

### Community 68 - "commit-chai-n.md"
Cohesion: 0.25
Nodes (7): Branch names, Commits, Merging and pulling, Pull requests, The findings block, The rule you never bend, What you report

### Community 69 - "dependency_setup.ts"
Cohesion: 0.33
Nodes (8): dependencyKinds, DependencySetupRequired, inside(), inspectDependencies(), Lock, Package, quote(), sameDependencies()

### Community 70 - "queue_controller.ts"
Cohesion: 0.09
Nodes (54): Features, The eight items, Task 10: `tasks`: the queue side, DIFFICULTIES, addMessageUseCase(), togglePlayNextUseCase(), unblockTaskUseCase(), FILE_BAND_TEXT (+46 more)

### Community 71 - "brew_note.ts"
Cohesion: 0.23
Nodes (12): BREW_NOTE_FOLDER, brewNoteBody(), findingLineOf(), KIND_WORDS, line(), filedQuestsOf(), plain(), tasks (+4 more)

### Community 72 - "renderer/features/notes/domain/note_canvas.ts"
Cohesion: 0.08
Nodes (43): canvasOf(), canvasText(), edgeOf(), extrasOf(), isId(), isObject(), isPlace(), isSize() (+35 more)

### Community 73 - "observation.ts"
Cohesion: 0.15
Nodes (13): codexEvents, CodexObservation, commandOf(), parse(), Row, textOf(), cache, catalog (+5 more)

### Community 74 - "package.json"
Cohesion: 0.10
Nodes (17): author, description, license, main, name, private, productName, version (+9 more)

### Community 75 - "chai-pter.md"
Cohesion: 0.29
Nodes (6): Before you write, How you write, Keeping docs true, The findings block, What you don't do, What you report

### Community 76 - "ics_import.ts"
Cohesion: 0.12
Nodes (35): addDays(), appOf(), Clock, cut(), durationOf(), hashOf(), IcsRead, isRepeating() (+27 more)

### Community 77 - "recipe_panel.tsx"
Cohesion: 0.17
Nodes (22): checkTally(), isRecipeDetail(), progressOf(), RECIPE_DETAILS, recipeStatus, showsSteps(), showsTechnical(), IDS (+14 more)

### Community 78 - "plan_rules.spec.ts"
Cohesion: 0.09
Nodes (42): quests(), openCountOf(), Backlog, backlogOf(), dropBefore(), foldKey(), isSaga(), pointsOf() (+34 more)

### Community 79 - "design_editor.tsx"
Cohesion: 0.19
Nodes (26): Box, clamp(), copyWithIds(), duplicateLayer(), Handle, handlesOf(), layerOf(), mapLayers() (+18 more)

### Community 80 - "tea-dd.md"
Cohesion: 0.33
Nodes (5): How you work, Pick a test profile first, The findings block, What you never do, What you report

### Community 81 - "activity.ts"
Cohesion: 0.19
Nodes (16): log, STEP_SUBJECT_LIMIT, WAITING_LIMIT, ENDED, finishNotified(), fromOldLog(), isTime(), isWaiting() (+8 more)

### Community 82 - "scripts"
Cohesion: 0.15
Nodes (13): scripts, build, dev, e2e, e2e:packaged, install-app, package, package:stage (+5 more)

### Community 83 - "Branch workflow in Queue-tea"
Cohesion: 0.18
Nodes (11): Acceptance checks, Branch workflow in Queue-tea, Conflicts and recovery, Data and implementation boundaries, Implemented flow and validation, Keep the app update tied to integrated source, Screen layout, Status and motion (+3 more)

### Community 86 - "notes_backup.spec.ts"
Cohesion: 0.10
Nodes (25): change(), created(), data(), exported(), fillRealm(), historyCount(), LOOSE, NOW (+17 more)

### Community 89 - "realms_api.spec.ts"
Cohesion: 0.08
Nodes (20): Account, plantGh(), statusOf(), APP, dayBefore(), fileOf(), records(), won() (+12 more)

### Community 90 - "calendar_days.ts"
Cohesion: 0.19
Nodes (25): addDays(), addMonths(), CALENDAR_MODES, CalendarMode, dayOfNumber(), monthStartOf(), monthWeeksOf(), numberOf() (+17 more)

### Community 91 - "Spinner"
Cohesion: 0.09
Nodes (33): ACTIVITY_REFRESH_MS, LINES_REFRESH_MS, AttachmentInput(), bytesOf(), NoteAttachment(), Props, State, Spinner() (+25 more)

### Community 92 - "App"
Cohesion: 0.08
Nodes (24): App(), moodOf(), open(), tabOf(), useHour(), open(), open(), ACTIVE (+16 more)

### Community 93 - "settings_api.ts"
Cohesion: 0.11
Nodes (30): GithubApi, accountsOf(), codeOf(), GhAccount, gitProtocolOf(), isGithubLogin(), rawAccounts(), cleanHomeNav() (+22 more)

### Community 94 - "Designs tab"
Cohesion: 0.09
Nodes (22): How you judge, How you label a finding, On a quest, What you answer without a quest, What you look at, outcome(), version(), sources() (+14 more)

### Community 95 - "tasks_controller.ts"
Cohesion: 0.03
Nodes (144): codexOperations(), CodexRefusal, readable(), Global constraints, Guild helpers on tasks: implementation plan, Review focus, Task 4: The turn's instruction and the first message, Task 5: Noting helper runs and the reminder at done (+136 more)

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
Cohesion: 0.10
Nodes (32): ownUidOf(), changeIn(), dateOf(), eventLines(), ICS_PRODID, IcsExportContext, icsOf(), localOf() (+24 more)

### Community 101 - "plan_board.ts"
Cohesion: 0.12
Nodes (32): BoardCard, BoardLane, boardOf(), countIn(), DONE_SHOWN, emptyColumns(), FOLD_ORDER, folded() (+24 more)

### Community 102 - "teacide_api.ts"
Cohesion: 0.17
Nodes (20): BrewSent, EvidenceInput, evidenceInputOf(), idOf(), plain(), setupOf(), TeacideApi, TeacideDeps (+12 more)

### Community 103 - "Task Log"
Cohesion: 0.40
Nodes (4): 2026-11-03, 2026-11-05, 2026-11-06, Task Log

### Community 104 - "plan.ts"
Cohesion: 0.15
Nodes (34): rowsOf(), blocksOf(), bulkOpOf(), byIdOf(), childrenIn(), compareSiblings(), containerOf(), filtersOf() (+26 more)

### Community 105 - "Gaps"
Cohesion: 0.18
Nodes (11): G10. Smaller ones, G1. Work outside Claude Code counts nothing, G2. A gap over the limit counts zero, not the limit, G3. A long tool call counts zero, G4. Time sticks to Elsewhere after a quick question, G5. Parallel sessions add up, G6. Errands count on the quest, G7. A session that ends abruptly loses its unsaved minutes (+3 more)

### Community 107 - "ref_claude_code"
Cohesion: 0.07
Nodes (83): readChoices(), Task 11: `tasks`: the task's own cycle, Task 7: Split the menu and the band in place, Task 8: `tea_cup`, `history`, `settings` and the Brew view, 4.5 New task, and Add child task inline, drawHelp(), HELP_KEYS, drawHome() (+75 more)

### Community 108 - "vitest"
Cohesion: 0.12
Nodes (20): click(), one, open(), openReview(), two, view, click(), open() (+12 more)

### Community 109 - "Roadmap: the outside review, checked against the code"
Cohesion: 0.17
Nodes (9): 1. The board: Backlog, In progress, Blocked, Done, 2. Recoverable tasks, 3. Checkpoints in place of the handoff note, Plan: the board, recoverable tasks and checkpoints, Later, Next: smarter filing, Not planned, Roadmap: the outside review, checked against the code (+1 more)

### Community 110 - "useWindowKeys"
Cohesion: 0.12
Nodes (26): isModalOpen(), isTopModal(), useKeys(), useModalKeys(), useWindowKeys(), Badge(), badgeOf(), Props (+18 more)

### Community 111 - "brewquest_api.ts"
Cohesion: 0.07
Nodes (43): OutputSink, running, stopProcesses(), streamProcess(), TREE, nodeUserGit(), UserGit, UserGitAction (+35 more)

### Community 112 - "brew_reply.ts"
Cohesion: 0.06
Nodes (60): BRIEF_LIMITS, BriefInput, briefOf(), clip(), CONTEXT_FILES, DRAFT_BLOCK, EXAMPLE, fenced() (+52 more)

### Community 113 - "Part A: the mod"
Cohesion: 0.10
Nodes (21): Global constraints, Part A: the mod, Part B: the app, Review focus, Task 10: the window's frame, Task 11: Home and Quests, read-only, Task 12: seen working, Task 1: the file seam (+13 more)

### Community 114 - ".line-check-NZS8Gw/tsconfig.json"
Cohesion: 0.50
Nodes (3): extends, include, ../tsconfig.json

### Community 115 - "Helper policies"
Cohesion: 0.11
Nodes (18): timed(), report(), Boundaries, Commands and tools, Helpers and companion skills, Queue-tea in Codex, Standalone setup for CLI, desktop or IDE, Start from Queue-tea (+10 more)

### Community 116 - "mana_api.ts"
Cohesion: 0.14
Nodes (24): activeOf(), allowanceOf(), NOW, ManaActive, ManaAllowance, Task 3: session files, optionsIn(), readSessions() (+16 more)

### Community 117 - "view_store.ts"
Cohesion: 0.07
Nodes (28): allowanceAtom, bandAtom, bandQueueAtom, blockingAtom, budgetAtom, busyAtom, canContinueAtom, checkedAtom (+20 more)

### Community 118 - "projectView"
Cohesion: 0.10
Nodes (17): readable(), ok(), open(), VIEW, ACTIVE, HOLD, moved(), open() (+9 more)

### Community 119 - "brew_lessons.ts"
Cohesion: 0.15
Nodes (22): keepOutcome(), OutcomeDeps, outcomesFolder(), pathOf(), readOutcomes(), FIELDS, isCount(), keptOf() (+14 more)

### Community 120 - "server.spec.ts"
Cohesion: 0.06
Nodes (49): log, main(), loadCodexContext(), codexSkills(), companionSkills(), files, helperBody(), helperDefinition() (+41 more)

### Community 121 - "designs.e2e.ts"
Cohesion: 0.17
Nodes (12): APP, CHART, designFile(), errors, json(), layerOn(), onDisk(), PAIR (+4 more)

### Community 122 - "Dialog"
Cohesion: 0.05
Nodes (69): DEFAULT_LOG_PATH, FOCUS_SETTLE_MS, XP_BY_DIFFICULTY, Dialog(), Props, Deciding(), Going(), open() (+61 more)

### Community 123 - "Queue-tea, the workspace app"
Cohesion: 0.33
Nodes (6): Branch review and merge, Check it, Flavors, Install it, Queue-tea, the workspace app, Run it

### Community 124 - "library_api.ts"
Cohesion: 0.20
Nodes (20): bookOf(), isPageCount(), LibraryApi, LibraryDeps, pageIn(), addBook(), changed(), emptyLibrary() (+12 more)

### Community 125 - "Host"
Cohesion: 0.07
Nodes (71): Task 5: The shared resources' data and controllers, File Structure, Global Constraints, Queue-tea Implementation Plan, Review Focus, Task 8: The task flow, Already built, 4.2 Tasks, with a feature in the detail pane (+63 more)

### Community 126 - "Calendar"
Cohesion: 0.22
Nodes (9): Acceptance checks, Architecture, Calendar, Decisions, Fields and their checks, Not in this quest, Screens, The calendar file (+1 more)

### Community 127 - "plan_filters.tsx"
Cohesion: 0.20
Nodes (17): Tick(), filterCount(), isChanged(), removeView(), sameFilters(), sameName(), saveView(), state (+9 more)

### Community 128 - "4. Screens"
Cohesion: 0.11
Nodes (19): 4.0 The Tasks layout decision, 4.10 History (here: All projects, last week), 4.11 Usage & time, 4.12 Settings, 4.13 Guild Hall, formerly the Tea Room, 4.14 First run with no projects, 4.15 The failed record, 4.16 States across screens (+11 more)

### Community 129 - "test_support.ts"
Cohesion: 0.13
Nodes (16): open(), pending(), QUEST, CHRONICLE, DESIGNS, GAME, helperJob(), HOARD (+8 more)

### Community 130 - "Design"
Cohesion: 0.11
Nodes (17): Acceptance criteria, Bulk edits, Design, For developers, Goal, How it works, Keys and focus, Limits (+9 more)

### Community 131 - "A task's life"
Cohesion: 0.22
Nodes (9): A task's life, Codex in place of Claude Code, Coming back later, Features, Filing a task, Finishing a task, Parallel quests and branches, Putting a task back (+1 more)

### Community 132 - "game.ts"
Cohesion: 0.19
Nodes (18): actualOf(), countBadge(), dayOf(), gameOf(), hourOf(), levelOf(), nextDay(), runsOf() (+10 more)

### Community 133 - "design_forms.ts"
Cohesion: 0.11
Nodes (25): colourError(), commentError(), Drafted, draftOf(), labelError(), lineOf(), NextErrors, NextField (+17 more)

### Community 134 - "records.ts"
Cohesion: 0.08
Nodes (29): host, log, Plan, real, store, Envelope, Evidence, EXPERIMENT_STATES (+21 more)

### Community 135 - "audit_brief.ts"
Cohesion: 0.19
Nodes (17): AUDIT_BRIEF_LIMITS, AuditBriefInput, auditBriefOf(), evidenceLabel(), findingLimitOf(), heldOf(), inTag(), lookAgainOf() (+9 more)

### Community 136 - "ref_node_child_process"
Cohesion: 0.07
Nodes (38): esbuild, writeBundle(), Deps, setup(), updateService(), majorOf(), setup(), updateWatch() (+30 more)

### Community 137 - "Queue-tea"
Cohesion: 0.25
Nodes (8): Commands, Develop, Helpers, Install, License, Queue-tea, Settings, What it does

### Community 138 - "project_views.ts"
Cohesion: 0.18
Nodes (20): activeOf(), BRANCH_ORDER, criteriaByParentOf(), difficultyOf(), entryOf(), minutesOf(), openQuestCount(), parentLine() (+12 more)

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

### Community 143 - "plan_calendar.spec.tsx"
Cohesion: 0.10
Nodes (15): ACTIVE, BOARD, FIRST, HELD, open(), RECIPE, CALL, NOW (+7 more)

### Community 144 - "Tea-cide — Human-Centric Design & Decision Intelligence Helper"
Cohesion: 0.11
Nodes (18): 10. Structured Audit Findings, 11. Queue-Tea UI Integration, 12. BrewQuest Integration, 13. Tea-DD Integration, 14. Independent Reviewer Context, 15. Realm-Specific Memory and Audit History, 17. Performance and Resource Management, 18. Safety and Execution Boundaries (+10 more)

### Community 145 - "app_menu.ts"
Cohesion: 0.14
Nodes (16): appMenu(), command(), letter(), Send, items(), menu(), named(), TAB_LABELS (+8 more)

### Community 146 - "Queue-tea architecture"
Cohesion: 0.17
Nodes (12): chronicle(), AppError, 1. The shape of the mod, 2. Rules, 3. The layers, in a picture, 4. Pressing Start, step by step, 6. The app: frontend, backend and storage, 7. Tests (+4 more)

### Community 147 - "Architecture"
Cohesion: 0.06
Nodes (35): claude(), BrewQuest: from a note to quests, Filing, Learning from your reviews, Limits, Q09's child quests, The review, What it reads (+27 more)

### Community 148 - "designs.spec.tsx"
Cohesion: 0.18
Nodes (7): designsOf(), ok(), readEach(), ready(), scene(), versionOf(), NUDGE_PX

### Community 149 - "mocha-mockup.md"
Cohesion: 0.33
Nodes (5): Drafting a version for the Designs tab, How you work, The findings block, What you don't do, What you report

### Community 150 - "quest"
Cohesion: 0.12
Nodes (16): one(), one(), BOARD, NOTES, ok(), open(), ADMINS, CHOICES (+8 more)

### Community 151 - "ref_node_path"
Cohesion: 0.03
Nodes (36): width(), APP, at, errors, fileTitled(), notesDir(), APP, FIRST (+28 more)

### Community 152 - "The quests"
Cohesion: 0.07
Nodes (29): Audits without a quest, Decisions, Filing these quests in Queue-tea, How it works, Limits, On a quest, Q13.10 Regression audits with before and after, Q13.11 Competitive review against products Rohan picks (+21 more)

### Community 153 - "calendar_files.tsx"
Cohesion: 0.06
Nodes (41): CALENDAR_IMPORT_ROWS, MENU_EDGE_PX, MENU_GAP_PX, SKY_POPOVER_ID, useDismiss(), Box, lift(), MenuButton() (+33 more)

### Community 154 - "Queue-tea: workspace app UI design"
Cohesion: 0.13
Nodes (16): options(), 1. Summary, 2.1 Chosen: "Jade Peaks", 2.2 The game layer, 2.3 Not chosen: "Tea House" (chosen 2026-10-27, replaced 2026-10-28), 2.4 Not chosen: "Neon Lab", 2.5 Not chosen: the other dragon directions (28 Oct), 2. Visual direction (+8 more)

### Community 155 - "shell.e2e.ts"
Cohesion: 0.05
Nodes (28): brewQuestDrafts(), brewQuestIsMissing(), line(), plantBrewQuest(), APP, errors, Filed, noteFiles() (+20 more)

### Community 156 - "flows.e2e.ts"
Cohesion: 0.15
Nodes (9): APP, change(), editTask(), git(), noRequests(), onDisk(), run, session() (+1 more)

### Community 157 - "home_page.spec.tsx"
Cohesion: 0.12
Nodes (11): BOARD, button(), group(), MAIN, MANA, open(), OTHER, PAUSED (+3 more)

### Community 158 - "Queue-tea: workspace app"
Cohesion: 0.12
Nodes (17): game(), Part 4: the rest of the screens, Review focus, Stage A: the pages that only read, Stage C: the board's tools, Stage D: the palette, the menu bar and the narrow window, Acceptance criteria, Build order, for the plan (+9 more)

### Community 159 - "finding_detail.tsx"
Cohesion: 0.20
Nodes (15): honestOf(), choicesOf(), shotsOf(), DECISION_ORDER, FindingDetail(), List(), Part(), Props (+7 more)

### Community 160 - "agents/brewquest.md"
Cohesion: 0.50
Nodes (3): Before you draft, How you draft, What you answer

### Community 161 - "inspector.tsx"
Cohesion: 0.19
Nodes (13): numberError(), DESIGN_FRAME, TextEdit(), Inspector(), InspectorProps, number(), Small(), WEIGHTS (+5 more)

### Community 162 - "teach_store.ts"
Cohesion: 0.12
Nodes (22): Change, Entry, Index, isIndex(), isKind(), isObject(), KINDS, openTeachStore() (+14 more)

### Community 163 - "teach_error.ts"
Cohesion: 0.09
Nodes (38): Composition and trust boundaries, The synthetic loop (TCH-04), HASH_PATTERN, Budget, Experiment, ModelPin, Profile, Receipt (+30 more)

### Community 164 - "notes.spec.tsx"
Cohesion: 0.10
Nodes (17): field(), HERE, leave(), memoryNotes(), ok(), open(), sheet(), SYNC (+9 more)

### Community 165 - "flows.spec.tsx"
Cohesion: 0.14
Nodes (13): BOARD, fromMore(), held(), hold(), MAIN, open(), OTHER, press() (+5 more)

### Community 166 - "emptyRecord"
Cohesion: 0.04
Nodes (50): APP, Box, git(), run, BUNDLE, git(), plist(), run (+42 more)

### Community 167 - "Guild helpers on tasks"
Cohesion: 0.12
Nodes (17): Keeping usage down, Telling the mod a task looks done, What the mod itself costs, Acceptance criteria, Decisions, Errors, Guild helpers on tasks, Out of scope (+9 more)

### Community 168 - "list_detail.e2e.ts"
Cohesion: 0.15
Nodes (6): APP, DETAIL_PARTS, isFocusInDetails(), openByKeys(), PAGES, TASKS

### Community 169 - "note_attachments.ts"
Cohesion: 0.26
Nodes (11): formatOf(), noteFiles(), attachmentError(), extensionOf(), NOTE_ATTACHMENTS, NOTE_FILE_ACCEPT, NOTE_FILE_LIMIT, NOTE_FILE_SCHEME (+3 more)

### Community 170 - "recipe_panel.spec.tsx"
Cohesion: 0.18
Nodes (8): DEFAULT_RECIPE_DETAIL, ORDER, recipe(), show(), forgetRecipeDetail(), RecipeDetailChoice, RecipeDetail, RecipeHelper

### Community 171 - "Home dashboard and quest navigation (Q06)"
Cohesion: 0.15
Nodes (13): Acceptance criteria, Design, Goal, Home dashboard and quest navigation (Q06), Keys, Limits, Narrow window, One layout, shared with Quests (+5 more)

### Community 172 - "board.spec.tsx"
Cohesion: 0.20
Nodes (5): BOARD, FIRST, open(), SAGA, SECOND

### Community 173 - "description_files.spec.tsx"
Cohesion: 0.29
Nodes (6): box(), drop(), open(), pane(), pick(), saved()

### Community 174 - "teacide_store.ts"
Cohesion: 0.24
Nodes (8): Sent, TeacideFlows, useTeacide(), listeners, onTrayChanged(), tellTrayChanged(), AuditProgress, AuditSetup

### Community 175 - "shell.spec.tsx"
Cohesion: 0.25
Nodes (6): BOARD, FIRST, key(), open(), palette(), SECOND

### Community 176 - "Part 2: edits"
Cohesion: 0.25
Nodes (8): Edit, Part 2: edits, Review focus, Task 1: the engine's three additions, Task 3: edits in the window, Task 4: the forms, Task 5: the board and the detail pane, Task 6: seen working

### Community 177 - "Calendar import and export with ICS"
Cohesion: 0.25
Nodes (8): Acceptance checks, Architecture, Calendar import and export with ICS, Decisions, Not in this quest, Screens, The calendar file, What the user can do

### Community 178 - "Time and mana tracking: audit (Q01.1)"
Cohesion: 0.25
Nodes (8): 2. Codex time, 3. Activity steps, 4. The time budget, Checking the record, Time and mana tracking: audit (Q01.1), What each child quest starts from, What is measured, Where it is kept

### Community 179 - "AT"
Cohesion: 0.48
Nodes (6): AT, checkpoint(), now(), run(), started(), step()

### Community 180 - "victory.ts"
Cohesion: 0.60
Nodes (5): xpOf(), isSagaWon(), kindOf(), newBadges(), victoryOf()

### Community 181 - "Scoped storage (TCH-05)"
Cohesion: 0.14
Nodes (16): add(), pending(), Activation, recovery and native release, Bounds, Damage and other Realms, Decisions and ownership, Experiment, bounds and decision, First pilot and reviewer rubric (+8 more)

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
Cohesion: 0.05
Nodes (60): ContentProps, MORE_PAGES, SheetProps, SheetView(), TABS, ALL, hrefOf(), MOVED (+52 more)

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

### Community 191 - "sky_time.ts"
Cohesion: 0.70
Nodes (3): skyAt(), skyOf(), SkyTime

### Community 192 - "parseRecord"
Cohesion: 0.50
Nodes (5): badCombination(), badField(), isObject(), parseRecord(), refusal()

### Community 193 - "5. Defect Detection Categories"
Cohesion: 0.29
Nodes (7): 5. Defect Detection Categories, A. Visual Design, B. Interaction and Behavioral Design, C. Usability and Cognitive Experience, D. Product Design, E. Accessibility, F. Responsive and Adaptive Design

### Community 194 - "Git modes"
Cohesion: 0.50
Nodes (4): Git modes, How it works, What blocked Git before (Q02.1), What Branches already covers, and what's left

### Community 195 - "Notes performance and guide"
Cohesion: 0.33
Nodes (6): Goal and limits, List behavior, Notes performance and guide, Open questions, Options, Verification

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
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1927 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `vitest` to `meeting_notes.ts`, `brew_quest.tsx`, `designs_api.spec.ts`, `quest_detail.tsx`, `event_form.ts`, `taste_sheet.tsx`, `teach_store.spec.ts`, `Spinner`, `tasks_api.ts`, `feedback.spec.tsx`, `record_source.ts`, `helper_card.tsx`, `workspace_store.ts`, `vitest`, `t`, `notes_api.ts`, `calendar_items.ts`, `engine_api.ts`, `chronicle.ts`, `branch_api.ts`, `realms_api.spec.ts`, `EngineApi`, `file`, `design_files.ts`, `constants/constants.ts`, `constants/constants.ts`, `claude_code.ts`, `reply`, `space_api.spec.ts`, `brew_robot.tsx`, `helpers_api.spec.ts`, `plan_changes.ts`, `services/time.ts`, `bookmark_page.ts`, `audit_reply.ts`, `Scene`, `brew_note.ts`, `renderer/features/notes/domain/note_canvas.ts`, `package.json`, `recipe_panel.tsx`, `plan_rules.spec.ts`, `design_editor.tsx`, `activity.ts`, `notes_backup.spec.ts`, `realms_api.spec.ts`, `calendar_days.ts`, `Spinner`, `App`, `ics.spec.ts`, `plan_board.ts`, `plan.ts`, `brewquest_api.ts`, `brew_reply.ts`, `mana_api.ts`, `projectView`, `brew_lessons.ts`, `server.spec.ts`, `Dialog`, `library_api.ts`, `plan_filters.tsx`, `test_support.ts`, `game.ts`, `design_forms.ts`, `audit_brief.ts`, `ref_node_child_process`, `plan_calendar.spec.tsx`, `app_menu.ts`, `designs.spec.tsx`, `quest`, `ref_node_path`, `calendar_files.tsx`, `home_page.spec.tsx`, `notes.spec.tsx`, `flows.spec.tsx`, `emptyRecord`, `recipe_panel.spec.tsx`, `board.spec.tsx`, `description_files.spec.tsx`, `shell.spec.tsx`, `AT`, `app.tsx`, `tokens.spec.ts`, `sky_time.ts`?**
  _High betweenness centrality (0.119) - this node is a cross-community bridge._
- **What connects `../tsconfig.json`, `RFC-5545`, `RFC-5545` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `meeting_notes.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.07365967365967366 - nodes in this community are weakly interconnected._
- **Why does `Tea-cide — Human-Centric Design & Decision Intelligence Helper` connect `Tea-cide — Human-Centric Design & Decision Intelligence Helper` to `5. Defect Detection Categories`, `19. Implementation Strategy`, `8. Audit Modes`, `16. Example Evaluation Scenarios`, `7. Human Perspective Simulation`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **Should `scope.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08072707832130446 - nodes in this community are weakly interconnected._
- **Why does `The recipe panel` connect `The recipe panel` to `workspace-app.md`, `recipe_panel.tsx`, `recipe.ts`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._
- **Should `brew_quest.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.09025974025974026 - nodes in this community are weakly interconnected._