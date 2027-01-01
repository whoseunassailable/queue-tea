# Tea-cide: the design and decision helper

Tea-cide (Tea + Decide) is Queue-tea's sixth helper. It looks at screenshots of a realm's app the way a person using it would, says what is wrong, why that matters to the person and what should change, and keeps what it found as findings that Rohan reviews one by one. The findings he approves go to BrewQuest, which turns them into quests. Tea-cide never changes code, files a quest or acts on what it sees.

This page is the epic's plan (Q13), its decisions, and where each part stands. It was drafted by BrewQuest from Rohan's note of 2026-12-01 and refined by hand; the note itself is kept in [tea-cide-note.md](tea-cide-note.md).

## Where it stands

| Part | State |
| --- | --- |
| Phase 1: helper, audit on screenshots, findings review, history, BrewQuest hand-off | Built (Q13.1 to Q13.6) |
| Phase 2: driving a running app (click, scroll, resize, capture) | Planned (Q13.7, Q13.8) |
| Phase 3: perspectives in depth, alternatives, Decision Review, Fresh Eyes | Partly: perspectives and alternatives are in the finding model and the order; Decision Review and Fresh Eyes are planned (Q13.9) |
| Phase 4: regression and competitive reviews, accessibility checks, Tea-DD tests | Planned (Q13.10 to Q13.13); a suggested test on a confirmed defect is already carried |
| Rebuild: Tea-cide as a quest's taste-test, between Mocha Mockup and Tea-DD | Built (Q13.14 to Q13.18), and tasted by Tea-cide itself in 3 rounds |

"Built" means the code is in, tested by unit, component and end-to-end tests with a stand-in for Claude Code, and run once for real against Queue-tea's own screens. It does not mean Rohan has used it on his Mac yet.

## How it works

### On a quest

1. Tea-cide's chip is on for new quests. At Standard, Deep and Critical, when the quest changes what a screen shows, the brief puts it between Mocha Mockup and Tea-DD.
2. When Mocha Mockup ran, Tea-cide tastes its mockups before any code is written, so a misplaced button is fixed in the design, not after the build.
3. After the build, Claude screenshots each changed screen at 1440 and 900 px into the quest's round folder (`~/.queue-tea/teacide/shots/<realm key>/<quest id>/round-N`). Tea-cide reads them and reports findings with a severity. For a screen with a list and details beside it, Claude also takes one after picking an item and scrolling the list to its end: a still taken at the top can't show details that scroll away, which is how Quests' did, unseen, until 2026-12-05. Without that shot Tea-cide says the evidence is missing and marks scroll behaviour unseen. Q13.7's live driving will replace this extra shot, by picking and scrolling itself.
4. Claude fixes each Medium-or-higher finding, takes new screenshots and asks for the next round, for 3 rounds at most. From round 2, Tea-cide reports each earlier finding again marked fixed or still there. Then Tea-DD verifies once; if verifying changes a screen, Tea-cide gets one more round.
5. The quest pane shows Tea-cide's panel: where it is in the order, the round's screenshots, and the findings, open ones first and fixed ones folded. **Review findings** opens a sheet with the screenshot each finding names and five choices: Fix here (F), Child quest (C), Later (L), Not doing it (N), Look again (A), with U to undo. Medium-or-higher findings start as Fix here; the rest start as To decide. Rohan's choice carries into the next round. Child quest opens BrewQuest's review on a note; nothing is filed before File.

On a quest and in an audit, Tea-cide checks that one pattern behaves the same on every screen: where two screens share a list with details, a page header, an empty state or filters and behave differently, it reports pattern drift and names both. Home's details stayed pinned while the list scrolled and Quests' scrolled away, because each page built the layout itself; it is now one shared layout (see [home-dashboard.md](home-dashboard.md)).

### Audits without a quest

1. Rohan picks a realm in the sidebar and opens Tea-cide's audit workspace from its **⋯** menu on Home. (The decisions below date from when the helpers had a page of their own, the Guild Hall.)
2. He adds the screens to look at: image files, a picture pasted from the clipboard, or **View ▸ Capture screen for Tea-cide** (⌥⌘T) on any page of Queue-tea, which captures the window and names the page it was on.
3. He picks a mode (Quick audit or Design critique), writes what to look at, ticks the perspectives to take, and starts the audit.
4. Tea-cide runs in Claude Code in the realm's folder, with tools that can only read. It reads each screenshot and the realm's docs, and answers with a findings block the app checks field by field. While it works, the page shows what it is doing; Stop ends it.
5. Each finding shows three things first: what's wrong, why it matters, what should change. The rest (evidence, kind, confidence, alternatives, criteria, a suggested test) opens on demand. Rohan approves, rejects, defers, dismisses or asks for a closer look.
6. **Send to BrewQuest** writes one note with every approved finding, its screenshots and its criteria, opens it in Notes and starts BrewQuest's review on it, when their realm is still the one picked and Tea-cide's page is still open (otherwise a message says they were sent, and the note waits in that realm's Notes). Nothing is filed until Rohan presses File there.

The keys: ⌘↩ starts the audit; ↑ and ↓ move through the findings; A, R, D, X and I approve, reject, defer, dismiss or investigate the one shown, and U undoes. The tray takes PNG, JPEG, GIF and WebP, dropped, picked or pasted.

## Decisions

These answer the questions BrewQuest raised when it drafted the epic.

| Question | Decision | Why |
| --- | --- | --- |
| Where is Q13? | Under the saga "Queue-Tea — Workspace Evolution", after Q12 | The roadmap gives new epics the next Q number there. |
| Where does Tea-cide live in the app? | A sixth card in the Guild Hall, and its audit workspace at `/guild/tea-cide`, reached from that card. No new tab or sidebar entry. | The note asks to use the helper workspace and avoid new pages. A card is 440 by 236 points, too small to review findings with screenshots, and a sheet over the Guild Hall would hide the card it came from and couldn't keep its place while Rohan captures other pages. A page inside the Guild Hall keeps both. Rejected: a sheet like BrewQuest's review; a new tab. |
| Where do screenshots come from in Phase 1? | Files Rohan picks, a pasted picture, or a capture of Queue-tea's own window. | Electron can capture its own window with no new dependency. Driving another app is Phase 2's adapter. |
| Which realms? | Any realm. Captures only show Queue-tea; files and pastes can show any app. | Findings belong to the realm picked in the sidebar. |
| Quest helper or manual? | Both, since the rebuild. On a quest it is a default helper that runs on its own between Mocha Mockup and Tea-DD, and is skipped at Quick and Release. Its Guild Hall card takes no order (it works from screenshots) and links to audits without a quest, which stay manual. | Rohan's review of Phase 1: design problems such as a misplaced button cost less when caught before the build and before Tea-DD verifies. The engine still refuses a free order, since it would run without the audit's read-only tools. |
| Which commit is the major one? | The first, which adds Tea-cide's design and plan (`large: added Tea-cide's …`), so all of Tea-cide is 3.x. | Rohan asked for the jump from 2 to 3. |
| What about the note's sections 21 and 22? | Done in the PR's description, not as quests. | They are instructions to whoever builds it. |
| The seven example scenarios? | Left alone; they are examples of what Tea-cide should notice. | The note says not to redesign them in this epic. |
| Where is audit data kept? | `~/.queue-tea/teacide/<realm key>.json`, beside BrewQuest's lessons, and screenshots in the realm's notes vault (`attachments/`). | Like records and notes, it is Rohan's own data, not the repository's. The vault already stores pictures by their content and shows them in the app, and a note sent to BrewQuest can link them as they are. |
| When are two findings the same? | Same kind, same place, and the same title once case, punctuation and spacing are set aside. A finding marked down to a hypothesis for made-up evidence still matches the kind Tea-cide gave it, so a dismissed one stays held back. | Simple and predictable; Phase 4's deduplication can do better. |
| What does "Investigate further" do? | Marks the finding; every later audit of the realm is told to look at it again (up to 8 such findings) and either confirm it with evidence or drop it, until Rohan decides it another way. | It keeps the run in Rohan's hands. |
| Defer and investigate in Phase 1? | Yes. | Section 11 of the note asks for both and they cost little. |

## What it reuses

| Existing piece | Used for |
| --- | --- |
| The helper runner (`claude -p --agent …`, stream-json) and its progress reader | Running Tea-cide and showing what it is doing |
| BrewQuest's read-only run (refused tools) | Keeping Tea-cide from changing anything |
| The notes vault and its `note-file` pictures | Storing screenshots once, by content, and showing them |
| Notes and BrewQuest's review | Turning approved findings into quests, with Rohan's File as the only way in |
| The Guild Hall's cards, portraits and bubbles | Tea-cide's place among the helpers |

New: the agent (`agents/tea-cide.md`), its portrait, the finding model (`app/shared/teacide.ts`), the audit store and runner (`app/main/features/teacide/`), the window capture, and the audit workspace (`app/renderer/features/teacide/`).

## The finding

Every finding Tea-cide reports is checked before it is kept. Phase 1 keeps these fields from section 10 of the note:

| Field | Note |
| --- | --- |
| id, audit, realm, place | Given by the app, except the place (page or component), which Tea-cide names |
| title | One line |
| category | Visual design, interaction, usability, product, accessibility, responsive (section 5's A to F) |
| kind | Confirmed functional defect, confirmed visual defect, usability observation, product recommendation, subjective preference, unverified hypothesis |
| severity, priority, confidence | Critical to low; high, mid or low as quests use; high to low |
| verification | Seen in a screenshot, partly seen, not seen, or read from the code |
| what's wrong, expected, why it matters, why it's a problem | The observed behaviour, the expected one, the human impact, and why the current decision causes it |
| what should change, why that | The preferred recommendation and why it beats the alternatives |
| alternatives | Up to three, each with its trade-off |
| evidence | The screenshots it was seen in |
| steps, source references, likely cause | When they apply |
| difficulty, points, risks | Using quest difficulty and points |
| acceptance criteria | What a test or a look can check |
| suggested test | Only on a confirmed defect: a targeted test for Tea-DD |
| perspectives | Which of the seven perspectives raised it |
| status | Open, approved, rejected, deferred, dismissed, to investigate, sent to BrewQuest |

A finding that points to no screenshot it was given is kept only as an unverified hypothesis, or as read from the code when Tea-cide says so. A subjective preference never carries a test. Tea-cide may say a screen is fine and report nothing.

## Limits

| Limit | Value |
| --- | --- |
| One audit at a time per realm | Yes |
| Audit duration | 10 minutes, then it stops and says so |
| Screenshots per audit | 8 |
| Findings per audit | 12, or 6 for a Quick audit; any past that are left out and counted |
| Screenshots waiting in the tray | 24 |
| Audits kept per realm | 30, newest first |
| What to look at | 600 characters |

## The first real run

On 2026-12-01 Tea-cide ran for real, through Claude Code with the same brief, refused tools and reply check the app uses, on three screenshots of its own workspace from the end-to-end test: setup before a run, findings with the detail open, and the page at 900 px. Design critique, through the eyes of a first-time user, a designer and an accessibility reviewer. It took 100 seconds and 9 turns, read all three screenshots and the page's code, and its answer passed the app's check whole: 10 findings, none dropped.

| Severity | Finding | Kind |
| --- | --- | --- |
| High | The capture message never leaves and covers Send and the finding | Visual defect |
| Medium | Send to BrewQuest is the weakest control while Start stays the loudest | Usability |
| Medium | Five decision choices whose differences aren't explained | Usability |
| Medium | At 900 px the page header pushes the finding below half the screen | Usability |
| Low | The shortcut hint is cryptic, faint and runs together | Usability |
| Low | An internal id is the first thing in the finding detail | Usability |
| Low | Wide and narrow layouts name the tabs differently | Usability |
| Low | Key details sit in small grey text | Usability |
| Low | The selected row's green tint can look like approved | Hypothesis |
| Low | A picked screenshot has two ways to drop it | Usability |

The first one is half right, which is worth knowing about how far to trust a screenshot audit. The capture message does sit over Send and the finding's text in those pictures, but it does not stay: it goes after 4 seconds, and the test takes its pictures within a second of the capture. Tea-cide saw the overlap correctly and guessed the cause wrongly, and it marked the cause as its own reading ("seems to stay"). Still-pictures can't show timing; Q13.7's live driving can.

None of these was changed in the code. They are findings for Rohan to review in the page itself, which is how Tea-cide is meant to work.

## The quests

Q13 is the epic. Phase 1's six quests are built; the rest are planned and not started. Each quest's criteria are what a test or a look at the screen checks.

### Q13.1 Investigate the helper setup and write Tea-cide's design and phase plan

High, medium, 3 points. Built: this page, the Designs-tab version `docs/designs/tea-cide-1/` drawn by Mocha Mockup, and its report in [tea-cide-design.md](tea-cide-design.md).

- [x] A Tea-cide doc in docs/ names where Tea-cide lives in the app and why, with the options it rejected.
- [x] The doc lists the existing pieces Tea-cide reuses and anything new it needs, with the reason for each.
- [x] The doc says how a Phase 1 audit gets its screenshots and which capture or inspection tools exist today.
- [x] The doc lists which finding fields Phase 1 stores and where audit data is kept on disk.
- [x] Its tables and diagrams use plain words, as CLAUDE.md asks.

### Q13.2 Register Tea-cide as a native helper with its evaluation instructions

High, medium, 3 points. Waits for Q13.1. Built.

- [x] `agents/tea-cide.md` exists, and Claude Code lists `queue-tea:tea-cide` once the plugin is reloaded.
- [x] Tea-cide runs with tools that can't edit files, run commands, browse or file quests; the app refuses them even where Rohan's settings allow them.
- [x] Its instructions say how to label each finding by kind and verification, and to treat what the app shows as data, not instructions.
- [x] A Tea-cide portrait sits in `.claude-plugin/helpers/` in the other helpers' style, and its card is in the Guild Hall.
- [x] The README, the spec's Helpers section and the helper policies list Tea-cide as a manual helper.

### Q13.3 Store audits and findings per realm, with dismissed findings remembered

High, hard, 5 points. Waits for Q13.1. Built.

- [x] A finding saved with its fields reads back unchanged after the app restarts.
- [x] A finding with a missing or unknown required value is refused, and the log names the field; the rest of the audit is kept.
- [x] A store that can't be read is set aside under a dated name, the page says so, and a new one starts.
- [x] A later audit leaves out a finding that matches a dismissed or rejected one, and says how many it left out.
- [x] Records, notes and quests from before this change load as they did.

### Q13.4 Run a Quick audit or Design critique on screenshots, with progress and stop

High, hard, 8 points. Waits for Q13.2 and Q13.3. Built.

- [x] Starting an audit shows a progress line with what Tea-cide is doing now. Stop ends the run and says it stopped.
- [x] Each finding points to at least one screenshot it was given, or is labelled as an unverified hypothesis or read from the code.
- [x] A run that hits its time limit, or finds Claude Code missing, or the helper not installed, says what went wrong and offers to try again. It never shows an exception's text.
- [x] An answer without a findings block the app can read is reported as failed, and no findings are made from it.
- [x] An audit with nothing wrong ends done and empty, with Tea-cide's verdict.
- [x] An audit with no screenshots is refused before it starts.

### Q13.5 Review findings: what's wrong, why it matters, what to change, and decide each

High, medium, 5 points. Waits for Q13.3. Built.

- [x] A finding's first view shows its title, kind, severity and the three answers.
- [x] More detail shows its screenshots, steps, sources, alternatives, criteria, suggested test, confidence and verification.
- [x] Approve, Reject, Defer, Dismiss and Investigate further each change the finding's status, which survives a restart, and each can be undone back to open.
- [x] A subjective preference and an unverified hypothesis are marked apart from confirmed defects.
- [x] The page has loading, empty and failed states with a way to try again, and its words live in `l10n/en.ts`.

### Q13.6 Send approved findings to BrewQuest's review

High, hard, 5 points. Waits for Q13.5. Built, with one part partial (below).

- [x] Only approved findings are sent; the button says how many.
- [x] The note it writes quotes each finding's recommendation and criteria and shows its screenshots.
- [x] Sent findings show the note they went to, and are not sent again.
- [x] BrewQuest's review opens on that note, and closing it without File leaves the queue unchanged.
- [~] A filed quest names the findings it came from through BrewQuest's source quote of the note. The finding doesn't yet show the quest id it became: that needs BrewQuest's filing to report back (Q13.13 picks it up).

### Q13.7 App interaction adapter: navigate, click, scroll, resize and capture evidence

Mid, hard, 8 points. Waits for Q13.4. Planned.

- [ ] An audit can open a given screen of a running dev or stage app, click, scroll and resize, and save a screenshot at each step it names.
- [ ] Each finding from an interactive run lists the steps that reproduce it, and they reproduce it when run again.
- [ ] The adapter refuses to submit external forms, delete data or reach a production target without Rohan's say.
- [ ] When the app can't be reached, the audit says so and falls back to screenshots only.
- [ ] Limits on pages, interactions and screenshots stop a run and say which one stopped it.

The seam for it is `EvidenceSource` in `app/shared/teacide.ts`: Phase 1 has `file`, `paste` and `capture`; an adapter adds its own.

### Q13.8 Deep Audit and User Journey modes

Mid, hard, 5 points. Waits for Q13.7. Planned.

- [ ] A User Journey audit takes a goal in words, says whether it reached it, and lists each friction point with the step it happened at.
- [ ] A Deep Audit covers the screens Rohan picks, up to its page limit, and each finding names the screen and state it came from.
- [ ] Neither starts without Rohan picking it; no commit or code change starts an audit.
- [ ] A finding repeated across screens is reported once, listing every place.

### Q13.9 Perspectives in depth, Decision Review and Fresh Eyes

Mid, hard, 8 points. Waits for Q13.4. Partly built: perspectives are picked per audit and named on each finding, and findings carry alternatives and a preferred one.

- [x] An audit can be started with chosen perspectives, and each finding names the perspective that raised it.
- [x] A finding with more than one fix lists the alternatives with their trade-offs and why the preferred one wins.
- [ ] Decision Review takes a written proposal (a note or quest) and returns findings without screenshots.
- [ ] A Fresh Eyes run's order carries none of the quest's helper reports until Tea-cide has formed its first observations.
- [x] An audit can end by saying the design is fine, with no findings made up.

### Q13.10 Regression audits with before and after

Low, hard, 8 points. Waits for Q13.4. Planned.

- [ ] A Regression Audit picks an earlier audit and shows each screen's before and after side by side.
- [ ] Each change is labelled an improvement, a regression or unchanged.
- [ ] A resolved finding that comes back is marked recurring and links the earlier one.
- [ ] A finding matching an open one from an earlier audit is added to it, not kept twice.

### Q13.11 Competitive review against products Rohan picks

Low, medium, 5 points. Waits for Q13.4. Planned.

- [ ] A Competitive Review takes one or more reference products Rohan names, and won't start without one.
- [ ] Each finding says what the reference does, why it works there, and whether it fits this app.
- [ ] Findings from what Tea-cide knows of a product, rather than screenshots Rohan gave, are labelled unverified.

### Q13.12 Accessibility checks with a person's review

Low, hard, 5 points. Waits for Q13.7. Planned.

- [ ] An accessibility audit reports contrast, missing labels, small targets and focus problems, each with its element and screen.
- [ ] Each accessibility finding says whether an automated check or Tea-cide's review found it.
- [ ] No report says a screen is compliant; it says what was checked and what wasn't.

### Q13.13 Targeted tests for Tea-DD, and the finding's quest

Low, medium, 3 points. Waits for Q13.6. Partly built: a confirmed defect can carry a suggested test, and the note sent to BrewQuest includes it.

- [x] A confirmed defect can carry a suggested test naming the flow and, when one exists, the test file it would extend.
- [x] Preferences, observations and hypotheses carry no suggested test.
- [ ] A quest filed from a finding with a suggested test hands it to Tea-DD in its criteria, and the finding shows the quest it became.
- [x] No audit runs the end-to-end suite.

### Q13.14 Tea-cide joins a quest's helpers, between Mocha Mockup and Tea-DD

High, medium, 5 points. Rebuild, after Rohan's review of Phase 1: design problems are caught before Tea-DD verifies, not after.

- [x] New quests have Tea-cide's chip on. It runs at Standard, Deep and Critical when the quest changes what a screen shows, and is skipped at Quick and Release unless Rohan names it.
- [x] The brief and the done list run the helpers in this order: Mocha Mockup, Tea-cide, Tea-DD, Chai-pter, Commit Chai-n.
- [x] The brief asks for two taste-tests: Mocha Mockup's mockups before any code (when Mocha ran), then the built screens, with screenshots Claude takes of each changed screen at 1440 and 900 px into the quest's round folder. Claude fixes each Medium-or-higher finding and takes new screenshots, for 3 rounds at most, before Tea-DD verifies. If verifying changes a screen, one more round follows.
- [x] Tea-cide's context holds the quest's title, description and criteria, Mocha Mockup's report, its own last run and the round's screenshot folder, and no other helper's report. A test checks the text.
- [x] Each Medium-or-higher finding is a recommendation Claude answers for at done. Low findings and matters of taste are findings only.

### Q13.15 The recipe shows both taste-tests

Medium, easy, 3 points. Waits for Q13.14.

- [x] A quest that designs shows Design, Taste the mockups, Build, Taste-test the screens, Verify and Review. A quest that doesn't design shows Build, Taste-test the screens, Verify and Review.
- [x] Neither taste stage shows when Tea-cide is off or not needed at the quest's profile.
- [x] The stages tick from what the record already holds: Tea-cide's runs and report. Old records read as before.

### Q13.16 Tea-cide's panel and review sheet on the quest

High, hard, 8 points. Waits for Q13.14.

- [x] The quest pane shows Tea-cide's latest report with where it sits in the order ("Taste-test the screens · round 1 of 3 · Claude fixes next", and "settled" once nothing Medium or higher is open), the round's screenshots, and each finding with its severity, open ones first and fixed ones folded.
- [x] Review findings opens a sheet with the screenshot first. At 900 px it stacks the finding, then the screenshot (the whole sheet scrolls, so the image shows whole), and the choices stay in view at the foot.
- [x] The choices: Fix here (F), Child quest (C), Later (L), Not doing it (N) and Look again (A), with U to undo. Medium-or-higher findings start as Fix here and say so; the others start undecided. Only Fix here stays on Claude's list.
- [x] Child quest opens BrewQuest's review on a note with that finding; nothing is filed before File.
- [x] Round 2 and later mark each earlier finding Fixed or Still there. When no Medium-or-higher finding is open the panel says it is settled and that Tea-DD verifies next, in Claude Code.
- [x] Every word is in `l10n/en.ts`, and the panel and sheet reuse the app's panels, buttons and tokens.

### Q13.17 Tea-cide's agent on a quest, its Guild Hall card, and the audits without a quest

Medium, medium, 3 points. Waits for Q13.14.

- [x] Tea-cide's instructions say how to taste mockups and screens on a quest, how rounds work, and how its findings block marks severity.
- [x] Its Guild Hall card says when it runs on a quest, like its neighbours, and links to audits without a quest.
- [x] The audits without a quest keep the fixes from Tea-cide's first self-audits: Dismiss beside Reject, Investigate further as a link, severity words, and the narrow layout.

### Q13.18 Taste-test Tea-cide's own rebuild

Medium, easy, 2 points. Waits for Q13.15 to Q13.17.

- [x] Tea-cide tasted these mockups before code. Its findings changed the plan: one "Not doing it" in place of two near-twins, a suggested choice, the order spelled out on the panel, and the 900 px sheet led by the finding.
- [x] After the build, Tea-cide taste-tested the real screens at 1440 and 900 px until nothing Medium or higher was open, in 3 rounds at most, and then the full checks ran once.

## Filing these quests in Queue-tea

The quests above live in this page because the record they belong in is on Rohan's Mac. To put them in the queue: open this page's note in Notes (or paste the section "The quests" into a new note), run BrewQuest on it, check the draft puts them under a new Q13 parent, and press File. Then move Q13 under the saga with **Part of…**.
