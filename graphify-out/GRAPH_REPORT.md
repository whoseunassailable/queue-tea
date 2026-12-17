# Graph Report - tch-08-diagnose-rank  (2026-12-17)

## Corpus Check
- 917 files · ~1,090,743 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 20 file(s) not represented in the graph (top: .css 12, (none) 4, .pen 4)

## Summary
- 6586 nodes · 22515 edges · 182 communities (175 shown, 7 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 1047 edges (avg confidence: 0.92)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `fd2646c5`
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
- queue_controller.ts
- project_views.ts
- teacide_page.tsx
- teach_store.spec.ts
- Spinner
- Using Notes
- Queue-tea: design
- tasks_api.ts
- designs_api.ts
- record_source.ts
- main.ts
- version.test.mjs
- checkpoints.ts
- workspace_store.ts
- recipe.ts
- main
- core/logger.ts
- realms_api.spec.ts
- Part 3: setting out and coming back
- notes_api.ts
- ref_claude_code
- calendar_items.ts
- hud.tsx
- codex_source.ts
- branch_api.ts
- Part A: the mod
- palette.ts
- EngineApi
- file
- Task 3: Entities and pure rules
- calendar_api.ts
- designs.ts
- audit_shape.ts
- constants/constants.ts
- constants/constants.ts
- devDependencies
- claude_code.ts
- commit_guard.ts
- notes.ts
- compilerOptions
- Notes: the knowledge graph view
- plan_pane.tsx
- Notes
- en.ts
- branch_workflow.e2e.ts
- space_source.ts
- services/diagnosis.ts
- settings_api.ts
- Shared Types (Task 1 writes them; every task uses them)
- brew_robot.tsx
- designs.e2e.ts
- Task 3: Entities and pure rules
- parse.ts
- plan_changes.ts
- Queue-tea: panel redesign
- services/time.ts
- bookmark_page.ts
- audit_reply.ts
- filing_controller.ts
- services/brewmark.ts
- commit-chai-n.md
- plan_rules.spec.ts
- ref_claude_code
- finding_detail.tsx
- renderer/features/notes/domain/note_canvas.ts
- concile_report.ts
- package.json
- chai-pter.md
- ics_import.ts
- UI refinement
- plan_rules.spec.ts
- design_editor.tsx
- tea-dd.md
- 4. Screens
- scripts
- edits.e2e.ts
- tsconfig.json
- install_app.sh
- notes_backup.spec.ts
- BrewQuest: from a note to quests
- calendar_days.ts
- quest_detail.tsx
- vitest
- github_api.ts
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
- plan.ts
- Gaps
- workspace-app.md
- register.tsx
- opening_api.ts
- Roadmap: the outside review, checked against the code
- recipe_panel.spec.tsx
- brewquest_api.ts
- brew_draft.ts
- What Rohan sees
- .line-check-NZS8Gw/tsconfig.json
- Helper policies
- mana_api.ts
- view_store.ts
- main.tsx
- brew_lessons.ts
- claude_host.ts
- The record
- Dialog
- Queue-tea, the workspace app
- library_api.ts
- Host
- Calendar
- plan_filters.tsx
- Notes performance and guide
- helper_card.tsx
- Design
- A task's life
- taste_shots.ts
- design_forms.ts
- records.ts
- audit_brief.ts
- ref_node_child_process
- Queue-tea
- sky_dial.tsx
- inspector.tsx
- The Academy: entry, states and action rules
- NoteMode
- The recipe panel
- list_detail.tsx
- Tea-cide — Human-Centric Design & Decision Intelligence Helper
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
- Calendar import and export with ICS
- Designs tab
- mocha-mockup.md
- agents/brewquest.md
- Tea-Concile
- teach_store.ts
- loop.test.ts
- quest_edits.ts
- emptyRecord
- Guild helpers on tasks
- list_detail.e2e.ts
- Meetings
- Home dashboard and quest navigation (Q06)
- agents/tea-concile.md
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
- `Parallel quests and branches` --references--> `main()`  [INFERRED]
  docs/spec.md → app/main/codex.ts
- `G5. Parallel sessions add up` --references--> `main()`  [INFERRED]
  docs/time-tracking-audit.md → app/main/codex.ts
- `What blocked Git before (Q02.1)` --references--> `isForbiddenGit()`  [INFERRED]
  docs/git-modes.md → app/main/core/node_host.ts
- `Shortcuts and palette` --references--> `d()`  [INFERRED]
  docs/panel-redesign.md → app/main/features/branches/api/branch_reads.spec.ts
- `Keys` --references--> `d()`  [INFERRED]
  docs/spec.md → app/main/features/branches/api/branch_reads.spec.ts

## Import Cycles
- None detected.

## Communities (182 total, 7 thin omitted)

### Community 0 - "meeting_notes.ts"
Cohesion: 0.08
Nodes (49): meetingOf(), MEETING, jsonOr(), meetingLines(), NoteFile, noteText(), OWNED, parseNote() (+41 more)

### Community 1 - "hoard_page.tsx"
Cohesion: 0.11
Nodes (21): STAGE_SCALE, Totals, Coins(), EggArt(), MEDALS, Sky(), StageArt(), FIRST_LEVEL (+13 more)

### Community 2 - "reply"
Cohesion: 0.11
Nodes (42): projectsFolder(), GAME_WORDS, MESSAGES, readChronicle(), GameDeps, readGame(), readHoard(), changePlan() (+34 more)

### Community 3 - "brew_quest.tsx"
Cohesion: 0.09
Nodes (51): countOf(), criteriaError(), criteriaOf(), errorsOf(), Filed, filedIn(), filedKeysOf(), hasErrors() (+43 more)

### Community 4 - "designs_api.spec.ts"
Cohesion: 0.11
Nodes (16): COMMENTS, data(), git(), gitEnv, json(), NOW, onDisk(), PAIR (+8 more)

### Community 5 - "evidence_import.ts"
Cohesion: 0.08
Nodes (37): Transitions, CURATED_PROVENANCES, EVIDENCE_ID_DIGITS, EVIDENCE_ID_PREFIX, LINE_BREAK, OBSERVATION_LABEL, QUEST_PARTS, QUEST_SOURCE_PREFIX (+29 more)

### Community 6 - "event_form.ts"
Cohesion: 0.13
Nodes (33): daysBetween(), whenOf(), stampOf(), dayError(), EVENT_FIELDS, EventErrors, EventField, EventForm (+25 more)

### Community 7 - "taste_sheet.tsx"
Cohesion: 0.09
Nodes (31): Portal(), askNotes(), listeners, NotesAsk, childNote(), CHOICE_KEYS, CHOICES, RANK (+23 more)

### Community 8 - "queue_controller.ts"
Cohesion: 0.09
Nodes (57): Features, The eight items, Task 10: `tasks`: the queue side, Task 11: `tasks`: the task's own cycle, once(), running, removeTaskUseCase(), setFeatureUseCase() (+49 more)

### Community 9 - "project_views.ts"
Cohesion: 0.05
Nodes (87): xpOf(), isSagaWon(), kindOf(), newBadges(), victoryOf(), activeOf(), BRANCH_ORDER, criteriaByParentOf() (+79 more)

### Community 10 - "teacide_page.tsx"
Cohesion: 0.11
Nodes (36): bytesOf(), pastedName(), SHOT_ACCEPT, shotError(), approvedCount(), areaError(), decisionOfKey(), evidenceError() (+28 more)

### Community 11 - "teach_store.spec.ts"
Cohesion: 0.05
Nodes (52): APP, audit(), auditNames(), Call, CHILD, Damage, deps(), EV0 (+44 more)

### Community 12 - "Spinner"
Cohesion: 0.10
Nodes (37): accountsIn(), hasAccounts(), isGone(), isKnown(), needsAnswer(), NO_ACCOUNT, pickedOf(), account() (+29 more)

### Community 13 - "Using Notes"
Cohesion: 0.33
Nodes (6): Files and shortcuts, Find a note in a large realm, From a rough idea to a saga, Organize and connect, Save and recover, Using Notes

### Community 14 - "Queue-tea: design"
Cohesion: 0.11
Nodes (18): Errands, Helpers, Not included, Priority and difficulty, Queue-tea: design, Settings, Test profiles, Testing (+10 more)

### Community 15 - "tasks_api.ts"
Cohesion: 0.09
Nodes (67): inGameWords(), Refusal, activeTask(), goBack(), lastNoteAt(), putBackNow(), putBackQuest(), notYet() (+59 more)

### Community 16 - "designs_api.ts"
Cohesion: 0.10
Nodes (38): counted(), DesignsApi, DesignsDeps, fileOf(), folderArg(), idArg(), idsIn(), jsonOf() (+30 more)

### Community 17 - "record_source.ts"
Cohesion: 0.08
Nodes (45): p, readProjectPlace(), areMinutes(), arePeriods(), backupPath(), carryOverRecords(), criteriaSetsRead(), fnv1a() (+37 more)

### Community 18 - "main.ts"
Cohesion: 0.04
Nodes (67): BUSY_PROBE, COPY_LIMIT, FORBIDDEN_GIT, GH_CODE_WAIT_MS, GH_LOGIN_WAIT_MS, GH_PATHS, LOG_FILE, RESTART_FILE (+59 more)

### Community 19 - "version.test.mjs"
Cohesion: 0.07
Nodes (36): env, run, server, Task 2: The layer check, @modelcontextprotocol/sdk, checkLayers(), CLAUDE_MAY(), cyclesIn() (+28 more)

### Community 20 - "checkpoints.ts"
Cohesion: 0.08
Nodes (39): Task 3: Reading git and making branches, 4.1 Home, assistantRepositoryOf(), assistantRepositoryImpl(), Reply, AssistantRepository, factsNow(), HandoffDeps (+31 more)

### Community 21 - "workspace_store.ts"
Cohesion: 0.03
Nodes (143): HOME_GROUP_PAGE, dayAndTime(), dayOf(), isClaudeOut(), NOW, GAME, totalsOf(), Dragon() (+135 more)

### Community 22 - "recipe.ts"
Cohesion: 0.13
Nodes (24): cleanLine(), currentStage(), fromCheckpoint(), fromHandoff(), FromNote, hasNote(), helpersOf(), isInRoute() (+16 more)

### Community 23 - "main"
Cohesion: 0.07
Nodes (33): main(), Forms, Repository Rules, Visual artifacts, Writing code, Duet execution audit, Root cause, What changed (+25 more)

### Community 24 - "core/logger.ts"
Cohesion: 0.03
Nodes (83): createLogger(), Logger, stackOf(), attempt(), isForbiddenGit(), nodeHost(), host, log (+75 more)

### Community 25 - "realms_api.spec.ts"
Cohesion: 0.05
Nodes (33): Account, plantGh(), statusOf(), APP, dayBefore(), fileOf(), records(), won() (+25 more)

### Community 26 - "Part 3: setting out and coming back"
Cohesion: 0.10
Nodes (20): After the first install, Part 3: setting out and coming back, Part 5: an app you can install, Review focus, Review focus, Review focus, Stage A: the quest in hand, in full, Stage B: the ways in (+12 more)

### Community 27 - "notes_api.ts"
Cohesion: 0.06
Nodes (66): Asked, askedOf(), Change, changeOf(), folderNameOf(), linesOf(), LINK_KINDS, linkOf() (+58 more)

### Community 28 - "ref_claude_code"
Cohesion: 0.03
Nodes (81): One engine, two hosts, unixFiles(), checkProposal(), CREDITS, creditsClaude(), isPath(), PROPOSAL_LIMITS, ProposalInput (+73 more)

### Community 29 - "calendar_items.ts"
Cohesion: 0.06
Nodes (54): APP, TASKS, CALENDAR_HOUR_PX, CALENDAR_MONTH_DOTS, CALENDAR_MONTH_ITEMS, CALENDAR_OPEN_HOUR, CALENDAR_OPEN_LEAD_PX, CALENDAR_WEEK_MIN_HOURS (+46 more)

### Community 30 - "hud.tsx"
Cohesion: 0.05
Nodes (70): hrefOf(), GROWS_AT, clockTime(), two(), dayName(), manaLeft(), refillTime(), weekdayIndex() (+62 more)

### Community 31 - "codex_source.ts"
Cohesion: 0.14
Nodes (14): codexEvents, CodexObservation, commandOf(), parse(), Row, now, textOf(), cache (+6 more)

### Community 32 - "branch_api.ts"
Cohesion: 0.07
Nodes (96): reply(), abandonMerge(), BranchDeps, completeMerge(), freshReview(), messageOf(), openMergeFolder(), prepareMerge() (+88 more)

### Community 33 - "Part A: the mod"
Cohesion: 0.13
Nodes (15): Global constraints, Part A: the mod, Part B: the app, Review focus, Task 10: the window's frame, Task 11: Home and Quests, read-only, Task 12: seen working, Task 1: the file seam (+7 more)

### Community 34 - "palette.ts"
Cohesion: 0.17
Nodes (22): PALETTE_NOTE_ROWS, PALETTE_SNIPPET, actions(), allQuests(), creates(), entry(), filterPalette(), GO_TO (+14 more)

### Community 35 - "EngineApi"
Cohesion: 0.04
Nodes (125): ask(), EngineRead, useEngineRead(), Props, State, NoteAttachment(), Props, State (+117 more)

### Community 36 - "file"
Cohesion: 0.03
Nodes (50): APP, change(), git(), onDisk(), run, stored(), APP, change() (+42 more)

### Community 37 - "Task 3: Entities and pure rules"
Cohesion: 0.08
Nodes (24): claude-code, CommitProposal, Difficulty, GitMode, HelperId, HelperNote, HelperReport, HelperReportsById (+16 more)

### Community 38 - "calendar_api.ts"
Cohesion: 0.13
Nodes (35): baseName(), CalendarApi, CalendarDeps, icsNameOf(), importItemsOf(), viewOf(), CalendarFile, calendarText() (+27 more)

### Community 39 - "designs.ts"
Cohesion: 0.15
Nodes (14): commentError(), CommentRow(), CommentsPanel(), Props, Approval, Author, CommentInput, DESIGN_FORMAT (+6 more)

### Community 40 - "audit_shape.ts"
Cohesion: 0.24
Nodes (17): pathOf(), readStore(), StoreDeps, teacideFolder(), writeStore(), auditOf(), emptyStore(), isEvidence() (+9 more)

### Community 41 - "constants/constants.ts"
Cohesion: 0.05
Nodes (94): BREW_REACTION_MS, NOTE_BREW_DRAG_TYPE, AttachmentInput(), bytesOf(), followUpOf(), BREW_MOODS, BrewActivity, brewLineOf() (+86 more)

### Community 42 - "constants/constants.ts"
Cohesion: 0.04
Nodes (88): failed(), GRAPH_CHARGE, GRAPH_DRAG_PX, GRAPH_FIT_PX, GRAPH_GRAVITY, GRAPH_HIT_PX, GRAPH_LABEL_CHARS, GRAPH_LABEL_ZOOM (+80 more)

### Community 43 - "devDependencies"
Cohesion: 0.10
Nodes (20): devDependencies, d3-force, electron, electron-builder, electron-vite, @fontsource/marcellus, @fontsource/nunito-sans, jsdom (+12 more)

### Community 44 - "claude_code.ts"
Cohesion: 0.13
Nodes (33): appleScriptText(), bringForwardArgv(), claudeLine(), codexLine(), codexOptions(), codexPasteLine(), FORWARD_FOUND, FORWARD_MISSING (+25 more)

### Community 45 - "commit_guard.ts"
Cohesion: 0.15
Nodes (15): GIT_OPTIONS_WITH_VALUE, isCommitOrPush(), isRefused(), lex(), Lexed, readParens(), REFUSED_GIT, RESERVED (+7 more)

### Community 46 - "notes.ts"
Cohesion: 0.06
Nodes (46): NOW, versionsToKeep(), field(), HERE, leave(), memoryNotes(), ok(), sheet() (+38 more)

### Community 47 - "compilerOptions"
Cohesion: 0.12
Nodes (15): compilerOptions, isolatedModules, jsx, jsxImportSource, lib, module, moduleResolution, noEmit (+7 more)

### Community 48 - "Notes: the knowledge graph view"
Cohesion: 0.10
Nodes (19): Anti-goals, Approaches, Architecture, Clicking, Controls, Docs, Goals, Keys and screen readers (+11 more)

### Community 49 - "plan_pane.tsx"
Cohesion: 0.13
Nodes (21): ActSelect(), BulkBar(), Props, targetsOf(), Links(), PlanPane(), Points(), Props (+13 more)

### Community 50 - "Notes"
Cohesion: 0.08
Nodes (25): Acceptance checks, Answered, Architecture, Attachment boundaries and design choice, Attachments, Behaviour, Bookmarks, Decisions (+17 more)

### Community 51 - "en.ts"
Cohesion: 0.08
Nodes (34): Answer, todayIn(), BookErrors, BookField, BookForm, bookOf(), EMPTY_BOOK, pageError() (+26 more)

### Community 52 - "branch_workflow.e2e.ts"
Cohesion: 0.32
Nodes (11): check(), commitSelected(), dialog(), git(), merge(), mergeButton(), openReview(), prepare() (+3 more)

### Community 53 - "space_source.ts"
Cohesion: 0.11
Nodes (43): clearAfterMerge(), freeFolderSpace(), removeTaskFolder(), ancestor(), gitIn(), graphOf(), headsOf(), pendingGit() (+35 more)

### Community 54 - "services/diagnosis.ts"
Cohesion: 0.05
Nodes (58): held(), hold(), What the panel can draw (this build's mod API), Task 1: Scaffold, contract and queue order, Causes and routes, Diagnosis and ranking (TCH-08), Not composed yet, Ranking recurring gaps (+50 more)

### Community 55 - "settings_api.ts"
Cohesion: 0.14
Nodes (24): cleanHomeNav(), cleanSettings(), DEFAULT_SETTINGS, HOME_GROUPS, homeNavOf(), isFolds(), isHomeNav(), isLastProject() (+16 more)

### Community 56 - "Shared Types (Task 1 writes them; every task uses them)"
Cohesion: 0.27
Nodes (10): Read, Shared Types (Task 1 writes them; every task uses them), Task 11: Live try, move and install, Task 2: The record, Task 5: Time and effort, Task 6: The docs log, Task 7: The message check, Task 1: The helper list and the record field (+2 more)

### Community 57 - "brew_robot.tsx"
Cohesion: 0.15
Nodes (11): BrewMood, ARM_UP, ARMS_DOWN, EYES, Paint, pixels(), Pose, Px (+3 more)

### Community 58 - "designs.e2e.ts"
Cohesion: 0.17
Nodes (12): APP, CHART, designFile(), errors, json(), layerOn(), onDisk(), PAIR (+4 more)

### Community 59 - "Task 3: Entities and pure rules"
Cohesion: 0.14
Nodes (14): Task 3: Entities and pure rules, Allowance, Band, Checkpoint, CommandRun, Effort, GitFacts, Intent (+6 more)

### Community 60 - "parse.ts"
Cohesion: 0.09
Nodes (23): BUDGET_CAPS, BYTES, CREATED_PATTERN, HASH_PATTERN, ID_PATTERN, MAX_LIST, MAX_PAIRS, PROTECTED_EVALUATORS (+15 more)

### Community 61 - "plan_changes.ts"
Cohesion: 0.13
Nodes (34): applyPlanChange(), bulk(), childQuest(), found(), linked(), mapIds(), moved(), openOnly() (+26 more)

### Community 62 - "Queue-tea: panel redesign"
Cohesion: 0.25
Nodes (7): Handoff card, Queue-tea: panel redesign, Shortcuts and palette, The images, described, The panel, top to bottom, What Rohan chose, Where to change it

### Community 63 - "services/time.ts"
Cohesion: 0.07
Nodes (58): chronicleOf(), dayBefore(), dayTimeOf(), hasTimeIn(), hasTimeThisWeek(), lineOf(), minutesIn(), minutesOf() (+50 more)

### Community 64 - "bookmark_page.ts"
Cohesion: 0.15
Nodes (10): BOOKMARK_AGENT, getOnce(), isPublicAddress(), lookupOf(), PRIVATE, PrivateHost, RANGES, readPage() (+2 more)

### Community 65 - "audit_reply.ts"
Cohesion: 0.08
Nodes (36): alternativesOf(), auditBlockOf(), auditOfReply(), AuditRead, Checked, Dropped, findingOf(), isRaw() (+28 more)

### Community 66 - "filing_controller.ts"
Cohesion: 0.04
Nodes (80): Audit: what the menu exposes of the engine, Order to fix them, Problems not on the list, Task 9: `conversation` and `message_check`, drawQuestion(), MOOD_COLOR, MOOD_WORD, closeBand() (+72 more)

### Community 67 - "services/brewmark.ts"
Cohesion: 0.08
Nodes (33): sameButState(), RFC-8785, BREWMARK_FIELDS, BREWMARK_RESULTS, BREWMARK_RUN_ID, BREWMARK_STATUS, LONE_SURROGATE, MAX_DEPTH (+25 more)

### Community 68 - "commit-chai-n.md"
Cohesion: 0.25
Nodes (7): Branch names, Commits, Merging and pulling, Pull requests, The findings block, The rule you never bend, What you report

### Community 69 - "plan_rules.spec.ts"
Cohesion: 0.35
Nodes (10): blocksOf(), byIdOf(), compareSiblings(), containerOf(), linkRefusal(), linksOf(), rankMove(), rankToEdge() (+2 more)

### Community 70 - "ref_claude_code"
Cohesion: 0.12
Nodes (47): Task 7: Split the menu and the band in place, Task 8: `tea_cup`, `history`, `settings` and the Brew view, drawHelp(), HELP_KEYS, drawHome(), ENTRIES, pressMenu(), pressOpenApp() (+39 more)

### Community 71 - "finding_detail.tsx"
Cohesion: 0.17
Nodes (17): honestOf(), choicesOf(), shotsOf(), DECISION_ORDER, FindingDetail(), List(), Part(), Props (+9 more)

### Community 72 - "renderer/features/notes/domain/note_canvas.ts"
Cohesion: 0.05
Nodes (71): ACTIVITY_REFRESH_MS, CALENDAR_CLOCK_MS, CALENDAR_IMPORT_ROWS, CANVAS_CARD_SIZE, CANVAS_CASCADE_PX, CANVAS_CURVE_PX, CANVAS_DRAG_PX, CANVAS_EXCERPT (+63 more)

### Community 73 - "concile_report.ts"
Cohesion: 0.21
Nodes (9): CHOICES, clip(), ConcileChoice, ConcileDecision, DECISION_LIMITS, decisionOf(), isPath(), parsed() (+1 more)

### Community 74 - "package.json"
Cohesion: 0.12
Nodes (15): author, description, license, main, name, private, productName, version (+7 more)

### Community 75 - "chai-pter.md"
Cohesion: 0.29
Nodes (6): Before you write, How you write, Keeping docs true, The findings block, What you don't do, What you report

### Community 76 - "ics_import.ts"
Cohesion: 0.11
Nodes (36): addDays(), appOf(), Clock, cut(), durationOf(), hashOf(), IcsRead, isRepeating() (+28 more)

### Community 77 - "UI refinement"
Cohesion: 0.15
Nodes (12): Audit, Buttons and card grids, Goal and limits, Scrolling, States, Task activity, Tokens, Toolbar order (+4 more)

### Community 78 - "plan_rules.spec.ts"
Cohesion: 0.10
Nodes (34): quests(), openCountOf(), Backlog, backlogOf(), dropBefore(), foldKey(), isSaga(), pointsOf() (+26 more)

### Community 79 - "design_editor.tsx"
Cohesion: 0.11
Nodes (42): AUTOSAVE_MS, commit(), History, historyOf(), redo(), undo(), Box, clamp() (+34 more)

### Community 80 - "tea-dd.md"
Cohesion: 0.33
Nodes (5): How you work, Pick a test profile first, The findings block, What you never do, What you report

### Community 81 - "4. Screens"
Cohesion: 0.06
Nodes (34): options(), 1. Summary, 2.1 Chosen: "Jade Peaks", 2.2 The game layer, 2.3 Not chosen: "Tea House" (chosen 2026-10-27, replaced 2026-10-28), 2.4 Not chosen: "Neon Lab", 2.5 Not chosen: the other dragon directions (28 Oct), 2. Visual direction (+26 more)

### Community 82 - "scripts"
Cohesion: 0.15
Nodes (13): scripts, build, dev, e2e, e2e:packaged, install-app, package, package:stage (+5 more)

### Community 83 - "edits.e2e.ts"
Cohesion: 0.24
Nodes (5): APP, onDisk(), SEED, stored(), titled()

### Community 86 - "notes_backup.spec.ts"
Cohesion: 0.10
Nodes (24): change(), created(), data(), exported(), fillRealm(), historyCount(), LOOSE, NOW (+16 more)

### Community 89 - "BrewQuest: from a note to quests"
Cohesion: 0.20
Nodes (10): BrewQuest: from a note to quests, Filing, Learning from your reviews, Limits, Q09's child quests, The review, What it reads, What main checks before you see it (+2 more)

### Community 90 - "calendar_days.ts"
Cohesion: 0.31
Nodes (16): addDays(), addMonths(), CALENDAR_MODES, CalendarMode, dayOfNumber(), daysFrom(), monthStartOf(), monthWeeksOf() (+8 more)

### Community 91 - "quest_detail.tsx"
Cohesion: 0.14
Nodes (26): checkTally(), DEFAULT_RECIPE_DETAIL, isRecipeDetail(), progressOf(), RECIPE_DETAILS, recipeStatus, showsSteps(), showsTechnical() (+18 more)

### Community 92 - "vitest"
Cohesion: 0.02
Nodes (192): App(), moodOf(), open(), tabOf(), useHour(), BOARD, FIRST, open() (+184 more)

### Community 93 - "github_api.ts"
Cohesion: 0.20
Nodes (12): GithubApi, GithubDeps, Login, login(), accountsOf(), codeOf(), GhAccount, gitProtocolOf() (+4 more)

### Community 94 - "Designs tab"
Cohesion: 0.11
Nodes (27): Observation, add(), pending(), Activation, recovery and native release, Bounds, Composition and trust boundaries, Damage and other Realms, Decisions and ownership (+19 more)

### Community 95 - "tasks_controller.ts"
Cohesion: 0.03
Nodes (163): codexSkills(), companionSkills(), files, helperBody(), helperDefinition(), helperInstructions(), skill(), skills (+155 more)

### Community 96 - "Time and mana tracking: proposed design (Q01)"
Cohesion: 0.10
Nodes (18): Daily work time in a Realm, Earlier recorded time, Recording and recovery, Scope, Verification, Where the total appears, Acceptance checks, Capability map (+10 more)

### Community 97 - "Branch workflow completion — 5 November 2026"
Cohesion: 0.40
Nodes (4): Branch workflow completion — 5 November 2026, Completed behavior, Handoff and supported boundaries, Verification commands and actual output

### Community 98 - "projects_api.spec.ts"
Cohesion: 0.25
Nodes (5): logged, NOW, put(), putRecord(), record()

### Community 100 - "ics.spec.ts"
Cohesion: 0.10
Nodes (30): ownUidOf(), changeIn(), dateOf(), eventLines(), ICS_PRODID, IcsExportContext, icsOf(), localOf() (+22 more)

### Community 101 - "plan_board.ts"
Cohesion: 0.12
Nodes (33): BoardCard, BoardLane, boardOf(), countIn(), DONE_SHOWN, emptyColumns(), FOLD_ORDER, folded() (+25 more)

### Community 102 - "teacide_api.ts"
Cohesion: 0.16
Nodes (22): BrewSent, EvidenceInput, evidenceInputOf(), idOf(), plain(), setupOf(), TEACIDE_REFUSED_TOOLS, TeacideApi (+14 more)

### Community 103 - "Task Log"
Cohesion: 0.40
Nodes (4): 2026-11-03, 2026-11-05, 2026-11-06, Task Log

### Community 104 - "plan.ts"
Cohesion: 0.19
Nodes (28): snapshotOf(), minutesOf(), parentQuestsOf(), planRealmOf(), statusOf(), bulkOpOf(), filtersOf(), idsOf() (+20 more)

### Community 105 - "Gaps"
Cohesion: 0.11
Nodes (19): 2. Codex time, 3. Activity steps, 4. The time budget, Checking the record, G10. Smaller ones, G1. Work outside Claude Code counts nothing, G2. A gap over the limit counts zero, not the limit, G3. A long tool call counts zero (+11 more)

### Community 107 - "register.tsx"
Cohesion: 0.06
Nodes (114): live(), 5. Features, shared resources and the core, Shared resources, The core and the app, After this plan, Feature-first restructure Implementation Plan, Global Constraints, Review Focus (+106 more)

### Community 108 - "opening_api.ts"
Cohesion: 0.13
Nodes (27): canWrite(), installCommand(), openedFromUrl(), OpeningDeps, commandFileIn(), findCommand(), isOurs(), needsPath() (+19 more)

### Community 109 - "Roadmap: the outside review, checked against the code"
Cohesion: 0.17
Nodes (9): 1. The board: Backlog, In progress, Blocked, Done, 2. Recoverable tasks, 3. Checkpoints in place of the handoff note, Plan: the board, recoverable tasks and checkpoints, Later, Next: smarter filing, Not planned, Roadmap: the outside review, checked against the code (+1 more)

### Community 110 - "recipe_panel.spec.tsx"
Cohesion: 0.22
Nodes (5): ORDER, show(), forgetRecipeDetail(), RecipeHelper, RecipeStageId

### Community 111 - "brewquest_api.ts"
Cohesion: 0.09
Nodes (34): askOf(), BREW_RUN, BrewquestApi, BrewquestDeps, realmQuestsOf(), SAID, HelpersApi, HelpersDeps (+26 more)

### Community 112 - "brew_draft.ts"
Cohesion: 0.06
Nodes (57): BRIEF_LIMITS, BriefInput, briefOf(), clip(), CONTEXT_FILES, DRAFT_BLOCK, EXAMPLE, fenced() (+49 more)

### Community 113 - "What Rohan sees"
Cohesion: 0.25
Nodes (8): Commands, Keys, The band above the prompt, The handoff card, The menu, The status line, The tea cup, What Rohan sees

### Community 114 - ".line-check-NZS8Gw/tsconfig.json"
Cohesion: 0.50
Nodes (3): extends, include, ../tsconfig.json

### Community 115 - "Helper policies"
Cohesion: 0.11
Nodes (18): timed(), report(), Boundaries, Commands and tools, Helpers and companion skills, Queue-tea in Codex, Standalone setup for CLI, desktop or IDE, Start from Queue-tea (+10 more)

### Community 116 - "mana_api.ts"
Cohesion: 0.10
Nodes (35): readMana(), activeOf(), allowanceOf(), NOW, activeOf(), branchToBe(), gitOf(), linesSince() (+27 more)

### Community 117 - "view_store.ts"
Cohesion: 0.07
Nodes (28): allowanceAtom, bandAtom, bandQueueAtom, blockingAtom, budgetAtom, busyAtom, canContinueAtom, checkedAtom (+20 more)

### Community 118 - "main.tsx"
Cohesion: 0.29
Nodes (3): workspace, @fontsource/marcellus, @fontsource/nunito-sans

### Community 119 - "brew_lessons.ts"
Cohesion: 0.15
Nodes (22): keepOutcome(), OutcomeDeps, outcomesFolder(), pathOf(), readOutcomes(), FIELDS, isCount(), keptOf() (+14 more)

### Community 120 - "claude_host.ts"
Cohesion: 0.38
Nodes (4): bytesOf(), readInRanges(), FileTooLarge, ENGINE_FILE_LIMIT

### Community 121 - "The record"
Cohesion: 0.33
Nodes (6): Effort, The record, Time, What a task holds, Where, Writing it

### Community 122 - "Dialog"
Cohesion: 0.04
Nodes (118): SheetView(), DEFAULT_LOG_PATH, FOCUS_SETTLE_MS, TOAST_ACTION_MS, TOAST_MS, Dialog(), Props, Deciding() (+110 more)

### Community 123 - "Queue-tea, the workspace app"
Cohesion: 0.33
Nodes (6): Branch review and merge, Check it, Flavors, Install it, Queue-tea, the workspace app, Run it

### Community 124 - "library_api.ts"
Cohesion: 0.23
Nodes (18): bookOf(), isPageCount(), LibraryApi, LibraryDeps, pageIn(), addBook(), changed(), emptyLibrary() (+10 more)

### Community 125 - "Host"
Cohesion: 0.06
Nodes (78): holdCommandOf(), holdKindOf(), HoldKind, Task 5: The shared resources' data and controllers, File Structure, Global Constraints, Queue-tea Implementation Plan, Review Focus (+70 more)

### Community 126 - "Calendar"
Cohesion: 0.22
Nodes (9): Acceptance checks, Architecture, Calendar, Decisions, Fields and their checks, Not in this quest, Screens, The calendar file (+1 more)

### Community 127 - "plan_filters.tsx"
Cohesion: 0.20
Nodes (17): filterCount(), isChanged(), removeView(), sameFilters(), sameName(), saveView(), state, updateView() (+9 more)

### Community 128 - "Notes performance and guide"
Cohesion: 0.33
Nodes (6): Goal and limits, List behavior, Notes performance and guide, Open questions, Options, Verification

### Community 129 - "helper_card.tsx"
Cohesion: 0.09
Nodes (31): concileReport, choicesLeft(), HelperBench(), nameOf(), Props, Report(), fileNamed(), FILES (+23 more)

### Community 130 - "Design"
Cohesion: 0.11
Nodes (17): Acceptance criteria, Bulk edits, Design, For developers, Goal, How it works, Keys and focus, Limits (+9 more)

### Community 131 - "A task's life"
Cohesion: 0.22
Nodes (9): A task's life, Codex in place of Claude Code, Coming back later, Features, Filing a task, Finishing a task, Parallel quests and branches, Putting a task back (+1 more)

### Community 132 - "taste_shots.ts"
Cohesion: 0.50
Nodes (4): readShots(), SHOT_LIMITS, TYPES, widthOf()

### Community 133 - "design_forms.ts"
Cohesion: 0.17
Nodes (17): colourError(), Drafted, draftOf(), labelError(), lineOf(), NextErrors, NextField, NextForm (+9 more)

### Community 134 - "records.ts"
Cohesion: 0.09
Nodes (34): Budget, Envelope, Experiment, ExperimentState, LearningKind, LearningRecord, Lesson, LessonState (+26 more)

### Community 135 - "audit_brief.ts"
Cohesion: 0.17
Nodes (19): AUDIT_BRIEF_LIMITS, AuditBriefInput, auditBriefOf(), evidenceLabel(), findingLimitOf(), heldOf(), inTag(), lookAgainOf() (+11 more)

### Community 136 - "ref_node_child_process"
Cohesion: 0.06
Nodes (44): BUNDLE, git(), plist(), run, STAGE, esbuild, writeBundle(), UPDATE_TEXT (+36 more)

### Community 137 - "Queue-tea"
Cohesion: 0.25
Nodes (8): Commands, Develop, Helpers, Install, License, Queue-tea, Settings, What it does

### Community 138 - "sky_dial.tsx"
Cohesion: 0.36
Nodes (7): SKY_POPOVER_ID, useDismiss(), CHOICES, Mark(), Props, SkyButton(), SkyDial()

### Community 139 - "inspector.tsx"
Cohesion: 0.23
Nodes (13): numberError(), TextEdit(), Inspector(), InspectorProps, number(), Small(), WEIGHTS, LayerView() (+5 more)

### Community 140 - "The Academy: entry, states and action rules"
Cohesion: 0.13
Nodes (15): 1. Where it lives, 2. The screen, 3. States, 4. Action rules, 5. Keys and focus, 6. Out of scope here, Comparisons, Evidence (+7 more)

### Community 141 - "NoteMode"
Cohesion: 0.67
Nodes (3): NoteMode, Global Constraints, Notes knowledge graph view Implementation Plan

### Community 142 - "The recipe panel"
Cohesion: 0.13
Nodes (15): Depths (Q07.4), Done and left, Keys and screen readers, Open questions, Options, Tea-DD profile, The depth Rohan picks (Q07.7), The recipe panel (+7 more)

### Community 143 - "list_detail.tsx"
Cohesion: 0.13
Nodes (23): DETAIL_FLOATS_BELOW, DETAIL_IS_PAGE_BELOW, DetailEscape, escapeInDetails(), focusTitle(), isHeld(), isTextField(), ListDetail() (+15 more)

### Community 144 - "Tea-cide — Human-Centric Design & Decision Intelligence Helper"
Cohesion: 0.11
Nodes (18): 10. Structured Audit Findings, 11. Queue-Tea UI Integration, 12. BrewQuest Integration, 13. Tea-DD Integration, 14. Independent Reviewer Context, 15. Realm-Specific Memory and Audit History, 17. Performance and Resource Management, 18. Safety and Execution Boundaries (+10 more)

### Community 146 - "Queue-tea architecture"
Cohesion: 0.11
Nodes (19): chronicle(), game(), AppError, 1. The shape of the mod, 2. Rules, 3. The layers, in a picture, 4. Pressing Start, step by step, 6. The app: frontend, backend and storage (+11 more)

### Community 147 - "Architecture"
Cohesion: 0.06
Nodes (38): claude(), BackOutcome, FinishOutcome, pen.dev and the other local tools, Screens to compare, Tea-cide workspace: design record, The rebuild: Tea-cide's panel and sheet on a quest (Q13.14 to Q13.18), What the page takes from them (+30 more)

### Community 148 - "designs.spec.tsx"
Cohesion: 0.17
Nodes (8): designsOf(), ok(), readEach(), ready(), scene(), versionOf(), NUDGE_PX, VersionView

### Community 149 - "Branch workflow in Queue-tea"
Cohesion: 0.18
Nodes (11): Acceptance checks, Branch workflow in Queue-tea, Conflicts and recovery, Data and implementation boundaries, Implemented flow and validation, Keep the app update tied to integrated source, Screen layout, Status and motion (+3 more)

### Community 150 - "activity.ts"
Cohesion: 0.18
Nodes (19): log, step(), STEP_SUBJECT_LIMIT, WAITING_LIMIT, ENDED, finishNotified(), fromOldLog(), isTime() (+11 more)

### Community 151 - "AT"
Cohesion: 0.39
Nodes (7): AT, checkpoint(), run(), stageMarks(), started(), step(), recipe()

### Community 152 - "The quests"
Cohesion: 0.07
Nodes (29): Audits without a quest, Decisions, Filing these quests in Queue-tea, How it works, Limits, On a quest, Q13.10 Regression audits with before and after, Q13.11 Competitive review against products Rohan picks (+21 more)

### Community 153 - "menu_button.tsx"
Cohesion: 0.22
Nodes (12): MENU_EDGE_PX, MENU_GAP_PX, Box, lift(), MenuButton(), MenuChoice, MenuItem, placeMenu() (+4 more)

### Community 154 - "app_menu.ts"
Cohesion: 0.18
Nodes (13): appMenu(), command(), letter(), Send, items(), menu(), named(), TAB_LABELS (+5 more)

### Community 155 - "@playwright/test"
Cohesion: 0.02
Nodes (85): APP, Box, width(), APP, at, errors, fileTitled(), notesDir() (+77 more)

### Community 157 - "Calendar import and export with ICS"
Cohesion: 0.25
Nodes (8): Acceptance checks, Architecture, Calendar import and export with ICS, Decisions, Not in this quest, Screens, The calendar file, What the user can do

### Community 158 - "Designs tab"
Cohesion: 0.08
Nodes (27): How you judge, How you label a finding, On a quest, What you answer without a quest, What you look at, outcome(), version(), sources() (+19 more)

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

### Community 163 - "loop.test.ts"
Cohesion: 0.15
Nodes (20): evidence(), recordHash(), seal(), importEvidenceUseCase(), EXPERIMENT, must(), RECEIPT, rehash() (+12 more)

### Community 164 - "quest_edits.ts"
Cohesion: 0.17
Nodes (17): Change, changeEntry(), changeQuests(), dropQuest(), withoutQuest(), withPlayNext(), withPriority(), QuestEdits (+9 more)

### Community 166 - "emptyRecord"
Cohesion: 0.04
Nodes (69): APP, record(), won(), folders, realm(), store(), NOW, projects() (+61 more)

### Community 167 - "Guild helpers on tasks"
Cohesion: 0.12
Nodes (15): Keeping usage down, Telling the mod a task looks done, What the mod itself costs, Acceptance criteria, Decisions, Errors, Guild helpers on tasks, How Claude uses them (the mod) (+7 more)

### Community 168 - "list_detail.e2e.ts"
Cohesion: 0.15
Nodes (6): APP, DETAIL_PARTS, isFocusInDetails(), openByKeys(), PAGES, TASKS

### Community 170 - "Meetings"
Cohesion: 0.20
Nodes (10): Acceptance checks, Architecture, Decisions, Fields and their checks, Meetings, Not in this quest, Screens, Testing (+2 more)

### Community 171 - "Home dashboard and quest navigation (Q06)"
Cohesion: 0.17
Nodes (12): Acceptance criteria, Design, Goal, Home dashboard and quest navigation (Q06), Keys, Limits, Narrow window, Open questions (+4 more)

### Community 173 - "agents/tea-concile.md"
Cohesion: 0.29
Nodes (6): How you work, If it goes wrong, The decisions block, The rules you never bend, What you report, Where the work comes from

### Community 176 - "Part 2: edits"
Cohesion: 0.29
Nodes (7): Edit, Part 2: edits, Review focus, Task 3: edits in the window, Task 4: the forms, Task 5: the board and the detail pane, Task 6: seen working

### Community 183 - "ui.test.tsx"
Cohesion: 0.06
Nodes (22): HELP_COMMANDS, answerHost(), toBase64(), BAND, CLEAN, COMMAND, DEEP, DIRTY (+14 more)

### Community 185 - "app.tsx"
Cohesion: 0.06
Nodes (46): Content(), ContentProps, MORE_PAGES, SheetProps, TABS, ALL, MOVED, Route (+38 more)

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
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1968 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `emptyRecord` to `meeting_notes.ts`, `helper_card.tsx`, `brew_quest.tsx`, `designs_api.spec.ts`, `design_forms.ts`, `event_form.ts`, `audit_brief.ts`, `ref_node_child_process`, `taste_sheet.tsx`, `sky_dial.tsx`, `teach_store.spec.ts`, `Spinner`, `list_detail.tsx`, `designs_api.ts`, `designs.spec.tsx`, `workspace_store.ts`, `activity.ts`, `AT`, `core/logger.ts`, `realms_api.spec.ts`, `app_menu.ts`, `@playwright/test`, `notes_api.ts`, `menu_button.tsx`, `calendar_items.ts`, `codex_source.ts`, `branch_api.ts`, `hud.tsx`, `EngineApi`, `file`, `quest_edits.ts`, `designs.ts`, `audit_shape.ts`, `constants/constants.ts`, `constants/constants.ts`, `claude_code.ts`, `notes.ts`, `en.ts`, `space_source.ts`, `app.tsx`, `tokens.spec.ts`, `brew_robot.tsx`, `plan_changes.ts`, `bookmark_page.ts`, `audit_reply.ts`, `plan_rules.spec.ts`, `renderer/features/notes/domain/note_canvas.ts`, `concile_report.ts`, `package.json`, `plan_rules.spec.ts`, `design_editor.tsx`, `notes_backup.spec.ts`, `calendar_days.ts`, `quest_detail.tsx`, `vitest`, `github_api.ts`, `projects_api.spec.ts`, `ics.spec.ts`, `plan_board.ts`, `recipe_panel.spec.tsx`, `brewquest_api.ts`, `brew_draft.ts`, `mana_api.ts`, `brew_lessons.ts`, `Dialog`, `library_api.ts`, `Host`, `plan_filters.tsx`?**
  _High betweenness centrality (0.113) - this node is a cross-community bridge._
- **What connects `../tsconfig.json`, `RFC-5545`, `RFC-5545` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `meeting_notes.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08082706766917293 - nodes in this community are weakly interconnected._
- **Why does `main()` connect `main` to `A task's life`, `Gaps`, `@playwright/test`, `core/logger.ts`, `Queue-tea, the workspace app`?**
  _High betweenness centrality (0.039) - this node is a cross-community bridge._
- **Should `hoard_page.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.11264367816091954 - nodes in this community are weakly interconnected._
- **Why does `nodeHost()` connect `core/logger.ts` to `branch_api.ts`, `projects_api.spec.ts`, `teach_store.ts`, `file`, `designs_api.spec.ts`, `emptyRecord`, `teach_store.spec.ts`, `main.ts`, `notes_backup.spec.ts`, `main`, `realms_api.spec.ts`, `@playwright/test`, `github_api.ts`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **Should `reply` be split into smaller, more focused modules?**
  _Cohesion score 0.1069182389937107 - nodes in this community are weakly interconnected._