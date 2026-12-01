# Tea-cide workspace: design record

The Tea-cide page follows the design version **Tea-cide 1** in `docs/designs/tea-cide-1/`, which opens in the app's Designs tab. This note says where the designs came from, what the built page takes from them, where it differs and why, and what still needs a look on a Mac.

## Where the designs came from

Mocha Mockup made them. It ran headless in a cloud session (`claude -p --agent queue-tea:mocha-mockup`) with the Tea-cide note, the jade-peaks theme and the screenshots of the first build, and it assembled fourteen frames in its own scratch folder. The run hit the 30-minute limit before it wrote them into the repository or wrote its report, so its assembled frames were copied in by hand as `docs/designs/tea-cide-1/` and checked with `committed_designs.spec.ts`. Nothing in the frames was redrawn or edited on the way in; the version's `by` is `claude` because the hand copy is what made the folder.

| Frame | What it shows |
| --- | --- |
| 1-guild-hall | Tea-cide's card in the Guild Hall |
| 2a, 2b | Setup with no evidence, then with screenshots ticked |
| 3a to 3d | Running, stopped, failed, and refused for want of evidence |
| 4a to 4c | Done with findings; approved, rejected and deferred; done with nothing found |
| 5a, 5b | Sending to BrewQuest, then sent |
| 6-history | Past audits |
| 7-narrow-window | 900 px wide, one pane at a time |

## What the page takes from them

- Three panes under the helper's card: setup and history on the left (Audit and History tabs), the findings list in the middle, the chosen finding on the right.
- The setup in this order: mode, what to look at, perspectives as pills, evidence rows (tick, thumbnail, name, E-label and when it was added), then Start with its key (⌘↩) in a footer that stays in view.
- The list sorted most severe first, each row with severity bars, the title and one chip for its kind or decision; the footer sends the approved ones to BrewQuest and is disabled until one is approved.
- The detail in progressive layers: the id, kind and severity chips, the title, where it was seen and how sure Tea-cide is, then What's wrong, Why it matters and What should change; More detail opens the evidence, the facts and the rest. Approve, Reject, Defer and Dismiss sit in its footer with Investigate further as a link, and each has a key.
- Below 1100 px one pane shows at a time, picked with Setup, Findings and History, and the detail opens over the list with "‹ All findings".
- Colours, type and corners come from the jade-peaks theme and the shared tokens, so the page follows the sky like the rest of the app.

## Where the page differs, and why

- **No "Capture this window" or "Paste" buttons in the tray.** A capture from inside Tea-cide would capture Tea-cide itself. The tray says how instead: drop or add images, paste with ⌘V, or capture any page with ⌥⌘T from the View menu, which the app already had.
- **A Ready stage in the middle pane** before the first audit, saying what the audit will look at, through whose eyes and roughly how long it takes. The frames leave that pane empty.
- **A Dismiss button** beside Approve, Reject and Defer. The note asks for dismiss as its own decision, and a dismissed finding is held back from later audits.
- **The key hints** (A · R · D · X · I · U undoes, ↑↓ moves) under the decisions, so the keys can be found without a manual.

## pen.dev and the other local tools

pen.dev could not be reached from the cloud session: its address was refused by the session's network proxy, and no pen.dev app or plugin is installed here. Nothing was compared or exported with it. On the Mac, Rohan can:

1. Open the Designs tab, pick **Tea-cide 1**, and set it beside the running Tea-cide page at the same width (1440 and 900).
2. Open the same frames in pen.dev, or whichever design tool he uses locally, and check spacing, type sizes and the chip colours against the page, since the cloud renders used Xvfb and its fonts.
3. Note any difference on the quest, so it goes into Tea-cide 2 rather than straight into the code.

## Screens to compare

The end-to-end test writes these when `QUEUE_TEA_SHOTS` is set: `teacide-1-guild-card`, `2-empty`, `3-tray`, `3b-ready`, `4-running`, `5-findings`, `6-detail`, `7-approved`, `7b-narrow` and `8-brewquest`.

```
cd app && npm run build && QUEUE_TEA_SHOTS=/tmp/teacide-shots npx playwright test teacide
```

## The rebuild: Tea-cide's panel and sheet on a quest (Q13.14 to Q13.18)

After Rohan's review of Phase 1 ("the look, the appeal, how it fits the workflow"), the design moved Tea-cide onto the quest, between Mocha Mockup and Tea-DD, and was put through its own loop.

**Before code.** Tea-cide tasted the mockups. Its findings changed the plan: one "Not doing it" choice in place of two near-twins (reject and dismiss), a suggested choice on each finding, the order spelled out on the panel, and a 900 px sheet led by the finding.

**After the build,** three rounds on screenshots at 1440 and 900 px:

| Round | What Tea-cide found | What changed |
| --- | --- | --- |
| 1 | 5 Medium, 3 Low | All five choices became one button shape, only the chosen one filled; the sheet opens each finding on the screenshot it names; the panel shows a choice as a chip with › on every row; the settled line says who runs Tea-DD; the Guild card stopped repeating itself; the key hint stays at 900 px; the audits link became a plain link. The sheet also renders over the whole window, not inside the quest pane. |
| 2 | All 8 fixed; 1 new Medium, 3 Low | At 900 px the screenshot lost its own scroll box (the whole sheet scrolls); undecided rows show a quiet "To decide" chip; the badge sits beside the name. |
| 3 | Nothing Medium or higher; 3 new Low, 1 Low still there | The duplicated "Tea-DD next" left the subtitle; the sheet's thumbnails got 1440 px and 900 px labels. Kept as it is: the choices stay in the sheet's foot at 1440 px, so they sit in the same place on every finding (partly taste). |

**Where the build differs from the criteria.** Tea-cide's Guild Hall card has no order box: it works from screenshots, so a free order would run without them. The card says so and links to audits without a quest. At 900 px the sheet's screenshot is not capped in height; Tea-cide's round 2 found the capped box hid the part a finding was about.
