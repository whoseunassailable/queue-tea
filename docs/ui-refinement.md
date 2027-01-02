# UI refinement

Quest Q05, shipped in 2.25.0. This page records what the audit found, the shared tokens every screen now draws from, the scroll and window-size decisions, and the visual check still to do on a Mac. The look of the app, the Jade Peaks theme in [workspace-app-design.md](workspace-app-design.md) section 2.1, is unchanged.

## Goal and limits

**Goal.** Make spacing, sizes, scrolling and the loading, empty and failed states consistent across the app, put Notes fourth on the toolbar, take Task activity out of the quest pane, and let more of the window's empty surface drag it.

**Limits.**

- The pixel-art identity stays: the sky, the panels with their gold rule, the pills, Marcellus and Nunito Sans.
- `app/renderer/core/theme/jade_peaks.css` is the mockup's own sheet, minified. It isn't rewritten.
- Home (Q06), the recipe panel (Q07) and the board and planning views (Q11) are being reworked in parallel. Q05 gives them tokens and leaves their own rules alone: the board tools, filters, quest rows, board list, chapters, the active quest title and the empty board.
- Nothing here could be seen in a window. The cloud machine has no Electron or browser, so the visual check is left for a Mac (see [Visual check](#visual-check-on-a-mac)).

**Options weighed.**

1. Rewrite `jade_peaks.css` around tokens. Rejected: it is the approved mockup, and three other quests edit beside it this week.
2. Add a token sheet on `.rm` that names the scale the theme already uses, and move `app.css` onto it. Chosen: every value stays the same, so nothing shifts, and later screens get one place to read sizes from.
3. Tokens per feature. Rejected: the same 12 px gap would end up with five names.

## Tokens

The tokens live in `app/renderer/core/theme/tokens.css`, set on `.rm`. `app/renderer/main.tsx` loads it before `jade_peaks.css` and `app.css`, so both can use it. The colours stay in `jade_peaks.css`, which sets them per sky (`.rm.t-night` and the rest); the token sheet only gives the status colours plain names.

| Group | Tokens | Use |
|---|---|---|
| Spacing | `--space-half` 2 px, `--space-1` 4, `--space-1h` 6, `--space-2` 8, `--space-2h` 10, `--space-3` 12, `--space-3h` 14, `--space-4` 16, `--space-4h` 18, `--space-5` 20, `--space-6` 24, `--space-8` 32 | Any margin, padding or gap. The half steps exist because the mockup uses 6, 10, 14 and 18 px. |
| Padding by role | `--pad-panel`, `--pad-card`, `--pad-sheet`, `--pad-state`, `--pad-field` | The inside of a panel, a card in a panel, a sheet, a state panel, a text field |
| Gaps by role | `--gap-page`, `--gap-stack`, `--gap-inline`, `--gap-tight` | Between a page's panels, stacked rows, buttons in a row, a glyph and its word |
| Type | `--font-body`, `--font-title`, `--font-mono`; sizes `--text-caption` 11 px to `--text-page` 26 px; `--leading-*`; weights `--weight-regular` 400 to `--weight-heavy` 800 | Text. Titles use `--font-title` (Marcellus); branches, paths and commands use `--font-mono`. `--font-title` puts QT Figures first, a face of only the digits and % from Nunito Sans, so a number in any title reads as a number; a sheet names the token, never Marcellus (`tokens.spec.ts` checks). |
| Shape | `--radius-small` 6 px, `--radius` 8, `--radius-panel` 10, `--radius-pill` 999px | Corners. Panels are 10, buttons and chips are pills. |
| Controls | `--control-small` 24 px, `--control` 28, `--control-tab` 32, `--control-button` 36, `--control-icon` 42 | Heights of chips, rows, tabs, buttons and the round icon buttons |
| Containers | `--width-state` 480 px, `--width-confirm` 480, `--width-sheet` 600, `--width-wide-sheet` 1000, `--width-palette` 600, `--width-detail` 380, `--width-page` 1100 | The widths a state, a dialog, a sheet, the palette, the detail pane (beside the list or floating over it) and a page grow to |
| Layers | `--layer-title-bar` 2, `--layer-floating` 4, `--layer-menu` 5, `--layer-scrim` 20, `--layer-toast` 30 | `z-index`. The title strip sits over the panels and under every dialog. |
| Depth and motion | `--shadow-menu`, `--shadow-toast`, `--shadow-float`, `--scrim`; `--ease-out`, `--duration-quick` 0.16 s, `--duration-fill` 1.2 s | Menus, toasts, the floating detail, the dimmed backdrop; hovers and the XP bar filling |
| Status | `--accent`, `--danger` and `--danger-soft`, `--warning` and `--warning-soft`, `--success` and `--success-soft` | Text and backgrounds that say how something went. They point at the theme's XP, Urgent and High chip colours, so they follow the sky. |

When a value isn't on the scale, keep the number and say why in a comment, as the HUD chip's 9 px padding does (the panel's double ring takes 4 px of each edge).

`app/renderer/core/theme/tokens.spec.ts` checks three things on every `npm test`: each `var(--name)` in the renderer's CSS and components is defined in a sheet or set by a component (`--title-bar`, `--z`, `--dx`, `--dy`); no `var()` falls back to a hard-coded colour; and the sheets load in the order above.

## Audit

Found by reading every sheet and screen against the code, at the breakpoints in `app/renderer/core/constants/constants.ts`. "Fixed" means fixed in 2.25.0.

| Screen | What was wrong | Status |
|---|---|---|
| Every screen | About 100 spacing, size, radius and layer values were typed as raw pixels in `app.css`, so the same gap had several spellings | Fixed: moved onto the tokens, value for value. A script checked that each one expands to the number it replaced. |
| Every screen | `--accent` and `--red` were used but never defined, so the hard-coded fallbacks (`#6c9d83` and a raw red) drew instead of the sky's colours | Fixed: `--accent` is the XP jade, and the red is `--danger` |
| Branches, Calendar | Fallbacks on tokens the theme does define (`--ink`, `--pn-solid`, `--mp`) could hide a missing theme value | Fixed: fallbacks removed; the token test fails on any colour fallback |
| Branches | `.branch-page` and `.branch-heading` were each written twice, once without `.rm`, with different padding | Fixed: one rule each, scoped to `.rm` |
| Branches | The 260 px minimum on branch cards could push the page wider than a 720 px window | Fixed: the cards' minimum is `min(100%, 260px)`, and the filter row wraps |
| Branches review | The checks list scrolled inside the review sheet, which scrolls too | Fixed: the sheet does the scrolling |
| Toolbar | Between about 900 and 950 px wide, eight tabs could run past the toolbar | Fixed: the tabs wrap onto a second line rather than overflow. Below 900 px they are still a menu. |
| Sheets and dialogs | A row of action buttons didn't wrap, so a long label pushed a button out of a narrow sheet | Fixed: actions wrap |
| Notes | Its loading state was its own markup, unlike every other screen | Fixed: it uses the shared Loading panel, with the folder it is reading as a hint |
| Every state | The shared Failed panel took only a message, so screens with a second way out drew their own | Fixed: Failed takes an optional title, and any extra action sits beside **Try again** |
| Quest details | **Refresh activity** named a list the pane no longer shows | Fixed: the button reads **Refresh details**, and **Refreshing details…** while it runs |
| Branches | `.graph-scroll`, `.branch-diff`, `.merge-log pre`, `.three-way pre` and the wide review sheet are still unscoped (no `.rm`) | Left as is: scoping them changes their specificity, and Branches works today |

## Scrolling

**One scroll for one thing.** Each page is one of two kinds:

- **The page scrolls** (`.main`, `data-scroll="page"`): Branches, Chronicle, Hoard, Library, Settings, the Calendar's month and agenda, and most pages in a narrow window.
- **The page fills the window and its panes scroll beside each other**: a list and its details (`list_detail.tsx`, from 1180 px), the realm's Companion and Developer views, Notes, Tea-cide and Academy.

Nothing that scrolls sits inside something else that scrolls, except what the table below names.

**What stays in view.** The toolbar is above the scroll, not in it. A page's header stays at the top when it holds actions, tools or a way back, and takes no more than 30% of the height (`HEADER_STAYS_UP_TO`); a taller one scrolls away. The board's column names stay under it. In the sidebar only the realms scroll, so Hoard, Library and Settings are always in reach. Filters open over the list, so it doesn't move; Esc or a press outside closes them.

**Low windows.** Under 800 px tall (`HUD_SCROLLS_BELOW`) the XP row scrolls with the page, Mission Control leaves out the dragon's scene, and a header leaves out its line about the page (as it does under 1180 px wide).

**Where you were.** A box marked `data-scroll="<name>"` is put back where it was when its page shows again, for each realm, until the app closes (`use_kept_scrolls.ts`). A name that changes, such as `detail:<id>` or a list's search, starts at the top, and the old name's place is still kept. Mark each new box that scrolls, and wait for its content: it is put back as the content loads, for up to 3 seconds or until the person scrolls.

**More to show.** A long group shows its first few and one button, "Show all 15", that opens the rest in place and folds them again (`show_all.tsx`, `few.ts`). The one that is open always shows, those that need the person come first, and a search or filter shows every match. Folds you can open have one mark, `fold_mark.tsx`. A fold that should outlive its page uses `useKeptState`.

These keep their own scroll on purpose:

| Where | Cap | Why |
|---|---|---|
| Branches graph (`.graph-scroll`) | 400 px until Show all opens it | It only pans sideways, when its lanes are wider than the page |
| Diffs and merge logs | their own height | Long output; the buttons under them stay visible |
| Pickers in Move and Seal (`.picks`) | 180 px | A long realm would push the dialog's buttons out of reach |
| New quest's sagas (`.saga-picks`) | 224 px | The same; a gutter is kept for its scroll bar, so a saga's count and bar are never under it |
| Free space file list (`.space-files`) | 240 px | The same, in its dialog |
| Live terminal output (`.live-terminal`) | 300 px | It streams |
| Guild replies (`.bubble-reply`, `.bench-reply`) | 240 px | A long answer would bury the helper's card |
| The palette list | up to 420 px | It sits over the page |

Notes and Calendar keep their own (version history, canvas picks, the week grid), as their docs describe.

## Window sizes

The window opens at 1280 × 800 and can't go below 720 × 560.

- **1180 px and wider:** sidebar, list and detail side by side.
- **900 to 1179 px:** the detail floats over the list's right edge. The tabs wrap if they run out of room.
- **Below 900 px:** the sidebar folds away behind ☰, the tabs become a **Go to a section** menu, and the detail opens as its own page.
- **Below 1180 px** the top bar is two short rows: the tabs (or ☰ and the menu), one sky button and +, then the HUD in one row of 44 px chips with their words ("25 XP to Lv 3", "38% mana"); GitHub is its mark alone until an account is connected. The sky button opens the dial in a popover; Esc closes it and focus returns to the button. When the HUD's row is under 700 px the XP and mana bars drop and the words stay.
- **Below 1180 px**, a page header's meta line wraps instead of ending in "…". Beside the header's buttons it takes its own line under the title, so its length never moves them.

## States

Every view that waits uses the three panels in `app/renderer/core/widgets/states.tsx`:

- **Loading:** the spinner and one line saying what is being read ("Reading your notes…"), with an optional hint under it.
- **Empty:** a title, one line and the one action that fills it.
- **Failed:** an optional title, what went wrong in plain words, **Try again**, and any other way to put it right beside it.

Notes keeps its own failed panel, which adds a ✕ and **Show in Finder** under the same title, line and actions. The panels are covered by `app/renderer/core/widgets/states.spec.tsx`.

## Buttons and card grids

- **One size for a secondary action in a card.** A row's action, a card's tools and a card's own small action (Show in Finder, Connect GitHub, Fit width, + Child) are `.chip-btn`, 28 px. `.btn`, 36 px, is for a page header's actions, a sheet or dialog's actions, and a card's closing actions beside its primary (Review work, Open terminal). `.chip-btn` is also the chip that filters or toggles.
- **No holes in a card grid.** Two cards side by side on the Hoard stretch to one height, with each card's bar at its foot. Badges fill every row, the last one too, and start at the top so their titles line up. Settings stacks its cards in columns, so a short card never leaves a hole beside a tall one.
- **A menu that opens from a button** (`MenuButton`: the quest in hand's More, the calendar's narrow file tools) opens in the window's top layer as a popover, so no card or scroll box clips it and it never pushes the page sideways. It places itself from the button's measured place: under the button's right edge, lined up with its left edge when that would cross the window's left, over it when there's no room below, and always whole inside the window, so its focused item can always be seen. Its items are 36 px. Keys pressed in it stay in it, so an arrow never picks another row behind it. When a pick takes its button away (Back to the board sends the quest in hand back), focus goes to the details' title, never to the page.
- **Connect GitHub is one sheet.** The HUD's chip and Settings' realm row open it; signing a new account in to `gh` is inside it, and Settings has no accounts card.
- **A locked dragon stage** is a grey dragon in a dashed tile on every sky, rather than the gold dragon faded, which vanished into the day sky's cream cards.
- **The sky dial's marks are drawn,** at one size and line weight, not typed glyphs that depend on a font.

`e2e/card_grids.e2e.ts` checks these at 1440, 1100 and 900 px, and `e2e/plan_board.e2e.ts` checks the calendar's More… at 1440, 1100, 900 and 760 px.

## Toolbar order

Home ⌘1, Plan ⌘2, Quests ⌘3, Designs ⌘4, Branches ⌘5, Notes ⌘6, Chronicle ⌘7, Calendar ⌘8; ⌘9 is free. Mana is part of the Chronicle, and `#/mana` opens it. `#/plan/calendar`, where the Calendar was, opens `#/calendar`. The order is one list, `TAB_ORDER` in `app/shared/tabs.ts`, which the tabs, the palette's Go to and the View menu all number from, so they can't disagree.

## Task activity

The quest pane no longer lists task activity. Queue-tea still records the step a quest is on and its commits, for time tracking (Q01) and for Branches, which shows the step when you review the work.

## Window dragging

The 28 px strip across the top of the window and the toolbar's gaps already dragged the window (2.22.0). In 2.25.0 the HUD's row under the tabs drags too, between and after its chips. Buttons, links, fields, the Notes editor, the terminal and every dialog stay `no-drag`, so they press, select and type as before.

## Visual check on a Mac

Q05.9. Run the app with `npm run dev` in `app/` and drag the window's corner to each size.

Sizes: 720 × 560, 1024 × 768, 1280 × 800, 1440 × 900 and 1920 × 1080. Look at each in the Day and Night skies (the sky dial at the right of the toolbar).

At each size, check:

1. Every toolbar tab shows, in the order above, and ⌘6 opens Notes. Below 900 px the **Go to a section** menu lists the same order.
2. No panel, card or sheet runs past the window's right edge, and no button is cut off. Open **New quest**, a Branches review and the palette (⌘K) to see the sheets.
3. Branches cards fit at 720 px, and its filter row wraps.
4. A quest's details show no **Task activity** list, and **Refresh details** works. Branches still shows the current step in a review.
5. One scroll bar at a time in the quest details and the Branches review, apart from the caps listed under Scrolling.
6. Loading and empty panels look alike on Home, Quests, Designs, Notes, Calendar and the Library, and so does any failed panel you come across.
7. The window drags from the top strip, the toolbar's gaps and the HUD row's empty end. Buttons there still press, and text in Notes and the terminal still selects.
8. Colours that used fallbacks before (Branches accents, the Calendar's dots, red error text) match the sky at night.

The e2e checks that cover this are `pages.e2e.ts`, `shell.e2e.ts`, `branch_workflow.e2e.ts`, `realm_time.e2e.ts` and the `notes*.e2e.ts` files: `npx playwright test e2e/shell.e2e.ts` and so on, in `app/`. `shell.e2e.ts` saves screenshots of the narrow layouts.
