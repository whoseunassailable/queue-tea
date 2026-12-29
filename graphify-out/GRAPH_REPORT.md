# Graph Report - fix-windows-desktop-failures  (2026-12-29)

## Corpus Check
- 936 files · ~1,113,646 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 20 file(s) not represented in the graph (top: .css 12, (none) 4, .pen 4)

## Summary
- 6753 nodes · 23068 edges · 183 communities (174 shown, 9 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 1056 edges (avg confidence: 0.92)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `cf22bc3e`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- meeting_notes.ts
- deps.ts
- scope.ts
- brew_quest.tsx
- designs_api.spec.ts
- evidence_import.ts
- event_form.ts
- taste_sheet.tsx
- teach_store.spec.ts
- families.ts
- teacide_page.tsx
- realms_api.spec.ts
- recipe_panel.tsx
- Meetings
- Queue-tea: design
- tasks_api.ts
- designs_api.ts
- record_source.ts
- main.ts
- version.test.mjs
- ranking.ts
- workspace_store.ts
- recipe.ts
- main
- vitest
- ui.test.tsx
- Workspace app, the rest of the road
- notes_api.ts
- ref_types
- calendar_items.ts
- engine_api.ts
- activity.ts
- branch_api.ts
- Part A: the mod
- palette.ts
- app.tsx
- file
- Task 3: Entities and pure rules
- calendar_api.ts
- hud.tsx
- teacide_api.ts
- constants/constants.ts
- constants/constants.ts
- devDependencies
- helpers_api.spec.ts
- commit_guard.ts
- view_store.ts
- compilerOptions
- Notes: the knowledge graph view
- plan.ts
- Notes
- audit_reply.ts
- branch_workflow.e2e.ts
- space_api.spec.ts
- services/diagnosis.ts
- settings_api.ts
- Shared Types (Task 1 writes them; every task uses them)
- brew_robot.tsx
- records.ts
- windows.ts
- orchestrate.ts
- plan_changes.ts
- Queue-tea: panel redesign
- services/time.ts
- bookmark_page.ts
- server.spec.ts
- filing_controller.ts
- parse.ts
- commit-chai-n.md
- harness.ts
- ref_claude_code
- Queue-tea in Codex
- renderer/features/notes/domain/note_canvas.ts
- plan_page.tsx
- package.json
- chai-pter.md
- ics_import.ts
- scene_edits.ts
- en.ts
- design_editor.tsx
- tea-dd.md
- 4. Screens
- scripts
- finding_detail.tsx
- tsconfig.json
- install_app.sh
- notes_backup.spec.ts
- project_views.ts
- calendar_days.ts
- t
- vitest
- space_api.spec.ts
- folder
- tasks_controller.ts
- Time and mana tracking: proposed design (Q01)
- Branch workflow completion — 5 November 2026
- docslog.test.ts
- release_guard.d.mts
- ics.spec.ts
- plan_board.ts
- brew_note.ts
- Task Log
- plan_page.tsx
- Gaps
- workspace-app.md
- register.tsx
- helper_stream.ts
- Plan: the board, recoverable tasks and checkpoints
- helpers_api.ts
- brewquest_api.spec.ts
- brew_draft.ts
- What Rohan sees
- .line-check-NZS8Gw/tsconfig.json
- audit_shape.ts
- detail_api.ts
- teacide.ts
- Bounded Tea-ch experiments
- brew_lessons.ts
- designs.e2e.ts
- book_form.ts
- Dialog
- Queue-tea, the workspace app
- library_api.ts
- codex_providers.ts
- Calendar
- plan_filters.tsx
- note_bookmarks.ts
- Tea-cide: the design and decision helper
- Design
- Scene
- Queue-tea: workspace app UI design
- designs.ts
- Queue-tea: workspace app
- dependency_setup.ts
- ref_node_child_process
- Queue-tea
- The recipe panel
- concile_report.ts
- The Academy: entry, states and action rules
- week_panel.tsx
- plan_pane.tsx
- list_detail.tsx
- Tea-cide — Human-Centric Design & Decision Intelligence Helper
- Helper policies
- Queue-tea architecture
- claude
- A task's life
- Branch workflow in Queue-tea
- assistant_providers.ts
- emptyRecord
- The quests
- menu_button.tsx
- Guild helpers on tasks
- @playwright/test
- scope.ts
- Architecture
- ollama.ts
- inspector.tsx
- agents/brewquest.md
- agents/tea-concile.md
- windows.spec.ts
- Designs tab
- Tea-cide workspace: design record
- Tea-concile
- ref_node_path
- claude_host.ts
- The record
- first_window.e2e.ts
- NoteMode
- Home dashboard and quest navigation (Q06)
- Git modes
- AT
- STAGED_SETUP
- design_files.ts
- 16. Example Evaluation Scenarios
- 8. Audit Modes
- 7. Human Perspective Simulation
- Merge-check dependency setup
- Repository Rules

## God Nodes (most connected - your core abstractions)
1. `vitest` - 184 edges
2. `t` - 183 edges
3. `Refusal` - 148 edges
4. `preact` - 112 edges
5. `emptyRecord()` - 112 edges
6. `EngineApi` - 94 edges
7. `reply()` - 92 edges
8. `Reply` - 87 edges
9. `fakeEngine()` - 84 edges
10. `ask()` - 82 edges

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

## Communities (183 total, 9 thin omitted)

### Community 0 - "meeting_notes.ts"
Cohesion: 0.08
Nodes (55): meetingOf(), MEETING, jsonOr(), meetingLines(), NoteFile, noteText(), OWNED, parseNote() (+47 more)

### Community 1 - "deps.ts"
Cohesion: 0.08
Nodes (30): anchored(), Block, entryOf(), verdictEntryOf(), walk(), windowsLogFileIn(), withBlock(), addMessageUseCase() (+22 more)

### Community 2 - "scope.ts"
Cohesion: 0.07
Nodes (73): projectsFolder(), Logger, GAME_WORDS, MESSAGES, reply(), readChronicle(), GameDeps, readGame() (+65 more)

### Community 3 - "brew_quest.tsx"
Cohesion: 0.08
Nodes (54): NOTE_BREW_DRAG_TYPE, countOf(), criteriaError(), criteriaOf(), errorsOf(), Filed, filedIn(), filedKeysOf() (+46 more)

### Community 4 - "designs_api.spec.ts"
Cohesion: 0.11
Nodes (15): COMMENTS, data(), git(), gitEnv, json(), NOW, onDisk(), PAIR (+7 more)

### Community 5 - "evidence_import.ts"
Cohesion: 0.07
Nodes (40): Transitions, CURATED_PROVENANCES, EVIDENCE_ID_DIGITS, EVIDENCE_ID_PREFIX, LINE_BREAK, OBSERVATION_LABEL, QUEST_PARTS, QUEST_SOURCE_PREFIX (+32 more)

### Community 6 - "event_form.ts"
Cohesion: 0.15
Nodes (29): whenOf(), dayError(), EVENT_FIELDS, EventErrors, EventField, EventForm, eventInputOf(), formOf() (+21 more)

### Community 7 - "taste_sheet.tsx"
Cohesion: 0.06
Nodes (58): FOCUS_SETTLE_MS, TOAST_ACTION_MS, TOAST_MS, Props, canTakeFocus(), closeOpenModals(), coverBehind(), focusDialog() (+50 more)

### Community 8 - "teach_store.spec.ts"
Cohesion: 0.05
Nodes (58): APP, audit(), auditNames(), Call, CHILD, Damage, deps(), EV0 (+50 more)

### Community 9 - "families.ts"
Cohesion: 0.08
Nodes (56): readChoices(), Task 10: The panel, the band, the status line and the commands, Global constraints, Guild helpers on tasks: implementation plan, Review focus, Task 1: The helper list and the record field, Task 2: Filing and editing carry the choice, 4.5 New task, and Add child task inline (+48 more)

### Community 10 - "teacide_page.tsx"
Cohesion: 0.11
Nodes (36): bytesOf(), pastedName(), SHOT_ACCEPT, shotError(), approvedCount(), areaError(), decisionOfKey(), evidenceError() (+28 more)

### Community 11 - "realms_api.spec.ts"
Cohesion: 0.06
Nodes (22): Account, plantGh(), statusOf(), APP, dayBefore(), fileOf(), records(), won() (+14 more)

### Community 12 - "recipe_panel.tsx"
Cohesion: 0.10
Nodes (33): dayAndTime(), checkTally(), DEFAULT_RECIPE_DETAIL, isRecipeDetail(), progressOf(), RECIPE_DETAILS, recipeStatus, showsSteps() (+25 more)

### Community 13 - "Meetings"
Cohesion: 0.08
Nodes (22): Acceptance checks, Architecture, Decisions, Fields and their checks, Meetings, Not in this quest, Screens, Testing (+14 more)

### Community 14 - "Queue-tea: design"
Cohesion: 0.10
Nodes (20): Errands, Helpers, Keeping usage down, Not included, Priority and difficulty, Queue-tea: design, Settings, Telling the mod a task looks done (+12 more)

### Community 15 - "tasks_api.ts"
Cohesion: 0.10
Nodes (56): inGameWords(), Refusal, activeTask(), goBack(), lastNoteAt(), putBackNow(), putBackQuest(), notYet() (+48 more)

### Community 16 - "designs_api.ts"
Cohesion: 0.15
Nodes (20): counted(), DesignsApi, DesignsDeps, fileOf(), folderArg(), idArg(), idsIn(), jsonOf() (+12 more)

### Community 17 - "record_source.ts"
Cohesion: 0.07
Nodes (51): p, onDisk(), onDisk(), The BrewMark archive, readProjectPlace(), areMinutes(), arePeriods(), backupPath() (+43 more)

### Community 18 - "main.ts"
Cohesion: 0.04
Nodes (73): BUSY_PROBE, COPY_LIMIT, FORBIDDEN_GIT, GH_CODE_WAIT_MS, GH_LOGIN_WAIT_MS, GH_PATHS, LOG_FILE, RESTART_FILE (+65 more)

### Community 19 - "version.test.mjs"
Cohesion: 0.08
Nodes (35): env, run, server, Task 2: The layer check, checkLayers(), CLAUDE_MAY(), cyclesIn(), edgeProblem() (+27 more)

### Community 20 - "ranking.ts"
Cohesion: 0.05
Nodes (88): Task 5: The shared resources' data and controllers, File Structure, Task 8: The task flow, Already built, Later, Next: smarter filing, Not planned, Roadmap: the outside review, checked against the code (+80 more)

### Community 21 - "workspace_store.ts"
Cohesion: 0.03
Nodes (136): HOME_GROUP_PAGE, Dragon(), GoldReward(), PriorityTag(), XpReward(), useWindowKeys(), allItemsOf(), canStartRow() (+128 more)

### Community 22 - "recipe.ts"
Cohesion: 0.14
Nodes (23): cleanLine(), currentStage(), fromCheckpoint(), fromHandoff(), FromNote, hasNote(), helpersOf(), isInRoute() (+15 more)

### Community 23 - "main"
Cohesion: 0.13
Nodes (21): main(), Duet execution audit, Root cause, What changed, What's left, and where it belongs, Current, graphify's cache is tracked by git, Marked done, but the code was never committed (+13 more)

### Community 24 - "vitest"
Cohesion: 0.04
Nodes (61): createLogger(), stackOf(), attempt(), failed(), isForbiddenGit(), nodeHost(), host, log (+53 more)

### Community 25 - "ui.test.tsx"
Cohesion: 0.06
Nodes (23): HELP_COMMANDS, answerHost(), fixturePath(), toBase64(), BAND, CLEAN, COMMAND, DEEP (+15 more)

### Community 26 - "Workspace app, the rest of the road"
Cohesion: 0.11
Nodes (18): Edit, After the first install, Part 2: edits, Part 5: an app you can install, Review focus, Review focus, Review focus, Stage A: the quest in hand, in full (+10 more)

### Community 27 - "notes_api.ts"
Cohesion: 0.05
Nodes (80): noteFileResponse(), Asked, askedOf(), Change, changeOf(), folderNameOf(), linesOf(), LINK_KINDS (+72 more)

### Community 28 - "ref_types"
Cohesion: 0.04
Nodes (72): After this plan, Feature-first restructure Implementation Plan, Global Constraints, Task 9: Keeping usage down, Task 1: the file seam, unixFiles(), checkProposal(), CREDITS (+64 more)

### Community 29 - "calendar_items.ts"
Cohesion: 0.08
Nodes (48): CALENDAR_HOUR_PX, CALENDAR_MONTH_DOTS, CALENDAR_MONTH_ITEMS, CALENDAR_OPEN_LEAD_PX, CALENDAR_WEEK_MIN_HOURS, AGENDA_DAYS, CalendarItem, compare() (+40 more)

### Community 30 - "engine_api.ts"
Cohesion: 0.07
Nodes (41): Change, changeEntry(), changeQuests(), dropQuest(), withoutQuest(), withoutReview(), withPlayNext(), withPriority() (+33 more)

### Community 31 - "activity.ts"
Cohesion: 0.05
Nodes (36): APP, DETAIL_PARTS, isFocusInDetails(), openByKeys(), PAGES, TASKS, codexEvents, CodexObservation (+28 more)

### Community 32 - "branch_api.ts"
Cohesion: 0.06
Nodes (103): OutputSink, streamProcess(), abandonMerge(), BranchDeps, completeMerge(), freshReview(), messageOf(), openMergeFolder() (+95 more)

### Community 33 - "Part A: the mod"
Cohesion: 0.13
Nodes (14): Global constraints, Part A: the mod, Part B: the app, Review focus, Task 10: the window's frame, Task 11: Home and Quests, read-only, Task 12: seen working, Task 2: the new record fields (+6 more)

### Community 34 - "palette.ts"
Cohesion: 0.14
Nodes (28): PALETTE_NOTE_ROWS, PALETTE_SNIPPET, actions(), allQuests(), canRun(), creates(), entry(), filterPalette() (+20 more)

### Community 35 - "app.tsx"
Cohesion: 0.04
Nodes (129): Content(), Answer, ask(), EngineRead, useEngineRead(), Props, State, Props (+121 more)

### Community 36 - "file"
Cohesion: 0.04
Nodes (38): APP, change(), git(), onDisk(), run, stored(), APP, onDisk() (+30 more)

### Community 37 - "Task 3: Entities and pure rules"
Cohesion: 0.07
Nodes (38): Task 3: Entities and pure rules, Allowance, Band, Checkpoint, claude-code, CommandRun, CommitProposal, Difficulty (+30 more)

### Community 38 - "calendar_api.ts"
Cohesion: 0.11
Nodes (40): baseName(), CalendarApi, CalendarDeps, icsNameOf(), importItemsOf(), viewOf(), CalendarFile, calendarText() (+32 more)

### Community 39 - "hud.tsx"
Cohesion: 0.04
Nodes (66): ContentProps, moodOf(), MORE_PAGES, SheetProps, tabOf(), TABS, useHour(), ALL (+58 more)

### Community 40 - "teacide_api.ts"
Cohesion: 0.14
Nodes (23): BrewSent, EvidenceInput, evidenceInputOf(), idOf(), plain(), setupOf(), TEACIDE_REFUSED_TOOLS, TeacideApi (+15 more)

### Community 41 - "constants/constants.ts"
Cohesion: 0.05
Nodes (91): body(), write(), NOTE_AUTOSAVE_MS, NOTE_PICKER_QUEST_ROWS, NOTE_PICKER_ROWS, dayOf(), BREW_MOODS, brewLineOf() (+83 more)

### Community 42 - "constants/constants.ts"
Cohesion: 0.03
Nodes (112): APP, TASKS, ACTIVITY_REFRESH_MS, CALENDAR_CLOCK_MS, CALENDAR_IMPORT_ROWS, CALENDAR_OPEN_HOUR, CANVAS_DRAG_PX, CANVAS_EXCERPT (+104 more)

### Community 43 - "devDependencies"
Cohesion: 0.10
Nodes (20): devDependencies, d3-force, electron, electron-builder, electron-vite, @fontsource/marcellus, @fontsource/nunito-sans, jsdom (+12 more)

### Community 44 - "helpers_api.spec.ts"
Cohesion: 0.06
Nodes (42): appleScriptText(), bringForwardArgv(), claudeLine(), codexLine(), codexOptions(), codexPasteLine(), FORWARD_MISSING, itermPass() (+34 more)

### Community 45 - "commit_guard.ts"
Cohesion: 0.15
Nodes (15): GIT_OPTIONS_WITH_VALUE, isCommitOrPush(), isRefused(), lex(), Lexed, readParens(), REFUSED_GIT, RESERVED (+7 more)

### Community 46 - "view_store.ts"
Cohesion: 0.07
Nodes (28): allowanceAtom, bandAtom, bandQueueAtom, blockingAtom, budgetAtom, busyAtom, canContinueAtom, checkedAtom (+20 more)

### Community 47 - "compilerOptions"
Cohesion: 0.12
Nodes (15): compilerOptions, isolatedModules, jsx, jsxImportSource, lib, module, moduleResolution, noEmit (+7 more)

### Community 48 - "Notes: the knowledge graph view"
Cohesion: 0.10
Nodes (19): Anti-goals, Approaches, Architecture, Clicking, Controls, Docs, Goals, Keys and screen readers (+11 more)

### Community 49 - "plan.ts"
Cohesion: 0.17
Nodes (31): blocksOf(), bulkOpOf(), byIdOf(), compareSiblings(), containerOf(), filtersOf(), idsOf(), isId() (+23 more)

### Community 50 - "Notes"
Cohesion: 0.08
Nodes (25): Acceptance checks, Answered, Architecture, Attachment boundaries and design choice, Attachments, Behaviour, Bookmarks, Decisions (+17 more)

### Community 51 - "audit_reply.ts"
Cohesion: 0.10
Nodes (30): AUDIT_BRIEF_LIMITS, AuditBriefInput, auditBriefOf(), evidenceLabel(), findingLimitOf(), heldOf(), inTag(), lookAgainOf() (+22 more)

### Community 52 - "branch_workflow.e2e.ts"
Cohesion: 0.33
Nodes (9): check(), commitSelected(), dialog(), merge(), mergeButton(), openReview(), prepare(), Acceptance criteria (+1 more)

### Community 53 - "space_api.spec.ts"
Cohesion: 0.12
Nodes (41): clearAfterMerge(), freeFolderSpace(), readFolderSpace(), removeTaskFolder(), ancestor(), gitIn(), graphOf(), headsOf() (+33 more)

### Community 54 - "services/diagnosis.ts"
Cohesion: 0.05
Nodes (57): held(), hold(), What the panel can draw (this build's mod API), Task 1: Scaffold, contract and queue order, Causes and routes, Diagnosis and ranking (TCH-08), Not composed yet, Ranking recurring gaps (+49 more)

### Community 55 - "settings_api.ts"
Cohesion: 0.11
Nodes (30): GithubApi, Login, accountsOf(), codeOf(), GhAccount, gitProtocolOf(), isGithubLogin(), rawAccounts() (+22 more)

### Community 56 - "Shared Types (Task 1 writes them; every task uses them)"
Cohesion: 0.24
Nodes (11): Read, Shared Types (Task 1 writes them; every task uses them), Task 11: Live try, move and install, Task 2: The record, Task 3: Reading git and making branches, Task 5: Time and effort, Task 6: The docs log, Task 7: The message check (+3 more)

### Community 57 - "brew_robot.tsx"
Cohesion: 0.10
Nodes (19): BREW_REACTION_MS, BrewActivity, BrewMood, brewMoodOf(), BrewReaction, BrewMoodState, useBrewMood(), BrewQuestCard() (+11 more)

### Community 58 - "records.ts"
Cohesion: 0.12
Nodes (24): Budget, Evidence, Experiment, ExperimentState, Hash, LearningKind, LearningRecord, Lesson (+16 more)

### Community 59 - "windows.ts"
Cohesion: 0.34
Nodes (14): application(), automationName(), bringForwardArgv(), claudeLine(), codex(), codexLine(), codexPasteLine(), encoded() (+6 more)

### Community 60 - "orchestrate.ts"
Cohesion: 0.06
Nodes (54): LOCK_RETRY_MS, LOCK_STALE_MS, held, LockBusy, LockDeps, olderThanStale(), ownerGone(), Take (+46 more)

### Community 61 - "plan_changes.ts"
Cohesion: 0.11
Nodes (42): Applied, applyPlanChange(), bulk(), childQuest(), found(), linked(), mapIds(), moved() (+34 more)

### Community 62 - "Queue-tea: panel redesign"
Cohesion: 0.25
Nodes (7): Handoff card, Queue-tea: panel redesign, Shortcuts and palette, The images, described, The panel, top to bottom, What Rohan chose, Where to change it

### Community 63 - "services/time.ts"
Cohesion: 0.14
Nodes (28): 1. The session's activity clock, leaveCodexUseCase(), noteSeen(), applyPending(), CHANGES, countToolCall(), createTracker(), nothing() (+20 more)

### Community 64 - "bookmark_page.ts"
Cohesion: 0.15
Nodes (10): BOOKMARK_AGENT, getOnce(), isPublicAddress(), lookupOf(), PRIVATE, PrivateHost, RANGES, readPage() (+2 more)

### Community 65 - "server.spec.ts"
Cohesion: 0.11
Nodes (27): log, loadCodexContext(), codexSkills(), companionSkills(), files, helperBody(), helperDefinition(), helperInstructions() (+19 more)

### Community 66 - "filing_controller.ts"
Cohesion: 0.04
Nodes (78): Audit: what the menu exposes of the engine, Order to fix them, Problems not on the list, Task 9: `conversation` and `message_check`, drawCup(), drawQuestion(), MOOD_COLOR, MOOD_WORD (+70 more)

### Community 67 - "parse.ts"
Cohesion: 0.05
Nodes (47): RFC-8785, BREWMARK_FIELDS, BREWMARK_RESULTS, BREWMARK_RUN_ID, BREWMARK_STATUS, BUDGET_CAPS, BYTES, CREATED_PATTERN (+39 more)

### Community 68 - "commit-chai-n.md"
Cohesion: 0.25
Nodes (7): Branch names, Commits, Merging and pulling, Pull requests, The findings block, The rule you never bend, What you report

### Community 69 - "harness.ts"
Cohesion: 0.09
Nodes (53): evidence(), Composition and trust boundaries, The synthetic loop (TCH-04), PROTECTED_EVALUATORS, Outcome, Receipt, Unsealed, fail() (+45 more)

### Community 70 - "ref_claude_code"
Cohesion: 0.08
Nodes (80): The eight items, Review Focus, Task 0: A clean start (Rohan runs these), Task 10: `tasks`: the queue side, Task 11: `tasks`: the task's own cycle, Task 13: Docs, then the real thing, Task 1: Pin what the tests don't cover yet, Task 7: Split the menu and the band in place (+72 more)

### Community 71 - "Queue-tea in Codex"
Cohesion: 0.20
Nodes (10): report(), Boundaries, Commands and tools, Helpers and companion skills, Queue-tea in Codex, Standalone setup for CLI, desktop or IDE, Start from Queue-tea, Verification (+2 more)

### Community 72 - "renderer/features/notes/domain/note_canvas.ts"
Cohesion: 0.09
Nodes (37): CANVAS_CARD_SIZE, CANVAS_CASCADE_PX, CANVAS_CURVE_PX, CANVAS_MIN_SIZE, anchorOf(), boundsOf(), Card, cardOf() (+29 more)

### Community 73 - "plan_page.tsx"
Cohesion: 0.17
Nodes (18): openCountOf(), Body(), NoMatch(), Opened, openerOf(), Picked, PlanLists(), PlanPage() (+10 more)

### Community 74 - "package.json"
Cohesion: 0.06
Nodes (41): esbuild, writeBundle(), author, description, license, main, name, overrides (+33 more)

### Community 75 - "chai-pter.md"
Cohesion: 0.29
Nodes (6): Before you write, How you write, Keeping docs true, The findings block, What you don't do, What you report

### Community 76 - "ics_import.ts"
Cohesion: 0.11
Nodes (37): addDays(), appOf(), Clock, cut(), durationOf(), hashOf(), IcsRead, isRepeating() (+29 more)

### Community 77 - "scene_edits.ts"
Cohesion: 0.23
Nodes (16): Box, clamp(), copyWithIds(), DESIGN_FRAME, duplicateLayer(), Handle, mapLayers(), moveBy() (+8 more)

### Community 78 - "en.ts"
Cohesion: 0.04
Nodes (69): STAGE_SCALE, clockTime(), two(), dayName(), isClaudeOut(), manaLeft(), refillTime(), NOW (+61 more)

### Community 79 - "design_editor.tsx"
Cohesion: 0.19
Nodes (23): handlesOf(), layerOf(), parentOf(), pathTo(), placeOf(), SaveState, useAutosave(), boxOf() (+15 more)

### Community 80 - "tea-dd.md"
Cohesion: 0.33
Nodes (5): How you work, Pick a test profile first, The findings block, What you never do, What you report

### Community 81 - "4. Screens"
Cohesion: 0.11
Nodes (19): 4.0 The Tasks layout decision, 4.10 History (here: All projects, last week), 4.11 Usage & time, 4.12 Settings, 4.13 Guild Hall, formerly the Tea Room, 4.14 First run with no projects, 4.15 The failed record, 4.16 States across screens (+11 more)

### Community 82 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, dev, e2e, e2e:packaged, install-app, package, package:stage (+6 more)

### Community 83 - "finding_detail.tsx"
Cohesion: 0.18
Nodes (16): honestOf(), choicesOf(), shotsOf(), DECISION_ORDER, FindingDetail(), List(), Part(), Props (+8 more)

### Community 86 - "notes_backup.spec.ts"
Cohesion: 0.18
Nodes (13): change(), created(), data(), exported(), fillRealm(), historyCount(), LOOSE, NOW (+5 more)

### Community 89 - "project_views.ts"
Cohesion: 0.07
Nodes (56): chronicleOf(), dayBefore(), dayTimeOf(), hasTimeIn(), hasTimeThisWeek(), lineOf(), minutesIn(), minutesOf() (+48 more)

### Community 90 - "calendar_days.ts"
Cohesion: 0.31
Nodes (16): addDays(), addMonths(), CALENDAR_MODES, CalendarMode, dayOfNumber(), daysFrom(), monthStartOf(), monthWeeksOf() (+8 more)

### Community 91 - "t"
Cohesion: 0.05
Nodes (62): AttachmentInput(), bytesOf(), NoteAttachment(), Spinner(), running, StepLine(), todayIn(), fileNamed() (+54 more)

### Community 92 - "vitest"
Cohesion: 0.02
Nodes (180): App(), open(), BOARD, FIRST, open(), SAGA, SECOND, click() (+172 more)

### Community 93 - "space_api.spec.ts"
Cohesion: 0.16
Nodes (13): addThree(), fill(), folderOf(), git(), Id, mergeIntoMain(), NOW, quest() (+5 more)

### Community 94 - "folder"
Cohesion: 0.06
Nodes (38): How you judge, How you label a finding, On a quest, What you answer without a quest, What you look at, Observation, outcome(), add() (+30 more)

### Community 95 - "tasks_controller.ts"
Cohesion: 0.03
Nodes (172): codexOperations(), CodexRefusal, readable(), tasteSummary, Features, The review points, Task 4: The turn's instruction and the first message, Task 5: Noting helper runs and the reminder at done (+164 more)

### Community 96 - "Time and mana tracking: proposed design (Q01)"
Cohesion: 0.10
Nodes (18): Daily work time in a Realm, Earlier recorded time, Recording and recovery, Scope, Verification, Where the total appears, Acceptance checks, Capability map (+10 more)

### Community 97 - "Branch workflow completion — 5 November 2026"
Cohesion: 0.40
Nodes (4): Branch workflow completion — 5 November 2026, Completed behavior, Handoff and supported boundaries, Verification commands and actual output

### Community 98 - "docslog.test.ts"
Cohesion: 0.12
Nodes (21): The docs log, addRow(), capital(), escapeCell(), HEAD, rowLine(), TABLE, writeDocsLog() (+13 more)

### Community 100 - "ics.spec.ts"
Cohesion: 0.10
Nodes (30): ownUidOf(), changeIn(), dateOf(), eventLines(), ICS_PRODID, IcsExportContext, icsOf(), localOf() (+22 more)

### Community 101 - "plan_board.ts"
Cohesion: 0.12
Nodes (32): BoardCard, BoardLane, boardOf(), countIn(), DONE_SHOWN, emptyColumns(), FOLD_ORDER, folded() (+24 more)

### Community 102 - "brew_note.ts"
Cohesion: 0.24
Nodes (13): input(), BREW_NOTE_FOLDER, brewNoteBody(), brewNoteTitle(), findingLineOf(), KIND_WORDS, line(), audit() (+5 more)

### Community 103 - "Task Log"
Cohesion: 0.40
Nodes (4): 2026-11-03, 2026-11-05, 2026-11-06, Task Log

### Community 104 - "plan_page.tsx"
Cohesion: 0.11
Nodes (29): quests(), Backlog, backlogOf(), dropBefore(), foldKey(), isSaga(), pointsOf(), rowsOf() (+21 more)

### Community 105 - "Gaps"
Cohesion: 0.11
Nodes (19): 2. Codex time, 3. Activity steps, 4. The time budget, Checking the record, G10. Smaller ones, G1. Work outside Claude Code counts nothing, G2. A gap over the limit counts zero, not the limit, G3. A long tool call counts zero (+11 more)

### Community 107 - "register.tsx"
Cohesion: 0.06
Nodes (110): live(), 5. Features, shared resources and the core, Shared resources, The core and the app, Task 12: `app/`, and the end of the flat files, Task 4: The core, Task 6: `commit_guard` and `errands`, renderBand() (+102 more)

### Community 108 - "helper_stream.ts"
Cohesion: 0.20
Nodes (15): Block, clip(), doingOf(), fileOf(), HELPER_LIMITS, lineReader(), orderOf(), parse() (+7 more)

### Community 109 - "Plan: the board, recoverable tasks and checkpoints"
Cohesion: 0.29
Nodes (4): 1. The board: Backlog, In progress, Blocked, Done, 2. Recoverable tasks, 3. Checkpoints in place of the handoff note, Plan: the board, recoverable tasks and checkpoints

### Community 110 - "helpers_api.ts"
Cohesion: 0.20
Nodes (11): HelpersDeps, clip(), CONCILE_HELPER, CONCILE_LIMITS, CONCILE_ONLY, CONCILE_TEXT, concileBrief(), ConcileSides (+3 more)

### Community 111 - "brewquest_api.spec.ts"
Cohesion: 0.09
Nodes (20): ProcessRequest, ProcessResult, running, answered(), DRAFT, GREP, INIT, line() (+12 more)

### Community 112 - "brew_draft.ts"
Cohesion: 0.06
Nodes (62): askOf(), BREW_REFUSED_TOOLS, BREW_RUN, BrewquestApi, BrewquestDeps, realmQuestsOf(), SAID, BRIEF_LIMITS (+54 more)

### Community 113 - "What Rohan sees"
Cohesion: 0.25
Nodes (8): Commands, Keys, The band above the prompt, The handoff card, The menu, The status line, The tea cup, What Rohan sees

### Community 114 - ".line-check-NZS8Gw/tsconfig.json"
Cohesion: 0.50
Nodes (3): extends, include, ../tsconfig.json

### Community 115 - "audit_shape.ts"
Cohesion: 0.23
Nodes (15): auditOf(), isEvidence(), isFinding(), isIn(), isRaw(), Raw, storeOf(), str() (+7 more)

### Community 116 - "detail_api.ts"
Cohesion: 0.10
Nodes (41): readCodexSession(), observeTask(), readMana(), activeOf(), allowanceOf(), NOW, sessionsIn(), activeOf() (+33 more)

### Community 117 - "teacide.ts"
Cohesion: 0.17
Nodes (12): filedQuestsOf(), plain(), tasks, AuditOutcome, Confidence, CONFIRMED_KINDS, Difficulty, FiledQuest (+4 more)

### Community 118 - "Bounded Tea-ch experiments"
Cohesion: 0.12
Nodes (15): Bounded Tea-ch experiments, Combined Windows verification on 2026-12-21, Diagnostic reproduction on 2026-12-21, First Windows paired attempt on 2026-12-21, Local text pilot contract, Paired adapter verification on 2026-12-21, Pairing and limits, Recovering a run (+7 more)

### Community 119 - "brew_lessons.ts"
Cohesion: 0.15
Nodes (22): keepOutcome(), OutcomeDeps, outcomesFolder(), pathOf(), readOutcomes(), FIELDS, isCount(), keptOf() (+14 more)

### Community 120 - "designs.e2e.ts"
Cohesion: 0.17
Nodes (12): APP, CHART, designFile(), errors, json(), layerOn(), onDisk(), PAIR (+4 more)

### Community 121 - "book_form.ts"
Cohesion: 0.31
Nodes (11): BookErrors, BookField, BookForm, bookOf(), EMPTY_BOOK, pageError(), FORM, startError() (+3 more)

### Community 122 - "Dialog"
Cohesion: 0.04
Nodes (112): SheetView(), DEFAULT_LOG_PATH, Dialog(), Deciding(), Going(), open(), opener(), Page() (+104 more)

### Community 123 - "Queue-tea, the workspace app"
Cohesion: 0.33
Nodes (6): Branch review and merge, Check it, Flavors, Install it, Queue-tea, the workspace app, Run it

### Community 124 - "library_api.ts"
Cohesion: 0.21
Nodes (19): bookOf(), isPageCount(), LibraryApi, LibraryDeps, pageIn(), addBook(), changed(), emptyLibrary() (+11 more)

### Community 125 - "codex_providers.ts"
Cohesion: 0.24
Nodes (8): codexRepositoryOf(), folderOf(), readCodexActivity(), codexRepositoryImpl(), CodexRepository, codexLog(), NOW, SINCE

### Community 126 - "Calendar"
Cohesion: 0.11
Nodes (17): Acceptance checks, Architecture, Calendar, Decisions, Fields and their checks, Acceptance checks, Architecture, Calendar import and export with ICS (+9 more)

### Community 127 - "plan_filters.tsx"
Cohesion: 0.20
Nodes (17): Tick(), filterCount(), isChanged(), removeView(), sameFilters(), sameName(), saveView(), state (+9 more)

### Community 128 - "note_bookmarks.ts"
Cohesion: 0.26
Nodes (9): bookmarkOf(), ENTITIES, textOf(), linkError(), tokenizer(), BOOKMARK_LIMITS, BOOKMARK_URL_LIMIT, bookmarkUrlOf() (+1 more)

### Community 129 - "Tea-cide: the design and decision helper"
Cohesion: 0.18
Nodes (11): Audits without a quest, Decisions, Filing these quests in Queue-tea, How it works, Limits, On a quest, Tea-cide: the design and decision helper, The finding (+3 more)

### Community 130 - "Design"
Cohesion: 0.11
Nodes (17): Acceptance criteria, Bulk edits, Design, For developers, Goal, How it works, Keys and focus, Limits (+9 more)

### Community 131 - "Scene"
Cohesion: 0.33
Nodes (6): commit(), History, historyOf(), redo(), undo(), Scene

### Community 132 - "Queue-tea: workspace app UI design"
Cohesion: 0.13
Nodes (16): options(), 1. Summary, 2.1 Chosen: "Jade Peaks", 2.2 The game layer, 2.3 Not chosen: "Tea House" (chosen 2026-10-27, replaced 2026-10-28), 2.4 Not chosen: "Neon Lab", 2.5 Not chosen: the other dragon directions (28 Oct), 2. Visual direction (+8 more)

### Community 133 - "designs.ts"
Cohesion: 0.06
Nodes (49): designsOf(), ok(), readEach(), ready(), scene(), versionOf(), AUTOSAVE_MS, colourError() (+41 more)

### Community 134 - "Queue-tea: workspace app"
Cohesion: 0.20
Nodes (10): Build order, for the plan, Checked, Decisions, Errors and edge cases, In this release, Not in this release, Queue-tea: workspace app, Testing (+2 more)

### Community 135 - "dependency_setup.ts"
Cohesion: 0.33
Nodes (8): dependencyKinds, DependencySetupRequired, inside(), inspectDependencies(), Lock, Package, quote(), sameDependencies()

### Community 136 - "ref_node_child_process"
Cohesion: 0.10
Nodes (33): UPDATE_TEXT, ACTIVE, Deps, Next, sameRepository(), logged, setup(), updateService() (+25 more)

### Community 137 - "Queue-tea"
Cohesion: 0.25
Nodes (8): Commands, Develop, Helpers, Install, License, Queue-tea, Settings, What it does

### Community 138 - "The recipe panel"
Cohesion: 0.13
Nodes (15): Depths (Q07.4), Done and left, Keys and screen readers, Open questions, Options, Tea-DD profile, The depth Rohan picks (Q07.7), The recipe panel (+7 more)

### Community 139 - "concile_report.ts"
Cohesion: 0.18
Nodes (13): CHOICES, clip(), ConcileChoice, ConcileDecision, concileReport, DECISION_LIMITS, decisionOf(), isPath() (+5 more)

### Community 140 - "The Academy: entry, states and action rules"
Cohesion: 0.13
Nodes (15): 1. Where it lives, 2. The screen, 3. States, 4. Action rules, 5. Keys and focus, 6. Out of scope here, Comparisons, Evidence (+7 more)

### Community 141 - "week_panel.tsx"
Cohesion: 0.27
Nodes (12): Column(), dayTotal(), Legend(), mostOf(), totalText(), WeekChart(), WeekProps, ByQuest() (+4 more)

### Community 142 - "plan_pane.tsx"
Cohesion: 0.13
Nodes (21): ActSelect(), BulkBar(), Props, targetsOf(), Links(), PlanPane(), Points(), Props (+13 more)

### Community 143 - "list_detail.tsx"
Cohesion: 0.14
Nodes (21): DETAIL_IS_PAGE_BELOW, DetailEscape, escapeInDetails(), focusTitle(), isHeld(), isTextField(), ListDetail(), ListDetailLayout (+13 more)

### Community 144 - "Tea-cide — Human-Centric Design & Decision Intelligence Helper"
Cohesion: 0.06
Nodes (30): 10. Structured Audit Findings, 11. Queue-Tea UI Integration, 12. BrewQuest Integration, 13. Tea-DD Integration, 14. Independent Reviewer Context, 15. Realm-Specific Memory and Audit History, 17. Performance and Resource Management, 18. Safety and Execution Boundaries (+22 more)

### Community 145 - "Helper policies"
Cohesion: 0.22
Nodes (9): timed(), Helper policies, Routing by profile, What each helper is told, What each helper reports, What is measured, When each helper runs, When Queue-tea turns a start away (+1 more)

### Community 146 - "Queue-tea architecture"
Cohesion: 0.11
Nodes (19): chronicle(), game(), AppError, 1. The shape of the mod, 2. Rules, 3. The layers, in a picture, 4. Pressing Start, step by step, 6. The app: frontend, backend and storage (+11 more)

### Community 147 - "claude"
Cohesion: 0.09
Nodes (24): claude(), BrewQuest: from a note to quests, Filing, Learning from your reviews, Limits, Q09's child quests, The review, What it reads (+16 more)

### Community 148 - "A task's life"
Cohesion: 0.22
Nodes (9): A task's life, Codex in place of Claude Code, Coming back later, Features, Filing a task, Finishing a task, Parallel quests and branches, Putting a task back (+1 more)

### Community 149 - "Branch workflow in Queue-tea"
Cohesion: 0.18
Nodes (11): Acceptance checks, Branch workflow in Queue-tea, Conflicts and recovery, Data and implementation boundaries, Implemented flow and validation, Keep the app update tied to integrated source, Screen layout, Status and motion (+3 more)

### Community 150 - "assistant_providers.ts"
Cohesion: 0.46
Nodes (4): assistantRepositoryOf(), assistantRepositoryImpl(), Reply, AssistantRepository

### Community 151 - "emptyRecord"
Cohesion: 0.04
Nodes (54): git(), record(), run, start(), APP, Box, git(), run (+46 more)

### Community 152 - "The quests"
Cohesion: 0.11
Nodes (18): Q13.10 Regression audits with before and after, Q13.11 Competitive review against products Rohan picks, Q13.12 Accessibility checks with a person's review, Q13.13 Targeted tests for Tea-DD, and the finding's quest, Q13.14 Tea-cide joins a quest's helpers, between Mocha Mockup and Tea-DD, Q13.15 The recipe shows both taste-tests, Q13.16 Tea-cide's panel and review sheet on the quest, Q13.17 Tea-cide's agent on a quest, its Guild Hall card, and the audits without a quest (+10 more)

### Community 153 - "menu_button.tsx"
Cohesion: 0.06
Nodes (38): appMenu(), command(), letter(), Send, items(), menu(), named(), offMac() (+30 more)

### Community 154 - "Guild helpers on tasks"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Decisions, Errors, Guild helpers on tasks, How Claude uses them (the mod), Out of scope, Tests, The reminder at "done" (+3 more)

### Community 155 - "@playwright/test"
Cohesion: 0.05
Nodes (28): brewQuestDrafts(), brewQuestIsMissing(), line(), plantBrewQuest(), APP, errors, Filed, noteFiles() (+20 more)

### Community 156 - "scope.ts"
Cohesion: 0.09
Nodes (35): ProjectsDeps, sessionFor(), openSessionIn(), checkStart(), continueIn(), copyText(), goneSentence(), handOver() (+27 more)

### Community 157 - "Architecture"
Cohesion: 0.14
Nodes (14): Architecture, Files in a quest's description, One engine, two hosts, Opening on a project, Parallel quests and the Branches tab, Review, Sessions: the mod tells the app where Claude Code is, Several sagas (+6 more)

### Community 158 - "ollama.ts"
Cohesion: 0.10
Nodes (24): Drafting a version for the Designs tab, How you work, The findings block, What you don't do, What you report, adapter(), generate(), request() (+16 more)

### Community 159 - "inspector.tsx"
Cohesion: 0.24
Nodes (10): numberError(), Inspector(), InspectorProps, number(), Small(), WEIGHTS, LayerView(), SceneThumb() (+2 more)

### Community 160 - "agents/brewquest.md"
Cohesion: 0.50
Nodes (3): Before you draft, How you draft, What you answer

### Community 161 - "agents/tea-concile.md"
Cohesion: 0.29
Nodes (6): How you work, If it goes wrong, The decisions block, The rules you never bend, What you report, Where the work comes from

### Community 162 - "windows.spec.ts"
Cohesion: 0.48
Nodes (6): FORWARD_FOUND, decoded(), exec, innerOf(), nodeScriptOf(), scriptOf()

### Community 163 - "Designs tab"
Cohesion: 0.15
Nodes (13): version(), Acceptance checks, Architecture, Behaviour, Decisions, Designs tab, Files on disk, Implemented (+5 more)

### Community 164 - "Tea-cide workspace: design record"
Cohesion: 0.29
Nodes (7): pen.dev and the other local tools, Screens to compare, Tea-cide workspace: design record, The rebuild: Tea-cide's panel and sheet on a quest (Q13.14 to Q13.18), What the page takes from them, Where the designs came from, Where the page differs, and why

### Community 165 - "Tea-concile"
Cohesion: 0.22
Nodes (8): 1. Find the merge, 2. Read both intents before editing, 3. Resolve by kind, 4. Find what git didn't flag, 5. Hand it back, Common mistakes, Report, Tea-concile

### Community 166 - "ref_node_path"
Cohesion: 0.03
Nodes (53): width(), APP, at, errors, fileTitled(), notesDir(), APP, event() (+45 more)

### Community 167 - "claude_host.ts"
Cohesion: 0.38
Nodes (4): bytesOf(), readInRanges(), FileTooLarge, ENGINE_FILE_LIMIT

### Community 168 - "The record"
Cohesion: 0.33
Nodes (6): Effort, The record, Time, What a task holds, Where, Writing it

### Community 169 - "first_window.e2e.ts"
Cohesion: 0.32
Nodes (5): APP, FIRST, record(), recordFile(), replaceRecord()

### Community 170 - "NoteMode"
Cohesion: 0.67
Nodes (3): NoteMode, Global Constraints, Notes knowledge graph view Implementation Plan

### Community 171 - "Home dashboard and quest navigation (Q06)"
Cohesion: 0.17
Nodes (12): Acceptance criteria, Design, Goal, Home dashboard and quest navigation (Q06), Keys, Limits, Narrow window, Open questions (+4 more)

### Community 172 - "Git modes"
Cohesion: 0.50
Nodes (4): Git modes, How it works, What blocked Git before (Q02.1), What Branches already covers, and what's left

### Community 173 - "AT"
Cohesion: 0.25
Nodes (10): AT, step(), checkpoint(), now(), run(), stageMarks(), started(), step() (+2 more)

### Community 180 - "design_files.ts"
Cohesion: 0.18
Nodes (18): approvalOf(), checkScene(), isComment(), isNumberIn(), isObject(), isText(), Json, layerFault() (+10 more)

### Community 181 - "16. Example Evaluation Scenarios"
Cohesion: 0.25
Nodes (8): 16. Example Evaluation Scenarios, Scenario 1: Dragon Placement, Scenario 2: Chronicle and Mana, Scenario 3: Active Quest Selection, Scenario 4: Planning Workspace, Scenario 5: Excessive Recipe Detail, Scenario 6: Helper Discoverability, Scenario 7: Scrolling and Expansion

### Community 187 - "8. Audit Modes"
Cohesion: 0.22
Nodes (9): 8. Audit Modes, Competitive Review, Decision Review, Deep Audit, Design Critique, Fresh Eyes, Quick Audit, Regression Audit (+1 more)

### Community 189 - "7. Human Perspective Simulation"
Cohesion: 0.25
Nodes (8): 7. Human Perspective Simulation, Accessibility Reviewer, Everyday User, Exploratory Tester, First-Time User, Power User, Product Manager, UI/UX Designer

### Community 190 - "Merge-check dependency setup"
Cohesion: 0.29
Nodes (6): Decision and limits, Merge-check dependency setup, Preparing dependencies, Progress, retries and closing the review, Regression coverage and activation, Verification on 12 November 2026

### Community 195 - "Repository Rules"
Cohesion: 0.40
Nodes (4): Forms, Repository Rules, Visual artifacts, Writing code

## Knowledge Gaps
- **12 isolated node(s):** `../tsconfig.json`, `RFC-5545`, `RFC-5545`, `@types/d3-force`, `@types/node` (+7 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 2029 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `vitest` to `note_bookmarks.ts`, `meeting_notes.ts`, `scope.ts`, `Scene`, `designs_api.spec.ts`, `designs.ts`, `event_form.ts`, `brew_quest.tsx`, `teach_store.spec.ts`, `ref_node_child_process`, `taste_sheet.tsx`, `realms_api.spec.ts`, `concile_report.ts`, `recipe_panel.tsx`, `list_detail.tsx`, `designs_api.ts`, `ranking.ts`, `workspace_store.ts`, `emptyRecord`, `menu_button.tsx`, `notes_api.ts`, `scope.ts`, `calendar_items.ts`, `ollama.ts`, `engine_api.ts`, `branch_api.ts`, `windows.spec.ts`, `app.tsx`, `file`, `ref_node_path`, `hud.tsx`, `constants/constants.ts`, `constants/constants.ts`, `helpers_api.spec.ts`, `AT`, `plan.ts`, `audit_reply.ts`, `design_files.ts`, `space_api.spec.ts`, `brew_robot.tsx`, `plan_changes.ts`, `bookmark_page.ts`, `server.spec.ts`, `renderer/features/notes/domain/note_canvas.ts`, `package.json`, `scene_edits.ts`, `en.ts`, `notes_backup.spec.ts`, `project_views.ts`, `calendar_days.ts`, `t`, `vitest`, `space_api.spec.ts`, `ics.spec.ts`, `plan_board.ts`, `brew_note.ts`, `plan_page.tsx`, `helper_stream.ts`, `helpers_api.ts`, `brewquest_api.spec.ts`, `brew_draft.ts`, `detail_api.ts`, `teacide.ts`, `brew_lessons.ts`, `book_form.ts`, `Dialog`, `library_api.ts`, `plan_filters.tsx`?**
  _High betweenness centrality (0.116) - this node is a cross-community bridge._
- **What connects `../tsconfig.json`, `RFC-5545`, `RFC-5545` to the rest of the system?**
  _12 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `meeting_notes.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.07688492063492064 - nodes in this community are weakly interconnected._
- **Why does `main()` connect `main` to `server.spec.ts`, `Repository Rules`, `Tea-concile`, `Gaps`, `A task's life`, `vitest`, `Queue-tea, the workspace app`?**
  _High betweenness centrality (0.030) - this node is a cross-community bridge._
- **Should `deps.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08163265306122448 - nodes in this community are weakly interconnected._
- **Why does `emptyRecord()` connect `emptyRecord` to `deps.ts`, `scope.ts`, `designs_api.spec.ts`, `teach_store.spec.ts`, `families.ts`, `realms_api.spec.ts`, `record_source.ts`, `vitest`, `ui.test.tsx`, `ref_types`, `scope.ts`, `branch_api.ts`, `file`, `helpers_api.spec.ts`, `Shared Types (Task 1 writes them; every task uses them)`, `plan_changes.ts`, `server.spec.ts`, `filing_controller.ts`, `ref_claude_code`, `4. Screens`, `notes_backup.spec.ts`, `project_views.ts`, `space_api.spec.ts`, `tasks_controller.ts`, `brewquest_api.spec.ts`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **Should `scope.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.06617826617826618 - nodes in this community are weakly interconnected._