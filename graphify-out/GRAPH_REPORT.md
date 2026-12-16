# Graph Report - tch-03-define-versioned  (2026-12-16)

## Corpus Check
- 895 files · ~1,057,063 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 20 file(s) not represented in the graph (top: .css 12, (none) 4, .pen 4)

## Summary
- 6326 nodes · 21749 edges · 199 communities (193 shown, 6 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 976 edges (avg confidence: 0.92)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `4b80633d`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- meeting_notes.ts
- Spinner
- Refusal
- brew_quest.tsx
- designs_api.spec.ts
- new_quest_sheet.tsx
- vitest
- taste_sheet.tsx
- checkpoints.ts
- tasks_controller.ts
- teacide_page.tsx
- notes_api.ts
- Spinner
- Using Notes
- Queue-tea: design
- ui.test.tsx
- App
- File Structure
- main.ts
- version.test.mjs
- concile_report.ts
- home_page.tsx
- recipe.ts
- designs.ts
- core/logger.ts
- notes.ts
- Part 3: setting out and coming back
- assistant_providers.ts
- emptyRecord
- calendar_items.ts
- Tea-concile
- game.ts
- branch_api.ts
- notes.spec.tsx
- palette.ts
- preact
- record_source.ts
- Task 3: Entities and pure rules
- calendar_api.ts
- helper_card.tsx
- queue_controller.ts
- constants/constants.ts
- note_graph_view.tsx
- devDependencies
- claude_code.ts
- commit_guard.ts
- project_views.ts
- compilerOptions
- Notes: the knowledge graph view
- plan.ts
- Notes
- feedback.e2e.ts
- branch_workflow.e2e.ts
- space_api.spec.ts
- teach/fixtures.ts
- records.ts
- file
- server.ts
- brewquest_api.ts
- band_host.tsx
- parse.ts
- plan_changes.ts
- Queue-tea: panel redesign
- ref_types
- messages.ts
- audit_reply.ts
- filing_controller.ts
- list_detail.tsx
- commit-chai-n.md
- state_management/graph_layout.ts
- ref_node_fs
- designs_page.tsx
- renderer/features/notes/domain/note_canvas.ts
- codex_source.ts
- package.json
- chai-pter.md
- ics_import.ts
- recipe_panel.tsx
- plan_rules.spec.ts
- design_editor.tsx
- tea-dd.md
- claude
- scripts
- Branch workflow in Queue-tea
- tsconfig.json
- install_app.sh
- notes_backup.spec.ts
- file_task.ts
- calendar_days.ts
- domain/format.ts
- ref_node_child_process
- settings_api.ts
- Designs tab
- tasks_controller.ts
- Time and mana tracking: proposed design (Q01)
- Branch workflow completion — 5 November 2026
- Dialog
- release_guard.d.mts
- ics.spec.ts
- plan_board.ts
- teacide_api.ts
- Task Log
- projectView
- Gaps
- workspace-app.md
- Part 2: edits
- audit_shape.ts
- spec.md
- plan_view.ts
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
- judgements.spec.ts
- Queue-tea, the workspace app
- library_api.ts
- plan_calendar.spec.tsx
- Calendar
- plan_filters.tsx
- settings.spec.tsx
- Helper policies
- Design
- teacide.ts
- designs.spec.tsx
- first_window.e2e.ts
- audit_brief.ts
- brew_brief.ts
- Merge-check dependency setup
- flows.e2e.ts
- realms_api.ts
- mac.ts
- quest
- The recipe panel
- UI refinement
- Tea-cide — Human-Centric Design & Decision Intelligence Helper
- app_menu.ts
- Queue-tea architecture
- Architecture
- test_support.ts
- home_page.spec.tsx
- Scene
- ref_node_path
- The quests
- menu_button.tsx
- check_layers.mjs
- notes.e2e.ts
- A task's life
- note_graph_draw.ts
- brew_robot.tsx
- finding_detail.tsx
- agents/brewquest.md
- Repository Rules
- canonical.ts
- transitions.ts
- Queue-tea: workspace app
- note_graph.ts
- check_engine_line.spec.ts
- claude_host.ts
- list_detail.e2e.ts
- note_graph_view.spec.tsx
- overrides
- NoteMode
- release_guard.mjs
- recipe_panel.spec.tsx
- Home dashboard and quest navigation (Q06)
- plan_board.e2e.ts
- shell.spec.tsx
- Tea-cide: the design and decision helper
- bundle.spec.ts
- board.spec.tsx
- description_files.spec.tsx
- Tea-ch architecture and first pilot
- card_grids.e2e.ts
- transitions.test.ts
- AT
- engine_api.ts
- tokens.spec.ts
- 8. Audit Modes
- 16. Example Evaluation Scenarios
- 7. Human Perspective Simulation
- note_graph_layout.spec.ts
- workspace_edits.spec.ts
- Tea-cide workspace: design record
- 5. Defect Detection Categories
- card_note.ts
- sky_time.ts
- 19. Implementation Strategy
- Tea-Concile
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
- `Writing code` --references--> `main()`  [INFERRED]
  CLAUDE.md → app/main/codex.ts
- `Parallel quests and branches` --references--> `main()`  [INFERRED]
  docs/spec.md → app/main/codex.ts
- `G5. Parallel sessions add up` --references--> `main()`  [INFERRED]
  docs/time-tracking-audit.md → app/main/codex.ts
- `1. Find the merge` --references--> `main()`  [INFERRED]
  skills/tea-concile/SKILL.md → app/main/codex.ts

## Import Cycles
- None detected.

## Communities (199 total, 6 thin omitted)

### Community 0 - "meeting_notes.ts"
Cohesion: 0.10
Nodes (38): meetingOf(), MEETING, NoteFile, ActionItem, attendeesError(), attendeesIn(), followUpOf(), linkIn() (+30 more)

### Community 1 - "Spinner"
Cohesion: 0.09
Nodes (35): ACTIVITY_REFRESH_MS, LINES_REFRESH_MS, AttachmentInput(), bytesOf(), Props, State, NoteAttachment(), Spinner() (+27 more)

### Community 2 - "Refusal"
Cohesion: 0.06
Nodes (101): inGameWords(), Refusal, reply(), openMergeFolder(), showBranchFolder(), readFolderSpace(), realmFile(), realmRecords() (+93 more)

### Community 3 - "brew_quest.tsx"
Cohesion: 0.09
Nodes (50): countOf(), criteriaError(), criteriaOf(), errorsOf(), Filed, filedIn(), filedKeysOf(), hasErrors() (+42 more)

### Community 4 - "designs_api.spec.ts"
Cohesion: 0.11
Nodes (16): COMMENTS, data(), git(), gitEnv, json(), NOW, onDisk(), PAIR (+8 more)

### Community 5 - "new_quest_sheet.tsx"
Cohesion: 0.08
Nodes (57): SheetView(), FieldProps, Pick(), Tick(), Change, changeEntry(), changeQuests(), dropQuest() (+49 more)

### Community 6 - "vitest"
Cohesion: 0.10
Nodes (22): click(), one, open(), openReview(), two, view, open(), pending() (+14 more)

### Community 7 - "taste_sheet.tsx"
Cohesion: 0.09
Nodes (32): askNotes(), listeners, NotesAsk, childNote(), CHOICE_KEYS, CHOICES, RANK, rowOf() (+24 more)

### Community 8 - "checkpoints.ts"
Cohesion: 0.09
Nodes (35): The review points, Already built, Acceptance criteria, Decisions, Errors, Guild helpers on tasks, How Claude uses them (the mod), Out of scope (+27 more)

### Community 9 - "tasks_controller.ts"
Cohesion: 0.05
Nodes (152): live(), 5. Features, shared resources and the core, Features, Shared resources, The core and the app, Task 11: `tasks`: the task's own cycle, Task 4: The core, Task 5: The shared resources' data and controllers (+144 more)

### Community 10 - "teacide_page.tsx"
Cohesion: 0.11
Nodes (35): bytesOf(), pastedName(), SHOT_ACCEPT, shotError(), approvedCount(), areaError(), decisionOfKey(), evidenceError() (+27 more)

### Community 11 - "notes_api.ts"
Cohesion: 0.07
Nodes (51): Asked, askedOf(), Change, changeOf(), folderNameOf(), linesOf(), LINK_KINDS, linkOf() (+43 more)

### Community 12 - "Spinner"
Cohesion: 0.10
Nodes (36): Group(), accountsIn(), hasAccounts(), isGone(), isKnown(), needsAnswer(), NO_ACCOUNT, pickedOf() (+28 more)

### Community 13 - "Using Notes"
Cohesion: 0.08
Nodes (22): Acceptance checks, Architecture, Decisions, Fields and their checks, Meetings, Not in this quest, Screens, Testing (+14 more)

### Community 14 - "Queue-tea: design"
Cohesion: 0.07
Nodes (27): Effort, Errands, Helpers, Keeping usage down, Not included, Priority and difficulty, Queue-tea: design, Settings (+19 more)

### Community 15 - "ui.test.tsx"
Cohesion: 0.06
Nodes (22): HELP_COMMANDS, answerHost(), toBase64(), BAND, CLEAN, COMMAND, DEEP, DIRTY (+14 more)

### Community 16 - "App"
Cohesion: 0.08
Nodes (24): App(), moodOf(), open(), tabOf(), useHour(), open(), open(), open() (+16 more)

### Community 17 - "File Structure"
Cohesion: 0.06
Nodes (55): held(), hold(), File Structure, Global Constraints, Queue-tea Implementation Plan, Review Focus, Shared Types (Task 1 writes them; every task uses them), Task 10: The panel, the band, the status line and the commands (+47 more)

### Community 18 - "main.ts"
Cohesion: 0.03
Nodes (93): BOOKMARK_AGENT, BUSY_PROBE, COPY_LIMIT, FORBIDDEN_GIT, GH_CODE_WAIT_MS, GH_LOGIN_WAIT_MS, GH_PATHS, LOG_FILE (+85 more)

### Community 19 - "version.test.mjs"
Cohesion: 0.12
Nodes (20): env, run, server, fixtures, addToCommit(), bumpOf(), FILES, git() (+12 more)

### Community 20 - "concile_report.ts"
Cohesion: 0.21
Nodes (9): CHOICES, clip(), ConcileChoice, ConcileDecision, DECISION_LIMITS, decisionOf(), isPath(), parsed() (+1 more)

### Community 21 - "home_page.tsx"
Cohesion: 0.04
Nodes (125): HOME_GROUP_PAGE, Dragon(), PriorityTag(), XpReward(), Detail(), movedClass(), RANK, Row() (+117 more)

### Community 22 - "recipe.ts"
Cohesion: 0.17
Nodes (20): cleanLine(), currentStage(), fromCheckpoint(), fromHandoff(), FromNote, hasNote(), helpersOf(), isInRoute() (+12 more)

### Community 23 - "designs.ts"
Cohesion: 0.09
Nodes (45): counted(), DesignsApi, DesignsDeps, fileOf(), folderArg(), idArg(), idsIn(), jsonOf() (+37 more)

### Community 24 - "core/logger.ts"
Cohesion: 0.03
Nodes (77): log, createLogger(), Logger, stackOf(), attempt(), failed(), isForbiddenGit(), nodeHost() (+69 more)

### Community 25 - "notes.ts"
Cohesion: 0.09
Nodes (42): filePathOf(), formatOf(), noteFiles(), linkedNotesOf(), attachmentError(), attachmentMarkdown(), extensionOf(), NOTE_ATTACHMENTS (+34 more)

### Community 26 - "Part 3: setting out and coming back"
Cohesion: 0.13
Nodes (15): After the first install, Part 4: the rest of the screens, Part 5: an app you can install, Review focus, Review focus, Review focus, Stage A: the pages that only read, Stage A: the quest in hand, in full (+7 more)

### Community 27 - "assistant_providers.ts"
Cohesion: 0.46
Nodes (4): assistantRepositoryOf(), assistantRepositoryImpl(), Reply, AssistantRepository

### Community 28 - "emptyRecord"
Cohesion: 0.04
Nodes (71): After this plan, Feature-first restructure Implementation Plan, Global Constraints, checkProposal(), CREDITS, creditsClaude(), isPath(), PROPOSAL_LIMITS (+63 more)

### Community 29 - "calendar_items.ts"
Cohesion: 0.08
Nodes (46): CALENDAR_MONTH_ITEMS, CALENDAR_OPEN_LEAD_PX, CALENDAR_WEEK_MIN_HOURS, AGENDA_DAYS, CalendarItem, compare(), DotKind, dotOf() (+38 more)

### Community 30 - "Tea-concile"
Cohesion: 0.22
Nodes (8): 1. Find the merge, 2. Read both intents before editing, 3. Resolve by kind, 4. Find what git didn't flag, 5. Hand it back, Common mistakes, Report, Tea-concile

### Community 31 - "game.ts"
Cohesion: 0.15
Nodes (23): actualOf(), countBadge(), dayOf(), gameOf(), hourOf(), levelOf(), nextDay(), runsOf() (+15 more)

### Community 32 - "branch_api.ts"
Cohesion: 0.05
Nodes (134): abandonMerge(), BranchDeps, completeMerge(), freshReview(), messageOf(), prepareMerge(), readBranch(), readBranches() (+126 more)

### Community 33 - "notes.spec.tsx"
Cohesion: 0.10
Nodes (20): field(), HERE, leave(), memoryNotes(), ok(), open(), sheet(), SYNC (+12 more)

### Community 34 - "palette.ts"
Cohesion: 0.14
Nodes (28): PALETTE_NOTE_ROWS, PALETTE_SNIPPET, actions(), allQuests(), canRun(), creates(), entry(), filterPalette() (+20 more)

### Community 35 - "preact"
Cohesion: 0.04
Nodes (105): Content(), Answer, ask(), EngineRead, useEngineRead(), dayAndTime(), Props, State (+97 more)

### Community 36 - "record_source.ts"
Cohesion: 0.04
Nodes (80): p, loadCodexContext(), canRestoreFrom(), isRecordName(), keyOf(), nameOf(), scanRecord(), git() (+72 more)

### Community 37 - "Task 3: Entities and pure rules"
Cohesion: 0.07
Nodes (38): Task 3: Entities and pure rules, Allowance, Band, Checkpoint, claude-code, CommandRun, CommitProposal, Difficulty (+30 more)

### Community 38 - "calendar_api.ts"
Cohesion: 0.11
Nodes (42): baseName(), CalendarApi, CalendarDeps, icsNameOf(), importItemsOf(), viewOf(), CalendarFile, calendarText() (+34 more)

### Community 39 - "helper_card.tsx"
Cohesion: 0.10
Nodes (26): fileNamed(), FILES, frontmatter(), Helper, helperOf(), HELPERS, KINDS, LOGOS (+18 more)

### Community 40 - "queue_controller.ts"
Cohesion: 0.07
Nodes (87): The eight items, Review Focus, Task 0: A clean start (Rohan runs these), Task 10: `tasks`: the queue side, Task 12: `app/`, and the end of the flat files, Task 13: Docs, then the real thing, Task 1: Pin what the tests don't cover yet, Task 7: Split the menu and the band in place (+79 more)

### Community 41 - "constants/constants.ts"
Cohesion: 0.03
Nodes (143): BREW_REACTION_MS, CALENDAR_CLOCK_MS, CALENDAR_MONTH_DOTS, CANVAS_DRAG_PX, CANVAS_EXCERPT, CANVAS_FIT_PX, CANVAS_STEP_PX, CANVAS_ZOOM_MAX (+135 more)

### Community 42 - "note_graph_view.tsx"
Cohesion: 0.11
Nodes (21): GRAPH_DRAG_PX, GRAPH_FIT_PX, GRAPH_HIT_PX, GRAPH_LABEL_ZOOM, GRAPH_SPINNER_MS, GRAPH_ZOOM_MAX, GRAPH_ZOOM_MIN, Direction (+13 more)

### Community 43 - "devDependencies"
Cohesion: 0.10
Nodes (20): devDependencies, d3-force, electron, electron-builder, electron-vite, @fontsource/marcellus, @fontsource/nunito-sans, jsdom (+12 more)

### Community 44 - "claude_code.ts"
Cohesion: 0.22
Nodes (17): claudeLine(), codexLine(), codexOptions(), codexPasteLine(), shellQuote(), terminalOfProgram(), briefFile(), ClaudeDeps (+9 more)

### Community 45 - "commit_guard.ts"
Cohesion: 0.15
Nodes (15): GIT_OPTIONS_WITH_VALUE, isCommitOrPush(), isRefused(), lex(), Lexed, readParens(), REFUSED_GIT, RESERVED (+7 more)

### Community 46 - "project_views.ts"
Cohesion: 0.04
Nodes (107): xpOf(), activeOf(), BRANCH_ORDER, criteriaByParentOf(), difficultyOf(), entryOf(), minutesOf(), openQuestCount() (+99 more)

### Community 47 - "compilerOptions"
Cohesion: 0.12
Nodes (15): compilerOptions, isolatedModules, jsx, jsxImportSource, lib, module, moduleResolution, noEmit (+7 more)

### Community 48 - "Notes: the knowledge graph view"
Cohesion: 0.10
Nodes (19): Anti-goals, Approaches, Architecture, Clicking, Controls, Docs, Goals, Keys and screen readers (+11 more)

### Community 49 - "plan.ts"
Cohesion: 0.10
Nodes (42): rowsOf(), ActSelect(), BulkBar(), Props, targetsOf(), Links(), PlanPane(), Points() (+34 more)

### Community 50 - "Notes"
Cohesion: 0.08
Nodes (25): Acceptance checks, Answered, Architecture, Attachment boundaries and design choice, Attachments, Behaviour, Bookmarks, Decisions (+17 more)

### Community 51 - "feedback.e2e.ts"
Cohesion: 0.07
Nodes (19): Account, plantGh(), statusOf(), APP, dayBefore(), fileOf(), records(), won() (+11 more)

### Community 52 - "branch_workflow.e2e.ts"
Cohesion: 0.32
Nodes (11): check(), commitSelected(), dialog(), git(), merge(), mergeButton(), openReview(), prepare() (+3 more)

### Community 53 - "space_api.spec.ts"
Cohesion: 0.14
Nodes (13): addThree(), fill(), folderOf(), git(), Id, mergeIntoMain(), NOW, onDisk() (+5 more)

### Community 54 - "teach/fixtures.ts"
Cohesion: 0.12
Nodes (26): recordHash(), seal(), BASELINE, CANDIDATE, EVIDENCE, EXPERIMENT, KINDS, LESSON (+18 more)

### Community 55 - "records.ts"
Cohesion: 0.10
Nodes (24): Composition and trust boundaries, Budget, Envelope, Experiment, Hash, LearningKind, LearningRecord, Lesson (+16 more)

### Community 56 - "file"
Cohesion: 0.05
Nodes (36): How you work, If it goes wrong, The decisions block, The rules you never bend, What you report, Where the work comes from, APP, change() (+28 more)

### Community 57 - "server.ts"
Cohesion: 0.20
Nodes (16): codexSkills(), companionSkills(), files, helperBody(), helperDefinition(), helperInstructions(), skill(), skills (+8 more)

### Community 58 - "brewquest_api.ts"
Cohesion: 0.04
Nodes (73): OutputSink, ProcessRequest, ProcessResult, running, stopProcesses(), streamProcess(), nodeUserGit(), UserGit (+65 more)

### Community 59 - "band_host.tsx"
Cohesion: 0.09
Nodes (31): MOOD_COLOR, MOOD_WORD, DIFFICULTIES, pickBand(), saveDifficulty(), drawDifficultyBand(), AIR, body() (+23 more)

### Community 60 - "parse.ts"
Cohesion: 0.10
Nodes (21): BUDGET_CAPS, BYTES, CREATED_PATTERN, HASH_PATTERN, ID_PATTERN, MAX_LIST, MAX_PAIRS, SUPPORTED_VERSIONS (+13 more)

### Community 61 - "plan_changes.ts"
Cohesion: 0.13
Nodes (34): Applied, applyPlanChange(), bulk(), childQuest(), found(), linked(), mapIds(), moved() (+26 more)

### Community 62 - "Queue-tea: panel redesign"
Cohesion: 0.22
Nodes (8): Handoff card, Queue-tea: panel redesign, Shortcuts and palette, The images, described, The panel, top to bottom, What Rohan chose, What the panel can draw (this build's mod API), Where to change it

### Community 63 - "ref_types"
Cohesion: 0.05
Nodes (88): APP, chronicleOf(), dayBefore(), dayTimeOf(), hasTimeIn(), hasTimeThisWeek(), lineOf(), minutesIn() (+80 more)

### Community 64 - "messages.ts"
Cohesion: 0.16
Nodes (9): getOnce(), isPublicAddress(), lookupOf(), PRIVATE, PrivateHost, RANGES, readPage(), servers (+1 more)

### Community 65 - "audit_reply.ts"
Cohesion: 0.13
Nodes (23): findingLimitOf(), alternativesOf(), auditBlockOf(), auditOfReply(), AuditRead, Checked, Dropped, findingOf() (+15 more)

### Community 66 - "filing_controller.ts"
Cohesion: 0.08
Nodes (40): Audit: what the menu exposes of the engine, Order to fix them, Problems not on the list, Task 9: `conversation` and `message_check`, drawQuestion(), closeBand(), showBand(), checkMessage() (+32 more)

### Community 67 - "list_detail.tsx"
Cohesion: 0.13
Nodes (22): DETAIL_FLOATS_BELOW, DetailEscape, escapeInDetails(), focusTitle(), isHeld(), isTextField(), ListDetail(), ListDetailLayout (+14 more)

### Community 68 - "commit-chai-n.md"
Cohesion: 0.25
Nodes (7): Branch names, Commits, Merging and pulling, Pull requests, The findings block, The rule you never bend, What you report

### Community 69 - "state_management/graph_layout.ts"
Cohesion: 0.16
Nodes (11): LayoutInput, layoutOf(), GraphLayoutState, LAYING, LayoutMessage, LayoutRun, Run, useGraphLayout() (+3 more)

### Community 70 - "ref_node_fs"
Cohesion: 0.10
Nodes (17): APP, at, errors, fileTitled(), notesDir(), APP, event(), plantClaude() (+9 more)

### Community 71 - "designs_page.tsx"
Cohesion: 0.09
Nodes (46): DETAIL_IS_PAGE_BELOW, useWindowWidth(), commentError(), Drafted, draftOf(), labelError(), lineOf(), Names (+38 more)

### Community 72 - "renderer/features/notes/domain/note_canvas.ts"
Cohesion: 0.09
Nodes (37): canvasOf(), canvasText(), edgeOf(), extrasOf(), isId(), isObject(), isPlace(), isSize() (+29 more)

### Community 73 - "codex_source.ts"
Cohesion: 0.12
Nodes (13): codexEvents, CodexObservation, commandOf(), parse(), Row, now, textOf(), cache (+5 more)

### Community 74 - "package.json"
Cohesion: 0.09
Nodes (18): author, description, license, main, name, private, productName, version (+10 more)

### Community 75 - "chai-pter.md"
Cohesion: 0.29
Nodes (6): Before you write, How you write, Keeping docs true, The findings block, What you don't do, What you report

### Community 76 - "ics_import.ts"
Cohesion: 0.11
Nodes (38): addDays(), appOf(), Clock, cut(), durationOf(), hashOf(), IcsRead, isRepeating() (+30 more)

### Community 77 - "recipe_panel.tsx"
Cohesion: 0.15
Nodes (24): checkTally(), isRecipeDetail(), progressOf(), RECIPE_DETAILS, recipeStatus, showsSteps(), showsTechnical(), IDS (+16 more)

### Community 78 - "plan_rules.spec.ts"
Cohesion: 0.12
Nodes (27): quests(), openCountOf(), Backlog, backlogOf(), dropBefore(), foldKey(), isSaga(), pointsOf() (+19 more)

### Community 79 - "design_editor.tsx"
Cohesion: 0.11
Nodes (47): colourError(), numberError(), Box, clamp(), copyWithIds(), DESIGN_FRAME, duplicateLayer(), Handle (+39 more)

### Community 80 - "tea-dd.md"
Cohesion: 0.33
Nodes (5): How you work, Pick a test profile first, The findings block, What you never do, What you report

### Community 81 - "claude"
Cohesion: 0.20
Nodes (10): BrewQuest: from a note to quests, Filing, Learning from your reviews, Limits, Q09's child quests, The review, What it reads, What main checks before you see it (+2 more)

### Community 82 - "scripts"
Cohesion: 0.15
Nodes (13): scripts, build, dev, e2e, e2e:packaged, install-app, package, package:stage (+5 more)

### Community 83 - "Branch workflow in Queue-tea"
Cohesion: 0.18
Nodes (11): Acceptance checks, Branch workflow in Queue-tea, Conflicts and recovery, Data and implementation boundaries, Implemented flow and validation, Keep the app update tied to integrated source, Screen layout, Status and motion (+3 more)

### Community 86 - "notes_backup.spec.ts"
Cohesion: 0.19
Nodes (13): change(), created(), data(), exported(), fillRealm(), historyCount(), LOOSE, NOW (+5 more)

### Community 89 - "file_task.ts"
Cohesion: 0.09
Nodes (40): Task 1: the engine's three additions, Task 2: Filing and editing carry the choice, cleared(), edited(), editTaskUseCase(), TaskEdit, withoutDue(), withoutProfile() (+32 more)

### Community 90 - "calendar_days.ts"
Cohesion: 0.20
Nodes (25): addDays(), addMonths(), CALENDAR_MODES, CalendarMode, dayOfNumber(), daysFrom(), monthStartOf(), monthWeeksOf() (+17 more)

### Community 91 - "domain/format.ts"
Cohesion: 0.11
Nodes (31): clockTime(), two(), dayName(), dayOf(), isClaudeOut(), manaLeft(), refillTime(), NOW (+23 more)

### Community 92 - "ref_node_child_process"
Cohesion: 0.11
Nodes (26): request(), Deps, setup(), updateService(), majorOf(), setup(), updateWatch(), WatchDeps (+18 more)

### Community 93 - "settings_api.ts"
Cohesion: 0.15
Nodes (23): cleanHomeNav(), cleanSettings(), DEFAULT_SETTINGS, HOME_GROUPS, homeNavOf(), isFolds(), isHomeNav(), isLastProject() (+15 more)

### Community 94 - "Designs tab"
Cohesion: 0.10
Nodes (21): How you judge, How you label a finding, On a quest, What you answer without a quest, What you look at, outcome(), version(), sources() (+13 more)

### Community 95 - "tasks_controller.ts"
Cohesion: 0.03
Nodes (103): codexOperations(), CodexRefusal, readable(), Global constraints, Guild helpers on tasks: implementation plan, Review focus, Task 4: The turn's instruction and the first message, Task 5: Noting helper runs and the reminder at done (+95 more)

### Community 96 - "Time and mana tracking: proposed design (Q01)"
Cohesion: 0.10
Nodes (18): Daily work time in a Realm, Earlier recorded time, Recording and recovery, Scope, Verification, Where the total appears, Acceptance checks, Capability map (+10 more)

### Community 97 - "Branch workflow completion — 5 November 2026"
Cohesion: 0.40
Nodes (4): Branch workflow completion — 5 November 2026, Completed behavior, Handoff and supported boundaries, Verification commands and actual output

### Community 98 - "Dialog"
Cohesion: 0.04
Nodes (81): CALENDAR_IMPORT_ROWS, DEFAULT_LOG_PATH, FOCUS_SETTLE_MS, TOAST_ACTION_MS, TOAST_MS, XP_BY_DIFFICULTY, Dialog(), Props (+73 more)

### Community 100 - "ics.spec.ts"
Cohesion: 0.10
Nodes (32): ownUidOf(), changeIn(), dateOf(), eventLines(), ICS_PRODID, IcsExportContext, icsOf(), localOf() (+24 more)

### Community 101 - "plan_board.ts"
Cohesion: 0.12
Nodes (32): BoardCard, BoardLane, boardOf(), countIn(), DONE_SHOWN, emptyColumns(), FOLD_ORDER, folded() (+24 more)

### Community 102 - "teacide_api.ts"
Cohesion: 0.16
Nodes (21): BrewSent, EvidenceInput, evidenceInputOf(), idOf(), plain(), setupOf(), TeacideApi, TeacideDeps (+13 more)

### Community 103 - "Task Log"
Cohesion: 0.40
Nodes (4): 2026-11-03, 2026-11-05, 2026-11-06, Task Log

### Community 104 - "projectView"
Cohesion: 0.09
Nodes (16): ACCOUNTS, BOARD, input(), open(), realmOf(), ok(), open(), VIEW (+8 more)

### Community 105 - "Gaps"
Cohesion: 0.11
Nodes (19): 2. Codex time, 3. Activity steps, 4. The time budget, Checking the record, G10. Smaller ones, G1. Work outside Claude Code counts nothing, G2. A gap over the limit counts zero, not the limit, G3. A long tool call counts zero (+11 more)

### Community 106 - "workspace-app.md"
Cohesion: 0.16
Nodes (9): Parallel quests: implementation decisions, Commands, Develop, Helpers, Install, License, Queue-tea, Settings (+1 more)

### Community 107 - "Part 2: edits"
Cohesion: 0.15
Nodes (14): Read, Edit, Task 2: The record, Task 5: Time and effort, Task 7: The message check, Part 2: edits, Review focus, Task 3: edits in the window (+6 more)

### Community 108 - "audit_shape.ts"
Cohesion: 0.15
Nodes (23): pathOf(), readStore(), StoreDeps, teacideFolder(), writeStore(), auditOf(), emptyStore(), isEvidence() (+15 more)

### Community 109 - "spec.md"
Cohesion: 0.17
Nodes (9): 1. The board: Backlog, In progress, Blocked, Done, 2. Recoverable tasks, 3. Checkpoints in place of the handoff note, Plan: the board, recoverable tasks and checkpoints, Later, Next: smarter filing, Not planned, Roadmap: the outside review, checked against the code (+1 more)

### Community 110 - "plan_view.ts"
Cohesion: 0.21
Nodes (23): snapshotOf(), minutesOf(), parentQuestsOf(), planRealmOf(), statusOf(), bulkOpOf(), filtersOf(), idsOf() (+15 more)

### Community 111 - "edits.e2e.ts"
Cohesion: 0.24
Nodes (5): APP, onDisk(), SEED, stored(), titled()

### Community 112 - "brew_reply.ts"
Cohesion: 0.08
Nodes (42): blockOf(), DIFFICULTIES, draftOfReply(), isOpenTopLevel(), isRaw(), matchOf(), parentOf(), PRIORITIES (+34 more)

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
Cohesion: 0.06
Nodes (58): readCodexSession(), operation, state, Observation, observeTask(), readMana(), activeOf(), allowanceOf() (+50 more)

### Community 117 - "view_store.ts"
Cohesion: 0.07
Nodes (29): View, allowanceAtom, bandAtom, bandQueueAtom, blockingAtom, budgetAtom, busyAtom, canContinueAtom (+21 more)

### Community 118 - "calendar_page.tsx"
Cohesion: 0.15
Nodes (25): dayError(), EVENT_FIELDS, EventErrors, EventField, EventForm, eventInputOf(), lengthError(), FORM (+17 more)

### Community 119 - "brew_lessons.ts"
Cohesion: 0.16
Nodes (21): keepOutcome(), OutcomeDeps, outcomesFolder(), pathOf(), readOutcomes(), FIELDS, isCount(), keptOf() (+13 more)

### Community 120 - "main"
Cohesion: 0.13
Nodes (21): main(), Duet execution audit, Root cause, What changed, What's left, and where it belongs, Current, graphify's cache is tracked by git, Marked done, but the code was never committed (+13 more)

### Community 121 - "designs.e2e.ts"
Cohesion: 0.17
Nodes (12): APP, CHART, designFile(), errors, json(), layerOn(), onDisk(), PAIR (+4 more)

### Community 122 - "judgements.spec.ts"
Cohesion: 0.26
Nodes (10): Asked, askedOf(), idOf(), judgementWatch(), asking(), broken, realm(), setup() (+2 more)

### Community 123 - "Queue-tea, the workspace app"
Cohesion: 0.33
Nodes (6): Branch review and merge, Check it, Flavors, Install it, Queue-tea, the workspace app, Run it

### Community 124 - "library_api.ts"
Cohesion: 0.15
Nodes (23): bookOf(), isPageCount(), LibraryApi, LibraryDeps, pageIn(), DUNE, NOW, onDisk() (+15 more)

### Community 125 - "plan_calendar.spec.tsx"
Cohesion: 0.09
Nodes (16): ACTIVE, BOARD, FIRST, HELD, open(), RECIPE, CALL, NOW (+8 more)

### Community 126 - "Calendar"
Cohesion: 0.11
Nodes (17): Acceptance checks, Architecture, Calendar, Decisions, Fields and their checks, Acceptance checks, Architecture, Calendar import and export with ICS (+9 more)

### Community 127 - "plan_filters.tsx"
Cohesion: 0.21
Nodes (16): filterCount(), isChanged(), removeView(), sameFilters(), sameName(), saveView(), state, updateView() (+8 more)

### Community 128 - "settings.spec.tsx"
Cohesion: 0.10
Nodes (16): KNOWN, NEW, open(), TWO, FAILED, NEW_FOLDER, open(), BOARD (+8 more)

### Community 129 - "Helper policies"
Cohesion: 0.11
Nodes (18): timed(), report(), Boundaries, Commands and tools, Helpers and companion skills, Queue-tea in Codex, Standalone setup for CLI, desktop or IDE, Start from Queue-tea (+10 more)

### Community 130 - "Design"
Cohesion: 0.11
Nodes (17): Acceptance criteria, Bulk edits, Design, For developers, Goal, How it works, Keys and focus, Limits (+9 more)

### Community 131 - "teacide.ts"
Cohesion: 0.10
Nodes (21): Sent, TeacideFlows, listeners, onTrayChanged(), tellTrayChanged(), AuditOutcome, AuditProgress, AuditSetup (+13 more)

### Community 132 - "designs.spec.tsx"
Cohesion: 0.11
Nodes (16): designsOf(), ok(), readEach(), ready(), scene(), versionOf(), NUDGE_PX, Badge() (+8 more)

### Community 133 - "first_window.e2e.ts"
Cohesion: 0.32
Nodes (5): APP, FIRST, record(), recordFile(), replaceRecord()

### Community 135 - "audit_brief.ts"
Cohesion: 0.18
Nodes (17): AUDIT_BRIEF_LIMITS, AuditBriefInput, auditBriefOf(), evidenceLabel(), heldOf(), inTag(), lookAgainOf(), MODES (+9 more)

### Community 136 - "brew_brief.ts"
Cohesion: 0.21
Nodes (15): BRIEF_LIMITS, BriefInput, briefOf(), clip(), CONTEXT_FILES, DRAFT_BLOCK, EXAMPLE, fenced() (+7 more)

### Community 137 - "Merge-check dependency setup"
Cohesion: 0.29
Nodes (6): Decision and limits, Merge-check dependency setup, Preparing dependencies, Progress, retries and closing the review, Regression coverage and activation, Verification on 12 November 2026

### Community 138 - "flows.e2e.ts"
Cohesion: 0.15
Nodes (9): APP, change(), editTask(), git(), noRequests(), onDisk(), run, session() (+1 more)

### Community 139 - "realms_api.ts"
Cohesion: 0.11
Nodes (27): projectsFolder(), canWrite(), installCommand(), openedFromUrl(), OpeningDeps, logged, run, commandFileIn() (+19 more)

### Community 140 - "mac.ts"
Cohesion: 0.22
Nodes (16): appleScriptText(), bringForwardArgv(), FORWARD_FOUND, FORWARD_MISSING, itermPass(), openLineArgv(), openVsCode(), script() (+8 more)

### Community 141 - "quest"
Cohesion: 0.13
Nodes (14): BOARD, NOTES, ok(), open(), ADMINS, CHOICES, dialog(), LOGIN (+6 more)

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
Cohesion: 0.14
Nodes (16): appMenu(), command(), letter(), Send, items(), menu(), named(), TAB_LABELS (+8 more)

### Community 146 - "Queue-tea architecture"
Cohesion: 0.20
Nodes (10): AppError, 1. The shape of the mod, 2. Rules, 3. The layers, in a picture, 4. Pressing Start, step by step, 7. Tests, 8. Getting there, 9. Not part of the restructure (+2 more)

### Community 147 - "Architecture"
Cohesion: 0.08
Nodes (28): claude(), Part 3: setting out and coming back, Review focus, Task 1: the mod's half, Task 2: the terminals, Task 3: Start in main, Task 4: Judgement, Finish and Back in main, Task 5: the flows in the window (+20 more)

### Community 148 - "test_support.ts"
Cohesion: 0.17
Nodes (13): questAheadOf(), QUEST, CHRONICLE, DESIGNS, GAME, helperJob(), HOARD, LIBRARY (+5 more)

### Community 149 - "home_page.spec.tsx"
Cohesion: 0.12
Nodes (12): BOARD, button(), group(), MAIN, MANA, one(), open(), OTHER (+4 more)

### Community 150 - "Scene"
Cohesion: 0.23
Nodes (8): AUTOSAVE_MS, commit(), History, historyOf(), redo(), undo(), SaveState, Scene

### Community 151 - "ref_node_path"
Cohesion: 0.04
Nodes (27): git(), run, APP, errors, PNG, APP, APP, Board (+19 more)

### Community 152 - "The quests"
Cohesion: 0.11
Nodes (18): Q13.10 Regression audits with before and after, Q13.11 Competitive review against products Rohan picks, Q13.12 Accessibility checks with a person's review, Q13.13 Targeted tests for Tea-DD, and the finding's quest, Q13.14 Tea-cide joins a quest's helpers, between Mocha Mockup and Tea-DD, Q13.15 The recipe shows both taste-tests, Q13.16 Tea-cide's panel and review sheet on the quest, Q13.17 Tea-cide's agent on a quest, its Guild Hall card, and the audits without a quest (+10 more)

### Community 153 - "menu_button.tsx"
Cohesion: 0.18
Nodes (14): MENU_EDGE_PX, MENU_GAP_PX, useDismiss(), Box, lift(), MenuButton(), MenuChoice, MenuItem (+6 more)

### Community 154 - "check_layers.mjs"
Cohesion: 0.21
Nodes (14): Task 2: The layer check, checkLayers(), CLAUDE_MAY(), cyclesIn(), edgeProblem(), importsOf(), isData(), isTypeOnly() (+6 more)

### Community 155 - "notes.e2e.ts"
Cohesion: 0.16
Nodes (13): brewQuestDrafts(), brewQuestIsMissing(), line(), plantBrewQuest(), APP, errors, Filed, noteFiles() (+5 more)

### Community 156 - "A task's life"
Cohesion: 0.22
Nodes (9): A task's life, Codex in place of Claude Code, Coming back later, Features, Filing a task, Finishing a task, Parallel quests and branches, Putting a task back (+1 more)

### Community 157 - "note_graph_draw.ts"
Cohesion: 0.18
Nodes (13): GRAPH_LABEL_CHARS, GraphNode, NoteGraph, drawGraph(), GraphColours, GraphFrame, GraphViewBox, radiusOf() (+5 more)

### Community 158 - "brew_robot.tsx"
Cohesion: 0.15
Nodes (11): BrewMood, ARM_UP, ARMS_DOWN, EYES, Paint, pixels(), Pose, Px (+3 more)

### Community 159 - "finding_detail.tsx"
Cohesion: 0.23
Nodes (13): choicesOf(), shotsOf(), DECISION_ORDER, FindingDetail(), List(), Part(), Props, FindingList() (+5 more)

### Community 160 - "agents/brewquest.md"
Cohesion: 0.50
Nodes (3): Before you draft, How you draft, What you answer

### Community 161 - "Repository Rules"
Cohesion: 0.40
Nodes (4): Forms, Repository Rules, Visual artifacts, Writing code

### Community 162 - "canonical.ts"
Cohesion: 0.17
Nodes (14): RFC-8785, LONE_SURROGATE, MAX_DEPTH, UNHASHED_KEYS, canonical(), isPlain(), text(), at() (+6 more)

### Community 163 - "transitions.ts"
Cohesion: 0.17
Nodes (13): Evidence, ExperimentState, Kind, LessonState, TeachRecord, fail(), Result, TeachError (+5 more)

### Community 164 - "Queue-tea: workspace app"
Cohesion: 0.14
Nodes (14): chronicle(), game(), 6. The app: frontend, backend and storage, Acceptance criteria, Build order, for the plan, Checked, Data, Decisions (+6 more)

### Community 165 - "note_graph.ts"
Cohesion: 0.25
Nodes (12): aroundOf(), GraphFilter, GraphNodeKind, graphOf(), GraphSteps, noteGraphOf(), questNodeId(), SHOW_ALL (+4 more)

### Community 166 - "check_engine_line.spec.ts"
Cohesion: 0.19
Nodes (12): APP, check(), run, TSC, BIG_FIXTURE_TIMEOUT_MS, BUDGET_SPECS, TEST_HOOK_TIMEOUT_MS, TEST_TIMEOUT_MS (+4 more)

### Community 167 - "claude_host.ts"
Cohesion: 0.31
Nodes (7): Task 1: the file seam, bytesOf(), hostOf(), readInRanges(), FileTooLarge, ENGINE_FILE_LIMIT, unixFiles()

### Community 168 - "list_detail.e2e.ts"
Cohesion: 0.15
Nodes (6): APP, DETAIL_PARTS, isFocusInDetails(), openByKeys(), PAGES, TASKS

### Community 169 - "note_graph_view.spec.tsx"
Cohesion: 0.22
Nodes (10): aimedAt(), fakeRun(), graphArea(), hoverOn(), press(), Props, propsOf(), realm (+2 more)

### Community 170 - "overrides"
Cohesion: 0.50
Nodes (4): overrides, d3-dispatch, d3-quadtree, d3-timer

### Community 171 - "NoteMode"
Cohesion: 0.40
Nodes (5): NoteMode, Global Constraints, Notes knowledge graph view Implementation Plan, Review Focus, Task 6: End to end, the docs and the final checks

### Community 172 - "release_guard.mjs"
Cohesion: 0.26
Nodes (10): esbuild, writeBundle(), currentProvenance(), git(), releaseProblem(), root, run(), candidate (+2 more)

### Community 173 - "recipe_panel.spec.tsx"
Cohesion: 0.18
Nodes (8): DEFAULT_RECIPE_DETAIL, ORDER, recipe(), show(), forgetRecipeDetail(), RecipeDetailChoice, RecipeDetail, RecipeHelper

### Community 174 - "Home dashboard and quest navigation (Q06)"
Cohesion: 0.15
Nodes (12): Acceptance criteria, Design, Goal, Home dashboard and quest navigation (Q06), Keys, Limits, Narrow window, Open questions (+4 more)

### Community 175 - "plan_board.e2e.ts"
Cohesion: 0.17
Nodes (5): APP, TASKS, CALENDAR_HOUR_PX, CALENDAR_OPEN_HOUR, PLAN_CALENDAR_FOLDS_BELOW

### Community 176 - "shell.spec.tsx"
Cohesion: 0.20
Nodes (8): BOARD, FIRST, key(), open(), palette(), SECOND, NOTES, NotesView

### Community 177 - "Tea-cide: the design and decision helper"
Cohesion: 0.18
Nodes (11): Audits without a quest, Decisions, Filing these quests in Queue-tea, How it works, Limits, On a quest, Tea-cide: the design and decision helper, The finding (+3 more)

### Community 178 - "bundle.spec.ts"
Cohesion: 0.31
Nodes (8): commitOfProvenance(), isNumber(), relaunchArgv(), Restored, restoredOf(), run, versionOfPlist(), installedBuild()

### Community 179 - "board.spec.tsx"
Cohesion: 0.20
Nodes (5): BOARD, FIRST, open(), SAGA, SECOND

### Community 180 - "description_files.spec.tsx"
Cohesion: 0.29
Nodes (6): box(), drop(), open(), pane(), pick(), saved()

### Community 181 - "Tea-ch architecture and first pilot"
Cohesion: 0.20
Nodes (7): Activation, recovery and native release, Decisions and ownership, Experiment, bounds and decision, First pilot and reviewer rubric, Ground and evidence, Handoff checks, Tea-ch architecture and first pilot

### Community 182 - "card_grids.e2e.ts"
Cohesion: 0.07
Nodes (16): Drafting a version for the Designs tab, How you work, The findings block, What you don't do, What you report, APP, Box, width() (+8 more)

### Community 183 - "transitions.test.ts"
Cohesion: 0.20
Nodes (7): EXPERIMENT_STATES, LESSON_STATES, SEALED_EXPERIMENT, EXPERIMENT_MOVES, ILLEGAL, LESSON_MOVES, UNSUPPORTED

### Community 184 - "AT"
Cohesion: 0.33
Nodes (8): AT, step(), checkpoint(), now(), run(), stageMarks(), started(), step()

### Community 185 - "engine_api.ts"
Cohesion: 0.02
Nodes (152): ContentProps, MORE_PAGES, SheetProps, TABS, ALL, hrefOf(), MOVED, Route (+144 more)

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

### Community 190 - "note_graph_layout.spec.ts"
Cohesion: 0.33
Nodes (5): GraphEdge, nextNode(), nodeAt(), Point, Task 2: The layout, hit testing and the pinned dependency

### Community 191 - "workspace_edits.spec.ts"
Cohesion: 0.29
Nodes (4): BOARD, fail, open(), ROW

### Community 192 - "Tea-cide workspace: design record"
Cohesion: 0.29
Nodes (7): pen.dev and the other local tools, Screens to compare, Tea-cide workspace: design record, The rebuild: Tea-cide's panel and sheet on a quest (Q13.14 to Q13.18), What the page takes from them, Where the designs came from, Where the page differs, and why

### Community 193 - "5. Defect Detection Categories"
Cohesion: 0.29
Nodes (7): 5. Defect Detection Categories, A. Visual Design, B. Interaction and Behavioral Design, C. Usability and Cognitive Experience, D. Product Design, E. Accessibility, F. Responsive and Adaptive Design

### Community 194 - "card_note.ts"
Cohesion: 0.53
Nodes (5): cardNote, HandoffSection, handoffSections(), isHeading(), checkpointSections()

### Community 195 - "sky_time.ts"
Cohesion: 0.70
Nodes (3): skyAt(), skyOf(), SkyTime

### Community 196 - "19. Implementation Strategy"
Cohesion: 0.40
Nodes (5): 19. Implementation Strategy, Phase 1 — Foundation and MVP, Phase 2 — Application Interaction, Phase 3 — Decision Intelligence, Phase 4 — Advanced Capabilities

### Community 197 - "Tea-Concile"
Cohesion: 0.40
Nodes (5): Child quests, How it works now, Tea-Concile, The skill it grew from (Q08.1), What waits on Q02

### Community 198 - "Git modes"
Cohesion: 0.50
Nodes (4): Git modes, How it works, What blocked Git before (Q02.1), What Branches already covers, and what's left

## Knowledge Gaps
- **11 isolated node(s):** `../tsconfig.json`, `RFC-5545`, `RFC-5545`, `@types/d3-force`, `@types/node` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1879 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `vitest` to `meeting_notes.ts`, `Spinner`, `brew_quest.tsx`, `designs_api.spec.ts`, `new_quest_sheet.tsx`, `taste_sheet.tsx`, `notes_api.ts`, `Spinner`, `App`, `File Structure`, `main.ts`, `concile_report.ts`, `home_page.tsx`, `designs.ts`, `core/logger.ts`, `notes.ts`, `game.ts`, `branch_api.ts`, `notes.spec.tsx`, `preact`, `record_source.ts`, `calendar_api.ts`, `helper_card.tsx`, `constants/constants.ts`, `claude_code.ts`, `plan.ts`, `feedback.e2e.ts`, `space_api.spec.ts`, `file`, `server.ts`, `brewquest_api.ts`, `plan_changes.ts`, `ref_types`, `messages.ts`, `audit_reply.ts`, `list_detail.tsx`, `state_management/graph_layout.ts`, `ref_node_fs`, `designs_page.tsx`, `renderer/features/notes/domain/note_canvas.ts`, `codex_source.ts`, `package.json`, `recipe_panel.tsx`, `plan_rules.spec.ts`, `design_editor.tsx`, `notes_backup.spec.ts`, `calendar_days.ts`, `domain/format.ts`, `ref_node_child_process`, `settings_api.ts`, `Dialog`, `ics.spec.ts`, `plan_board.ts`, `teacide_api.ts`, `projectView`, `brew_reply.ts`, `scope.ts`, `calendar_page.tsx`, `brew_lessons.ts`, `judgements.spec.ts`, `library_api.ts`, `plan_calendar.spec.tsx`, `plan_filters.tsx`, `settings.spec.tsx`, `designs.spec.tsx`, `audit_brief.ts`, `brew_brief.ts`, `realms_api.ts`, `mac.ts`, `quest`, `app_menu.ts`, `test_support.ts`, `home_page.spec.tsx`, `Scene`, `menu_button.tsx`, `note_graph_draw.ts`, `brew_robot.tsx`, `note_graph.ts`, `check_engine_line.spec.ts`, `note_graph_view.spec.tsx`, `release_guard.mjs`, `recipe_panel.spec.tsx`, `shell.spec.tsx`, `bundle.spec.ts`, `board.spec.tsx`, `description_files.spec.tsx`, `AT`, `engine_api.ts`, `tokens.spec.ts`, `note_graph_layout.spec.ts`, `workspace_edits.spec.ts`, `sky_time.ts`?**
  _High betweenness centrality (0.081) - this node is a cross-community bridge._
- **What connects `../tsconfig.json`, `RFC-5545`, `RFC-5545` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `meeting_notes.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10434782608695652 - nodes in this community are weakly interconnected._
- **Why does `main()` connect `main` to `Repository Rules`, `record_source.ts`, `Gaps`, `core/logger.ts`, `server.ts`, `Queue-tea, the workspace app`, `A task's life`, `Tea-concile`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **Should `Spinner` be split into smaller, more focused modules?**
  _Cohesion score 0.08880666049953746 - nodes in this community are weakly interconnected._
- **Why does `Host` connect `record_source.ts` to `designs_api.spec.ts`, `tasks_controller.ts`, `realms_api.ts`, `File Structure`, `main.ts`, `core/logger.ts`, `Part 3: setting out and coming back`, `emptyRecord`, `Queue-tea: workspace app`, `calendar_api.ts`, `claude_host.ts`, `claude_code.ts`, `space_api.spec.ts`, `ref_types`, `settings_api.ts`, `audit_shape.ts`, `Part A: the mod`, `scope.ts`, `brew_lessons.ts`, `library_api.ts`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._
- **Should `Refusal` be split into smaller, more focused modules?**
  _Cohesion score 0.059883236030025024 - nodes in this community are weakly interconnected._