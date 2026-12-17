# Graph Report - tch-06-import-first  (2026-12-17)

## Corpus Check
- 914 files · ~1,084,994 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 20 file(s) not represented in the graph (top: .css 12, (none) 4, .pen 4)

## Summary
- 6533 nodes · 22403 edges · 187 communities (179 shown, 8 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 1029 edges (avg confidence: 0.92)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `8c9bf595`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- meeting_notes.ts
- hoard_page.tsx
- reply
- brew_quest.tsx
- designs_api.spec.ts
- evidence_import.ts
- event_form.ts
- taste_sheet.tsx
- tasksDepsOf
- project_views.ts
- teacide_page.tsx
- teach_store.spec.ts
- Spinner
- Using Notes
- Queue-tea: design
- tasks_api.ts
- design_files.ts
- record_source.ts
- main.ts
- version.test.mjs
- checkpoints.ts
- workspace_store.ts
- recipe.ts
- main
- vitest
- helpers_api.spec.ts
- Part 3: setting out and coming back
- notes_api.ts
- ref_claude_code
- calendar_items.ts
- engine_api.ts
- codex_source.ts
- branch_api.ts
- start_api.spec.ts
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
- modal_focus.ts
- compilerOptions
- Notes: the knowledge graph view
- bulk_bar.tsx
- Notes
- list_detail.spec.tsx
- branch_workflow.e2e.ts
- space_source.ts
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
- services/brewmark.ts
- commit-chai-n.md
- dependency_setup.ts
- queue_controller.ts
- brew_note.ts
- renderer/features/notes/domain/note_canvas.ts
- scene_edits.ts
- package.json
- chai-pter.md
- ics_import.ts
- UI refinement
- plan_rules.spec.ts
- design_editor.tsx
- tea-dd.md
- ranking.ts
- scripts
- brew_brief.ts
- tsconfig.json
- install_app.sh
- notes_backup.spec.ts
- brew_draft.ts
- calendar_days.ts
- quest_detail.tsx
- vitest
- github_api.ts
- Designs tab
- tasks_controller.ts
- Time and mana tracking: proposed design (Q01)
- Branch workflow completion — 5 November 2026
- chronicle.ts
- release_guard.d.mts
- ics.spec.ts
- plan_board.ts
- teacide_api.ts
- Task Log
- plan.ts
- Gaps
- workspace-app.md
- register.tsx
- opening_api.ts
- Roadmap: the outside review, checked against the code
- Queue-tea: workspace app UI design
- brewquest_api.ts
- brew_reply.ts
- Part B: the app
- .line-check-NZS8Gw/tsconfig.json
- Helper policies
- mana_api.ts
- view_store.ts
- week_panel.tsx
- brew_lessons.ts
- server.spec.ts
- main/features/notes/domain/note_canvas.ts
- Dialog
- Queue-tea, the workspace app
- library_api.ts
- Host
- Calendar
- plan_filters.tsx
- release_guard.mjs
- helper_card.tsx
- Design
- A task's life
- game.ts
- design_forms.ts
- records.ts
- audit_brief.ts
- ref_node_child_process
- Queue-tea
- sky_dial.tsx
- inspector.tsx
- The Academy: entry, states and action rules
- daily_notes.e2e.ts
- The recipe panel
- list_detail.tsx
- Tea-cide — Human-Centric Design & Decision Intelligence Helper
- Tea-concile
- Queue-tea architecture
- Architecture
- designs.spec.tsx
- Branch workflow in Queue-tea
- activity.ts
- AT
- The quests
- menu_button.tsx
- app_menu.ts
- @playwright/test
- brew_drafts.ts
- Calendar import and export with ICS
- Designs tab
- mocha-mockup.md
- agents/brewquest.md
- Tea-Concile
- teach_store.ts
- teach_error.ts
- Task 2: Filing and editing carry the choice
- description_files.ts
- emptyRecord
- Guild helpers on tasks
- list_detail.e2e.ts
- presentation/widgets/read_view.spec.tsx
- Meetings
- Home dashboard and quest navigation (Q06)
- agents/tea-concile.md
- Tea-cide workspace: design record
- Part 2: edits
- ui.test.tsx
- app.tsx
- tokens.spec.ts
- 8. Audit Modes
- 16. Example Evaluation Scenarios
- 7. Human Perspective Simulation
- Merge-check dependency setup
- 5. Defect Detection Categories
- Git modes
- 19. Implementation Strategy
- overrides

## God Nodes (most connected - your core abstractions)
1. `t` - 182 edges
2. `vitest` - 180 edges
3. `Refusal` - 148 edges
4. `preact` - 112 edges
5. `emptyRecord()` - 112 edges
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

## Communities (187 total, 8 thin omitted)

### Community 0 - "meeting_notes.ts"
Cohesion: 0.07
Nodes (57): meetingOf(), MEETING, jsonOr(), meetingLines(), NoteFile, noteText(), OWNED, parseNote() (+49 more)

### Community 1 - "hoard_page.tsx"
Cohesion: 0.12
Nodes (20): STAGE_SCALE, Coins(), EggArt(), MEDALS, Sky(), StageArt(), FIRST_LEVEL, STAGES (+12 more)

### Community 2 - "reply"
Cohesion: 0.10
Nodes (55): projectsFolder(), GAME_WORDS, MESSAGES, reply(), showBranchFolder(), readChronicle(), GameDeps, readGame() (+47 more)

### Community 3 - "brew_quest.tsx"
Cohesion: 0.10
Nodes (44): countOf(), criteriaError(), criteriaOf(), errorsOf(), Filed, filedIn(), filedKeysOf(), hasErrors() (+36 more)

### Community 4 - "designs_api.spec.ts"
Cohesion: 0.11
Nodes (16): COMMENTS, data(), git(), gitEnv, json(), NOW, onDisk(), PAIR (+8 more)

### Community 5 - "evidence_import.ts"
Cohesion: 0.07
Nodes (40): Transitions, CURATED_PROVENANCES, EVIDENCE_ID_DIGITS, EVIDENCE_ID_PREFIX, LINE_BREAK, OBSERVATION_LABEL, QUEST_PARTS, QUEST_SOURCE_PREFIX (+32 more)

### Community 6 - "event_form.ts"
Cohesion: 0.16
Nodes (27): dayError(), EVENT_FIELDS, EventErrors, EventField, EventForm, eventInputOf(), lengthError(), newEventForm() (+19 more)

### Community 7 - "taste_sheet.tsx"
Cohesion: 0.10
Nodes (29): askNotes(), listeners, NotesAsk, childNote(), CHOICE_KEYS, CHOICES, RANK, rowOf() (+21 more)

### Community 8 - "tasksDepsOf"
Cohesion: 0.09
Nodes (51): 5. Features, shared resources and the core, Features, Shared resources, Task 5: The shared resources' data and controllers, Task 9: Keeping usage down, once(), running, pad() (+43 more)

### Community 9 - "project_views.ts"
Cohesion: 0.14
Nodes (27): minutesOf(), parentQuestsOf(), planRealmOf(), statusOf(), activeOf(), BRANCH_ORDER, criteriaByParentOf(), difficultyOf() (+19 more)

### Community 10 - "teacide_page.tsx"
Cohesion: 0.08
Nodes (53): HelperBot(), PIXELS, PROPS, bytesOf(), pastedName(), SHOT_ACCEPT, shotError(), approvedCount() (+45 more)

### Community 11 - "teach_store.spec.ts"
Cohesion: 0.07
Nodes (28): APP, audit(), auditNames(), Call, CHILD, Damage, deps(), EV0 (+20 more)

### Community 12 - "Spinner"
Cohesion: 0.12
Nodes (32): accountsIn(), hasAccounts(), isGone(), isKnown(), needsAnswer(), NO_ACCOUNT, pickedOf(), account() (+24 more)

### Community 13 - "Using Notes"
Cohesion: 0.33
Nodes (6): Files and shortcuts, Find a note in a large realm, From a rough idea to a saga, Organize and connect, Save and recover, Using Notes

### Community 14 - "Queue-tea: design"
Cohesion: 0.06
Nodes (32): Commands, Effort, Errands, Helpers, Keys, Not included, Priority and difficulty, Queue-tea: design (+24 more)

### Community 15 - "tasks_api.ts"
Cohesion: 0.08
Nodes (69): inGameWords(), Refusal, activeTask(), goBack(), lastNoteAt(), putBackNow(), putBackQuest(), notYet() (+61 more)

### Community 16 - "design_files.ts"
Cohesion: 0.21
Nodes (17): approvalOf(), checkScene(), isComment(), isNumberIn(), isObject(), isText(), Json, layerFault() (+9 more)

### Community 17 - "record_source.ts"
Cohesion: 0.06
Nodes (55): p, onDisk(), AS_OF_27_OCT, NOW, record(), onDisk(), game(), The BrewMark archive (+47 more)

### Community 18 - "main.ts"
Cohesion: 0.04
Nodes (71): BOOKMARK_AGENT, BUSY_PROBE, COPY_LIMIT, FORBIDDEN_GIT, GH_CODE_WAIT_MS, GH_LOGIN_WAIT_MS, GH_PATHS, LOG_FILE (+63 more)

### Community 19 - "version.test.mjs"
Cohesion: 0.11
Nodes (28): Task 2: The layer check, checkLayers(), CLAUDE_MAY(), cyclesIn(), edgeProblem(), importsOf(), isData(), isTypeOnly() (+20 more)

### Community 20 - "checkpoints.ts"
Cohesion: 0.11
Nodes (26): The review points, assistantRepositoryImpl(), Reply, AssistantRepository, factsNow(), HandoffDeps, HandoffResult, writeHandoffUseCase() (+18 more)

### Community 21 - "workspace_store.ts"
Cohesion: 0.04
Nodes (114): GROWS_AT, HOME_BADGES, HOME_GROUP_PAGE, GAME, Totals, totalsOf(), Dragon(), GoldReward() (+106 more)

### Community 22 - "recipe.ts"
Cohesion: 0.13
Nodes (24): cleanLine(), currentStage(), fromCheckpoint(), fromHandoff(), FromNote, hasNote(), helpersOf(), isInRoute() (+16 more)

### Community 23 - "main"
Cohesion: 0.10
Nodes (25): main(), Forms, Repository Rules, Visual artifacts, Writing code, Duet execution audit, Root cause, What changed (+17 more)

### Community 24 - "vitest"
Cohesion: 0.04
Nodes (62): WATCH_SETTLE_MS, took(), createLogger(), stackOf(), attempt(), failed(), isForbiddenGit(), nodeHost() (+54 more)

### Community 25 - "helpers_api.spec.ts"
Cohesion: 0.07
Nodes (25): APP, CHART, designFile(), errors, json(), layerOn(), onDisk(), PAIR (+17 more)

### Community 26 - "Part 3: setting out and coming back"
Cohesion: 0.08
Nodes (25): After the first install, Part 3: setting out and coming back, Part 4: the rest of the screens, Part 5: an app you can install, Review focus, Review focus, Review focus, Review focus (+17 more)

### Community 27 - "notes_api.ts"
Cohesion: 0.05
Nodes (88): noteFileResponse(), Asked, askedOf(), Change, changeOf(), folderNameOf(), linesOf(), LINK_KINDS (+80 more)

### Community 28 - "ref_claude_code"
Cohesion: 0.05
Nodes (57): checkProposal(), CREDITS, creditsClaude(), isPath(), PROPOSAL_LIMITS, ProposalInput, ProposalProblem, Proposed (+49 more)

### Community 29 - "calendar_items.ts"
Cohesion: 0.08
Nodes (46): CALENDAR_MONTH_DOTS, CALENDAR_MONTH_ITEMS, CALENDAR_OPEN_LEAD_PX, CALENDAR_WEEK_MIN_HOURS, AGENDA_DAYS, CalendarItem, compare(), DotKind (+38 more)

### Community 30 - "engine_api.ts"
Cohesion: 0.05
Nodes (62): clockTime(), EVENING, MORNING, RENDERER, two(), isClaudeOut(), manaLeft(), refillTime() (+54 more)

### Community 31 - "codex_source.ts"
Cohesion: 0.17
Nodes (10): codexEvents, CodexObservation, commandOf(), parse(), Row, textOf(), cache, catalog (+2 more)

### Community 32 - "branch_api.ts"
Cohesion: 0.07
Nodes (98): abandonMerge(), BranchDeps, completeMerge(), freshReview(), messageOf(), openMergeFolder(), prepareMerge(), readBranch() (+90 more)

### Community 33 - "start_api.spec.ts"
Cohesion: 0.05
Nodes (44): LOCK_RETRY_MS, LOCK_STALE_MS, held, LockDeps, olderThanStale(), ownerGone(), leave(), lock() (+36 more)

### Community 34 - "palette.ts"
Cohesion: 0.12
Nodes (32): PALETTE_NOTE_ROWS, PALETTE_SNIPPET, actions(), allQuests(), canRun(), creates(), entry(), filterPalette() (+24 more)

### Community 35 - "EngineApi"
Cohesion: 0.03
Nodes (131): Content(), Answer, ask(), EngineRead, useEngineRead(), NoteAttachment(), Props, State (+123 more)

### Community 36 - "file"
Cohesion: 0.04
Nodes (45): APP, change(), git(), onDisk(), run, stored(), APP, onDisk() (+37 more)

### Community 37 - "Task 3: Entities and pure rules"
Cohesion: 0.07
Nodes (37): Task 3: Entities and pure rules, Allowance, Band, Checkpoint, claude-code, CommandRun, CommitProposal, Difficulty (+29 more)

### Community 38 - "calendar_api.ts"
Cohesion: 0.12
Nodes (39): baseName(), CalendarApi, CalendarDeps, icsNameOf(), importItemsOf(), viewOf(), CalendarFile, calendarText() (+31 more)

### Community 39 - "design_files.ts"
Cohesion: 0.09
Nodes (33): counted(), DesignsApi, DesignsDeps, fileOf(), folderArg(), idArg(), idsIn(), jsonOf() (+25 more)

### Community 40 - "teacide.ts"
Cohesion: 0.13
Nodes (26): auditOf(), isEvidence(), isFinding(), isIn(), isRaw(), Raw, storeOf(), str() (+18 more)

### Community 41 - "constants/constants.ts"
Cohesion: 0.06
Nodes (83): BREW_REACTION_MS, NEW_NOTE_SHORTCUT, NOTE_BREW_DRAG_TYPE, BREW_MOODS, BrewActivity, brewLineOf(), BrewMood, brewMoodOf() (+75 more)

### Community 42 - "constants/constants.ts"
Cohesion: 0.04
Nodes (90): GRAPH_CHARGE, GRAPH_DRAG_PX, GRAPH_FIT_PX, GRAPH_GRAVITY, GRAPH_HIT_PX, GRAPH_LABEL_CHARS, GRAPH_LABEL_ZOOM, GRAPH_LINK_DISTANCE (+82 more)

### Community 43 - "devDependencies"
Cohesion: 0.10
Nodes (20): devDependencies, d3-force, electron, electron-builder, electron-vite, @fontsource/marcellus, @fontsource/nunito-sans, jsdom (+12 more)

### Community 44 - "claude_code.ts"
Cohesion: 0.07
Nodes (56): appleScriptText(), bringForwardArgv(), claudeLine(), codexLine(), codexOptions(), codexPasteLine(), FORWARD_FOUND, FORWARD_MISSING (+48 more)

### Community 45 - "commit_guard.ts"
Cohesion: 0.15
Nodes (15): GIT_OPTIONS_WITH_VALUE, isCommitOrPush(), isRefused(), lex(), Lexed, readParens(), REFUSED_GIT, RESERVED (+7 more)

### Community 46 - "modal_focus.ts"
Cohesion: 0.09
Nodes (35): CALENDAR_IMPORT_ROWS, FOCUS_SETTLE_MS, Props, canTakeFocus(), closeOpenModals(), coverBehind(), focusDialog(), focusFallback() (+27 more)

### Community 47 - "compilerOptions"
Cohesion: 0.12
Nodes (15): compilerOptions, isolatedModules, jsx, jsxImportSource, lib, module, moduleResolution, noEmit (+7 more)

### Community 48 - "Notes: the knowledge graph view"
Cohesion: 0.10
Nodes (19): Anti-goals, Approaches, Architecture, Clicking, Controls, Docs, Goals, Keys and screen readers (+11 more)

### Community 49 - "bulk_bar.tsx"
Cohesion: 0.28
Nodes (8): ActSelect(), BulkBar(), Props, targetsOf(), BulkOp, PLAN_DIFFICULTIES, PLAN_PRIORITIES, PlanTarget

### Community 50 - "Notes"
Cohesion: 0.08
Nodes (25): Acceptance checks, Answered, Architecture, Attachment boundaries and design choice, Attachments, Behaviour, Bookmarks, Decisions (+17 more)

### Community 51 - "list_detail.spec.tsx"
Cohesion: 0.26
Nodes (9): listDetailModeOf(), Page(), PausePage(), resize(), setWidth(), Sheet(), SheetBody(), useListDetail() (+1 more)

### Community 52 - "branch_workflow.e2e.ts"
Cohesion: 0.32
Nodes (11): check(), commitSelected(), dialog(), git(), merge(), mergeButton(), openReview(), prepare() (+3 more)

### Community 53 - "space_source.ts"
Cohesion: 0.17
Nodes (25): clearAfterMerge(), freeFolderSpace(), readFolderSpace(), removeTaskFolder(), headsOf(), taskReads(), buildFoldersOf(), bytesOf() (+17 more)

### Community 54 - "teach/fixtures.ts"
Cohesion: 0.10
Nodes (27): EXPERIMENT_STATES, Kind, LESSON_STATES, BASELINE, CANDIDATE, deepFreeze(), EVIDENCE, KINDS (+19 more)

### Community 55 - "space_api.spec.ts"
Cohesion: 0.16
Nodes (12): addThree(), fill(), folderOf(), git(), Id, mergeIntoMain(), NOW, quest() (+4 more)

### Community 56 - "Shared Types (Task 1 writes them; every task uses them)"
Cohesion: 0.24
Nodes (11): Read, Shared Types (Task 1 writes them; every task uses them), Task 11: Live try, move and install, Task 2: The record, Task 3: Reading git and making branches, Task 5: Time and effort, Task 6: The docs log, Task 7: The message check (+3 more)

### Community 57 - "brew_robot.tsx"
Cohesion: 0.17
Nodes (10): ARM_UP, ARMS_DOWN, EYES, Paint, pixels(), Pose, Px, Robot() (+2 more)

### Community 58 - "helpers_api.spec.ts"
Cohesion: 0.05
Nodes (37): OutputSink, ProcessRequest, ProcessResult, running, log, streamProcess(), BREW_REFUSED_TOOLS, answered() (+29 more)

### Community 59 - "band_host.tsx"
Cohesion: 0.10
Nodes (29): drawCup(), MOOD_COLOR, MOOD_WORD, stillCup(), saveDocsPath(), drawDocsPathBand(), AIR, body() (+21 more)

### Community 60 - "parse.ts"
Cohesion: 0.11
Nodes (16): BUDGET_CAPS, CREATED_PATTERN, HASH_PATTERN, MAX_LIST, MAX_PAIRS, PROTECTED_EVALUATORS, STORAGE, SUPPORTED_VERSIONS (+8 more)

### Community 61 - "plan_changes.ts"
Cohesion: 0.15
Nodes (31): Applied, applyPlanChange(), bulk(), childQuest(), found(), linked(), mapIds(), moved() (+23 more)

### Community 62 - "Queue-tea: panel redesign"
Cohesion: 0.22
Nodes (8): Handoff card, Queue-tea: panel redesign, Shortcuts and palette, The images, described, The panel, top to bottom, What Rohan chose, What the panel can draw (this build's mod API), Where to change it

### Community 63 - "services/time.ts"
Cohesion: 0.05
Nodes (73): 1. The session's activity clock, Ctx, Env, Block, withBlock(), AddResult, BlockResult, Deps (+65 more)

### Community 64 - "bookmark_page.ts"
Cohesion: 0.16
Nodes (9): getOnce(), isPublicAddress(), lookupOf(), PRIVATE, PrivateHost, RANGES, readPage(), servers (+1 more)

### Community 65 - "audit_reply.ts"
Cohesion: 0.15
Nodes (21): alternativesOf(), auditBlockOf(), auditOfReply(), AuditRead, Checked, Dropped, findingOf(), honestOf() (+13 more)

### Community 66 - "filing_controller.ts"
Cohesion: 0.07
Nodes (60): Audit: what the menu exposes of the engine, Order to fix them, Problems not on the list, Task 9: `conversation` and `message_check`, Task 10: The panel, the band, the status line and the commands, drawQuestion(), closeBand(), showBand() (+52 more)

### Community 67 - "services/brewmark.ts"
Cohesion: 0.10
Nodes (30): sameButState(), RFC-8785, BREWMARK_FIELDS, BREWMARK_RESULTS, BREWMARK_RUN_ID, BREWMARK_STATUS, BYTES, LONE_SURROGATE (+22 more)

### Community 68 - "commit-chai-n.md"
Cohesion: 0.25
Nodes (7): Branch names, Commits, Merging and pulling, Pull requests, The findings block, The rule you never bend, What you report

### Community 69 - "dependency_setup.ts"
Cohesion: 0.33
Nodes (8): dependencyKinds, DependencySetupRequired, inside(), inspectDependencies(), Lock, Package, quote(), sameDependencies()

### Community 70 - "queue_controller.ts"
Cohesion: 0.06
Nodes (101): readChoices(), The eight items, Task 10: `tasks`: the queue side, Task 11: `tasks`: the task's own cycle, Task 7: Split the menu and the band in place, Task 8: `tea_cup`, `history`, `settings` and the Brew view, 4.5 New task, and Add child task inline, drawHelp() (+93 more)

### Community 71 - "brew_note.ts"
Cohesion: 0.24
Nodes (11): BREW_NOTE_FOLDER, brewNoteBody(), brewNoteTitle(), findingLineOf(), KIND_WORDS, line(), filedQuestsOf(), plain() (+3 more)

### Community 72 - "renderer/features/notes/domain/note_canvas.ts"
Cohesion: 0.04
Nodes (78): APP, TASKS, ACTIVITY_REFRESH_MS, CALENDAR_CLOCK_MS, CALENDAR_HOUR_PX, CALENDAR_OPEN_HOUR, CANVAS_CARD_SIZE, CANVAS_CASCADE_PX (+70 more)

### Community 73 - "scene_edits.ts"
Cohesion: 0.22
Nodes (15): Box, clamp(), copyWithIds(), DESIGN_FRAME, duplicateLayer(), Handle, mapLayers(), removeLayer() (+7 more)

### Community 74 - "package.json"
Cohesion: 0.09
Nodes (18): author, description, license, main, name, private, productName, version (+10 more)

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
Cohesion: 0.14
Nodes (23): quests(), Backlog, backlogOf(), dropBefore(), isSaga(), pointsOf(), rows(), stepBefore() (+15 more)

### Community 79 - "design_editor.tsx"
Cohesion: 0.14
Nodes (30): commit(), History, historyOf(), redo(), undo(), handlesOf(), layerOf(), moveBy() (+22 more)

### Community 80 - "tea-dd.md"
Cohesion: 0.33
Nodes (5): How you work, Pick a test profile first, The findings block, What you never do, What you report

### Community 81 - "ranking.ts"
Cohesion: 0.08
Nodes (38): Already built, 4.0 The Tasks layout decision, 4.10 History (here: All projects, last week), 4.11 Usage & time, 4.12 Settings, 4.13 Guild Hall, formerly the Tea Room, 4.14 First run with no projects, 4.15 The failed record (+30 more)

### Community 82 - "scripts"
Cohesion: 0.15
Nodes (13): scripts, build, dev, e2e, e2e:packaged, install-app, package, package:stage (+5 more)

### Community 83 - "brew_brief.ts"
Cohesion: 0.20
Nodes (16): BRIEF_LIMITS, BriefInput, briefOf(), clip(), CONTEXT_FILES, DRAFT_BLOCK, EXAMPLE, fenced() (+8 more)

### Community 86 - "notes_backup.spec.ts"
Cohesion: 0.10
Nodes (24): change(), created(), data(), exported(), fillRealm(), historyCount(), LOOSE, NOW (+16 more)

### Community 89 - "brew_draft.ts"
Cohesion: 0.16
Nodes (13): DRAFT_KEY, DraftMatch, DraftSource, likeness(), OVERLAPS_AT, POINTS_BY_DIFFICULTY, SAME_AT, stem() (+5 more)

### Community 90 - "calendar_days.ts"
Cohesion: 0.19
Nodes (25): ShowInFinder(), addDays(), addMonths(), CALENDAR_MODES, CalendarMode, dayOfNumber(), daysFrom(), monthStartOf() (+17 more)

### Community 91 - "quest_detail.tsx"
Cohesion: 0.07
Nodes (45): dayAndTime(), checkTally(), DEFAULT_RECIPE_DETAIL, isRecipeDetail(), progressOf(), RECIPE_DETAILS, recipeStatus, showsSteps() (+37 more)

### Community 92 - "vitest"
Cohesion: 0.02
Nodes (213): input(), App(), moodOf(), open(), tabOf(), useHour(), BOARD, FIRST (+205 more)

### Community 93 - "github_api.ts"
Cohesion: 0.20
Nodes (12): GithubApi, GithubDeps, Login, login(), accountsOf(), codeOf(), GhAccount, gitProtocolOf() (+4 more)

### Community 94 - "Designs tab"
Cohesion: 0.06
Nodes (38): How you judge, How you label a finding, On a quest, What you answer without a quest, What you look at, Observation, outcome(), add() (+30 more)

### Community 95 - "tasks_controller.ts"
Cohesion: 0.03
Nodes (152): codexOperations(), CodexRefusal, readable(), tasteSummary, Global constraints, Guild helpers on tasks: implementation plan, Review focus, Task 1: The helper list and the record field (+144 more)

### Community 96 - "Time and mana tracking: proposed design (Q01)"
Cohesion: 0.10
Nodes (18): Daily work time in a Realm, Earlier recorded time, Recording and recovery, Scope, Verification, Where the total appears, Acceptance checks, Capability map (+10 more)

### Community 97 - "Branch workflow completion — 5 November 2026"
Cohesion: 0.40
Nodes (4): Branch workflow completion — 5 November 2026, Completed behavior, Handoff and supported boundaries, Verification commands and actual output

### Community 98 - "chronicle.ts"
Cohesion: 0.24
Nodes (16): chronicleOf(), dayBefore(), dayTimeOf(), hasTimeIn(), hasTimeThisWeek(), lineOf(), minutesIn(), minutesOf() (+8 more)

### Community 100 - "ics.spec.ts"
Cohesion: 0.10
Nodes (30): ownUidOf(), changeIn(), dateOf(), eventLines(), ICS_PRODID, IcsExportContext, icsOf(), localOf() (+22 more)

### Community 101 - "plan_board.ts"
Cohesion: 0.12
Nodes (33): BoardCard, BoardLane, boardOf(), countIn(), DONE_SHOWN, emptyColumns(), FOLD_ORDER, folded() (+25 more)

### Community 102 - "teacide_api.ts"
Cohesion: 0.14
Nodes (23): BrewSent, EvidenceInput, evidenceInputOf(), idOf(), plain(), setupOf(), TEACIDE_REFUSED_TOOLS, TeacideApi (+15 more)

### Community 103 - "Task Log"
Cohesion: 0.40
Nodes (4): 2026-11-03, 2026-11-05, 2026-11-06, Task Log

### Community 104 - "plan.ts"
Cohesion: 0.11
Nodes (48): rowsOf(), Links(), PlanPane(), Points(), Props, tagProblem(), Tags(), unlinkOf() (+40 more)

### Community 105 - "Gaps"
Cohesion: 0.11
Nodes (19): 2. Codex time, 3. Activity steps, 4. The time budget, Checking the record, G10. Smaller ones, G1. Work outside Claude Code counts nothing, G2. A gap over the limit counts zero, not the limit, G3. A long tool call counts zero (+11 more)

### Community 107 - "register.tsx"
Cohesion: 0.06
Nodes (103): live(), The core and the app, After this plan, Feature-first restructure Implementation Plan, Global Constraints, Review Focus, Task 0: A clean start (Rohan runs these), Task 12: `app/`, and the end of the flat files (+95 more)

### Community 108 - "opening_api.ts"
Cohesion: 0.24
Nodes (13): canWrite(), installCommand(), openedFromUrl(), OpeningDeps, commandFileIn(), findCommand(), isOurs(), needsPath() (+5 more)

### Community 109 - "Roadmap: the outside review, checked against the code"
Cohesion: 0.17
Nodes (9): 1. The board: Backlog, In progress, Blocked, Done, 2. Recoverable tasks, 3. Checkpoints in place of the handoff note, Plan: the board, recoverable tasks and checkpoints, Later, Next: smarter filing, Not planned, Roadmap: the outside review, checked against the code (+1 more)

### Community 110 - "Queue-tea: workspace app UI design"
Cohesion: 0.13
Nodes (16): options(), 1. Summary, 2.1 Chosen: "Jade Peaks", 2.2 The game layer, 2.3 Not chosen: "Tea House" (chosen 2026-10-27, replaced 2026-10-28), 2.4 Not chosen: "Neon Lab", 2.5 Not chosen: the other dragon directions (28 Oct), 2. Visual direction (+8 more)

### Community 111 - "brewquest_api.ts"
Cohesion: 0.09
Nodes (35): checkPath(), askOf(), BREW_RUN, BrewquestApi, BrewquestDeps, realmQuestsOf(), SAID, HelpersApi (+27 more)

### Community 112 - "brew_reply.ts"
Cohesion: 0.15
Nodes (24): blockOf(), DIFFICULTIES, draftOfReply(), isOpenTopLevel(), isRaw(), matchOf(), parentOf(), PRIORITIES (+16 more)

### Community 113 - "Part B: the app"
Cohesion: 0.33
Nodes (6): Part B: the app, Task 10: the window's frame, Task 11: Home and Quests, read-only, Task 12: seen working, Task 7: the project, Task 9: the game rules

### Community 114 - ".line-check-NZS8Gw/tsconfig.json"
Cohesion: 0.50
Nodes (3): extends, include, ../tsconfig.json

### Community 115 - "Helper policies"
Cohesion: 0.11
Nodes (18): timed(), report(), Boundaries, Commands and tools, Helpers and companion skills, Queue-tea in Codex, Standalone setup for CLI, desktop or IDE, Start from Queue-tea (+10 more)

### Community 116 - "mana_api.ts"
Cohesion: 0.09
Nodes (42): readCodexSession(), observeTask(), readMana(), activeOf(), allowanceOf(), NOW, sessionFor(), sessionsIn() (+34 more)

### Community 117 - "view_store.ts"
Cohesion: 0.07
Nodes (28): allowanceAtom, bandAtom, bandQueueAtom, blockingAtom, budgetAtom, busyAtom, canContinueAtom, checkedAtom (+20 more)

### Community 118 - "week_panel.tsx"
Cohesion: 0.27
Nodes (14): dayName(), dayOf(), Column(), dayTotal(), Legend(), mostOf(), totalText(), WeekChart() (+6 more)

### Community 119 - "brew_lessons.ts"
Cohesion: 0.16
Nodes (21): keepOutcome(), OutcomeDeps, outcomesFolder(), pathOf(), readOutcomes(), FIELDS, isCount(), keptOf() (+13 more)

### Community 120 - "server.spec.ts"
Cohesion: 0.06
Nodes (34): log, counts, loadCodexContext(), codexSkills(), companionSkills(), files, helperBody(), helperDefinition() (+26 more)

### Community 121 - "main/features/notes/domain/note_canvas.ts"
Cohesion: 0.30
Nodes (12): canvasOf(), canvasText(), edgeOf(), extrasOf(), isId(), isObject(), isPlace(), isSize() (+4 more)

### Community 122 - "Dialog"
Cohesion: 0.04
Nodes (97): SheetView(), AttachmentInput(), bytesOf(), Props, State, Dialog(), Deciding(), Going() (+89 more)

### Community 123 - "Queue-tea, the workspace app"
Cohesion: 0.33
Nodes (6): Branch review and merge, Check it, Flavors, Install it, Queue-tea, the workspace app, Run it

### Community 124 - "library_api.ts"
Cohesion: 0.23
Nodes (18): bookOf(), isPageCount(), LibraryApi, LibraryDeps, pageIn(), addBook(), changed(), emptyLibrary() (+10 more)

### Community 125 - "Host"
Cohesion: 0.07
Nodes (54): holdCommandOf(), holdKindOf(), File Structure, Global Constraints, Queue-tea Implementation Plan, Review Focus, Task 8: The task flow, 4.1 Home (+46 more)

### Community 126 - "Calendar"
Cohesion: 0.22
Nodes (9): Acceptance checks, Architecture, Calendar, Decisions, Fields and their checks, Not in this quest, Screens, The calendar file (+1 more)

### Community 127 - "plan_filters.tsx"
Cohesion: 0.20
Nodes (17): filterCount(), isChanged(), removeView(), sameFilters(), sameName(), saveView(), state, updateView() (+9 more)

### Community 128 - "release_guard.mjs"
Cohesion: 0.23
Nodes (11): esbuild, writeBundle(), currentProvenance(), git(), releaseProblem(), root, run(), candidate (+3 more)

### Community 129 - "helper_card.tsx"
Cohesion: 0.07
Nodes (37): CHOICES, clip(), ConcileChoice, ConcileDecision, concileReport, DECISION_LIMITS, decisionOf(), isPath() (+29 more)

### Community 130 - "Design"
Cohesion: 0.11
Nodes (17): Acceptance criteria, Bulk edits, Design, For developers, Goal, How it works, Keys and focus, Limits (+9 more)

### Community 131 - "A task's life"
Cohesion: 0.22
Nodes (9): A task's life, Codex in place of Claude Code, Coming back later, Features, Filing a task, Finishing a task, Parallel quests and branches, Putting a task back (+1 more)

### Community 132 - "game.ts"
Cohesion: 0.19
Nodes (20): actualOf(), countBadge(), dayOf(), gameOf(), hourOf(), levelOf(), nextDay(), runsOf() (+12 more)

### Community 133 - "design_forms.ts"
Cohesion: 0.18
Nodes (18): colourError(), Drafted, draftOf(), labelError(), lineOf(), NextErrors, NextField, NextForm (+10 more)

### Community 134 - "records.ts"
Cohesion: 0.09
Nodes (30): Composition and trust boundaries, Budget, Envelope, Evidence, ExperimentState, Hash, LearningKind, Lesson (+22 more)

### Community 135 - "audit_brief.ts"
Cohesion: 0.23
Nodes (12): AUDIT_BRIEF_LIMITS, AuditBriefInput, auditBriefOf(), evidenceLabel(), findingLimitOf(), heldOf(), inTag(), lookAgainOf() (+4 more)

### Community 136 - "ref_node_child_process"
Cohesion: 0.07
Nodes (35): git(), run, BUNDLE, git(), plist(), run, STAGE, UPDATE_TEXT (+27 more)

### Community 137 - "Queue-tea"
Cohesion: 0.25
Nodes (8): Commands, Develop, Helpers, Install, License, Queue-tea, Settings, What it does

### Community 138 - "sky_dial.tsx"
Cohesion: 0.36
Nodes (7): SKY_POPOVER_ID, useDismiss(), CHOICES, Mark(), Props, SkyButton(), SkyDial()

### Community 139 - "inspector.tsx"
Cohesion: 0.24
Nodes (10): numberError(), Inspector(), InspectorProps, number(), Small(), WEIGHTS, LayerView(), SceneThumb() (+2 more)

### Community 140 - "The Academy: entry, states and action rules"
Cohesion: 0.13
Nodes (15): 1. Where it lives, 2. The screen, 3. States, 4. Action rules, 5. Keys and focus, 6. Out of scope here, Comparisons, Evidence (+7 more)

### Community 141 - "daily_notes.e2e.ts"
Cohesion: 0.40
Nodes (5): APP, at, errors, fileTitled(), notesDir()

### Community 142 - "The recipe panel"
Cohesion: 0.13
Nodes (15): Depths (Q07.4), Done and left, Keys and screen readers, Open questions, Options, Tea-DD profile, The depth Rohan picks (Q07.7), The recipe panel (+7 more)

### Community 143 - "list_detail.tsx"
Cohesion: 0.24
Nodes (11): DetailEscape, escapeInDetails(), focusTitle(), isHeld(), isTextField(), ListDetail(), ListDetailLayout, ListDetailMode (+3 more)

### Community 144 - "Tea-cide — Human-Centric Design & Decision Intelligence Helper"
Cohesion: 0.11
Nodes (18): 10. Structured Audit Findings, 11. Queue-Tea UI Integration, 12. BrewQuest Integration, 13. Tea-DD Integration, 14. Independent Reviewer Context, 15. Realm-Specific Memory and Audit History, 17. Performance and Resource Management, 18. Safety and Execution Boundaries (+10 more)

### Community 145 - "Tea-concile"
Cohesion: 0.22
Nodes (8): 1. Find the merge, 2. Read both intents before editing, 3. Resolve by kind, 4. Find what git didn't flag, 5. Hand it back, Common mistakes, Report, Tea-concile

### Community 146 - "Queue-tea architecture"
Cohesion: 0.17
Nodes (12): chronicle(), AppError, 1. The shape of the mod, 2. Rules, 3. The layers, in a picture, 4. Pressing Start, step by step, 6. The app: frontend, backend and storage, 7. Tests (+4 more)

### Community 147 - "Architecture"
Cohesion: 0.06
Nodes (41): claude(), BackOutcome, FinishOutcome, BrewQuest: from a note to quests, Filing, Learning from your reviews, Limits, Q09's child quests (+33 more)

### Community 148 - "designs.spec.tsx"
Cohesion: 0.14
Nodes (10): designsOf(), ok(), open(), readEach(), ready(), scene(), versionOf(), AUTOSAVE_MS (+2 more)

### Community 149 - "Branch workflow in Queue-tea"
Cohesion: 0.18
Nodes (11): Acceptance checks, Branch workflow in Queue-tea, Conflicts and recovery, Data and implementation boundaries, Implemented flow and validation, Keep the app update tied to integrated source, Screen layout, Status and motion (+3 more)

### Community 150 - "activity.ts"
Cohesion: 0.24
Nodes (8): STEP_SUBJECT_LIMIT, WAITING_LIMIT, ENDED, isTime(), KINDS, Notified, STATUSES, stepSubject()

### Community 151 - "AT"
Cohesion: 0.33
Nodes (8): AT, step(), checkpoint(), now(), run(), started(), step(), Ids and duplicates

### Community 152 - "The quests"
Cohesion: 0.07
Nodes (29): Audits without a quest, Decisions, Filing these quests in Queue-tea, How it works, Limits, On a quest, Q13.10 Regression audits with before and after, Q13.11 Competitive review against products Rohan picks (+21 more)

### Community 153 - "menu_button.tsx"
Cohesion: 0.22
Nodes (12): MENU_EDGE_PX, MENU_GAP_PX, Box, lift(), MenuButton(), MenuChoice, MenuItem, placeMenu() (+4 more)

### Community 154 - "app_menu.ts"
Cohesion: 0.14
Nodes (16): appMenu(), command(), letter(), Send, items(), menu(), named(), TAB_LABELS (+8 more)

### Community 155 - "@playwright/test"
Cohesion: 0.02
Nodes (59): width(), brewQuestDrafts(), brewQuestIsMissing(), line(), plantBrewQuest(), APP, FIRST, record() (+51 more)

### Community 156 - "brew_drafts.ts"
Cohesion: 0.31
Nodes (8): DRAFT_KEPT_MS, drafts, forgetDraft(), keepDraft(), Kept, keptDraft(), keyOf(), BrewDraft

### Community 157 - "Calendar import and export with ICS"
Cohesion: 0.25
Nodes (8): Acceptance checks, Architecture, Calendar import and export with ICS, Decisions, Not in this quest, Screens, The calendar file, What the user can do

### Community 158 - "Designs tab"
Cohesion: 0.25
Nodes (8): Acceptance checks, Architecture, Behaviour, Decisions, Designs tab, Implemented, Screens, What the user should be able to do

### Community 159 - "mocha-mockup.md"
Cohesion: 0.33
Nodes (5): Drafting a version for the Designs tab, How you work, The findings block, What you don't do, What you report

### Community 160 - "agents/brewquest.md"
Cohesion: 0.50
Nodes (3): Before you draft, How you draft, What you answer

### Community 161 - "Tea-Concile"
Cohesion: 0.40
Nodes (5): Child quests, How it works now, Tea-Concile, The skill it grew from (Q08.1), What waits on Q02

### Community 162 - "teach_store.ts"
Cohesion: 0.11
Nodes (25): LockBusy, withFolderLock(), Change, host, log, Plan, real, store (+17 more)

### Community 163 - "teach_error.ts"
Cohesion: 0.10
Nodes (39): evidence(), The synthetic loop (TCH-04), Experiment, Receipt, fail(), badCombination(), badField(), isObject() (+31 more)

### Community 164 - "Task 2: Filing and editing carry the choice"
Cohesion: 0.23
Nodes (14): NewQuest, QuestEdit, Files on disk, Task 2: Filing and editing carry the choice, How the choice reaches the record, cleared(), edited(), editTaskUseCase() (+6 more)

### Community 165 - "description_files.ts"
Cohesion: 0.60
Nodes (3): DescriptionFile, descriptionFiles(), withFilePaths()

### Community 166 - "emptyRecord"
Cohesion: 0.05
Nodes (46): APP, Box, APP, record(), won(), folders, realm(), store() (+38 more)

### Community 167 - "Guild helpers on tasks"
Cohesion: 0.13
Nodes (14): Keeping usage down, Telling the mod a task looks done, What the mod itself costs, Acceptance criteria, Decisions, Errors, Guild helpers on tasks, Out of scope (+6 more)

### Community 168 - "list_detail.e2e.ts"
Cohesion: 0.14
Nodes (7): APP, DETAIL_PARTS, isFocusInDetails(), openByKeys(), PAGES, TASKS, DETAIL_FLOATS_BELOW

### Community 170 - "Meetings"
Cohesion: 0.12
Nodes (16): Acceptance checks, Architecture, Decisions, Fields and their checks, Meetings, Not in this quest, Screens, Testing (+8 more)

### Community 171 - "Home dashboard and quest navigation (Q06)"
Cohesion: 0.15
Nodes (13): Acceptance criteria, Design, Goal, Home dashboard and quest navigation (Q06), Keys, Limits, Narrow window, One layout, shared with Quests (+5 more)

### Community 173 - "agents/tea-concile.md"
Cohesion: 0.29
Nodes (6): How you work, If it goes wrong, The decisions block, The rules you never bend, What you report, Where the work comes from

### Community 174 - "Tea-cide workspace: design record"
Cohesion: 0.29
Nodes (7): pen.dev and the other local tools, Screens to compare, Tea-cide workspace: design record, The rebuild: Tea-cide's panel and sheet on a quest (Q13.14 to Q13.18), What the page takes from them, Where the designs came from, Where the page differs, and why

### Community 176 - "Part 2: edits"
Cohesion: 0.25
Nodes (8): Edit, Part 2: edits, Review focus, Task 1: the engine's three additions, Task 3: edits in the window, Task 4: the forms, Task 5: the board and the detail pane, Task 6: seen working

### Community 183 - "ui.test.tsx"
Cohesion: 0.06
Nodes (22): HELP_COMMANDS, answerHost(), toBase64(), BAND, CLEAN, COMMAND, DEEP, DIRTY (+14 more)

### Community 185 - "app.tsx"
Cohesion: 0.04
Nodes (94): ContentProps, MORE_PAGES, SheetProps, TABS, ALL, hrefOf(), MOVED, Route (+86 more)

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

### Community 199 - "overrides"
Cohesion: 0.50
Nodes (4): overrides, d3-dispatch, d3-quadtree, d3-timer

## Knowledge Gaps
- **11 isolated node(s):** `../tsconfig.json`, `RFC-5545`, `RFC-5545`, `@types/d3-force`, `@types/node` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1946 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `vitest` to `meeting_notes.ts`, `helper_card.tsx`, `release_guard.mjs`, `brew_quest.tsx`, `designs_api.spec.ts`, `design_forms.ts`, `event_form.ts`, `taste_sheet.tsx`, `ref_node_child_process`, `sky_dial.tsx`, `teach_store.spec.ts`, `Spinner`, `design_files.ts`, `record_source.ts`, `designs.spec.tsx`, `workspace_store.ts`, `AT`, `menu_button.tsx`, `app_menu.ts`, `notes_api.ts`, `calendar_items.ts`, `engine_api.ts`, `branch_api.ts`, `start_api.spec.ts`, `palette.ts`, `EngineApi`, `file`, `emptyRecord`, `design_files.ts`, `constants/constants.ts`, `constants/constants.ts`, `presentation/widgets/read_view.spec.tsx`, `claude_code.ts`, `list_detail.spec.tsx`, `space_api.spec.ts`, `app.tsx`, `helpers_api.spec.ts`, `tokens.spec.ts`, `bookmark_page.ts`, `audit_reply.ts`, `renderer/features/notes/domain/note_canvas.ts`, `scene_edits.ts`, `package.json`, `plan_rules.spec.ts`, `design_editor.tsx`, `brew_brief.ts`, `notes_backup.spec.ts`, `brew_draft.ts`, `calendar_days.ts`, `quest_detail.tsx`, `vitest`, `github_api.ts`, `ics.spec.ts`, `plan_board.ts`, `plan.ts`, `brewquest_api.ts`, `brew_reply.ts`, `mana_api.ts`, `brew_lessons.ts`, `server.spec.ts`, `main/features/notes/domain/note_canvas.ts`, `Dialog`, `library_api.ts`, `Host`, `plan_filters.tsx`?**
  _High betweenness centrality (0.110) - this node is a cross-community bridge._
- **What connects `../tsconfig.json`, `RFC-5545`, `RFC-5545` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `meeting_notes.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.07319347319347319 - nodes in this community are weakly interconnected._
- **Why does `file()` connect `file` to `meeting_notes.ts`, `start_api.spec.ts`, `filing_controller.ts`, `reply`, `emptyRecord`, `design_files.ts`, `ref_node_child_process`, `agents/tea-concile.md`, `record_source.ts`, `Tea-concile`, `branch_workflow.e2e.ts`, `Host`, `space_api.spec.ts`, `vitest`, `helpers_api.spec.ts`, `Shared Types (Task 1 writes them; every task uses them)`, `@playwright/test`, `Calendar import and export with ICS`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **Should `hoard_page.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.11822660098522167 - nodes in this community are weakly interconnected._
- **Why does `The decisions block` connect `agents/tea-concile.md` to `file`?**
  _High betweenness centrality (0.021) - this node is a cross-community bridge._
- **Should `reply` be split into smaller, more focused modules?**
  _Cohesion score 0.09769335142469471 - nodes in this community are weakly interconnected._