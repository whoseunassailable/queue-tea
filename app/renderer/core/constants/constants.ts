// How long Home waits after the last pick or fold before it saves them.
export const HOME_SAVE_MS = 400
export const HOME_BADGES = 4

// How often the sky looks at the clock. Hours are all it needs.
export const SKY_CHECK_MS = 60_000

// The ✓ on a saved chip, and how long a toast stays with and without an action.
export const SAVED_MS = 1_200
export const TOAST_MS = 4_000
export const TOAST_ACTION_MS = 6_000
export const TOASTS_SHOWN = 3

// How long, after a dialog closes with nothing to give focus back to, focus
// that falls to nothing still goes to the heading of the page that draws.
export const FOCUS_SETTLE_MS = 1_000
export const UNDO_DEPTH = 20

// How long the dragon enjoys a pat.
export const PET_MS = 1_400

// Mana bar width and the dragon's size at each stage, against the hatchling.
export const STAGE_SCALE = { hatchling: 1, young: 1.08, adult: 1.16, elder: 1.24 } as const

// The level each stage grows out of.
export const GROWS_AT = { egg: 2, hatchling: 5, young: 10, adult: 20, elder: null } as const

// The files a git hold lists before +N more.
export const HOLD_FILES_SHOWN = 7

// Where the task log goes unless someone says otherwise.
export const DEFAULT_LOG_PATH = 'docs/task_log.md'

// What each difficulty is worth, for the Finish sheet to offer. Main works out
// what was really earned.
export const XP_BY_DIFFICULTY = { light: 10, medium: 25, hard: 50 } as const

// The widths the window changes shape at (section 3 of the design).
export const DETAIL_FLOATS_BELOW = 1_180
export const DETAIL_IS_PAGE_BELOW = 900
// The eight tabs no longer fit beside the realms: one menu stands for them.
export const TABS_ARE_A_MENU_BELOW = 1_000
// A realm's three columns need more room than one page beside its detail.
export const REALM_IS_ONE_COLUMN_BELOW = 1_080
// Below this the sky dial folds into one button, so the tabs, the sky and +
// keep to one row. The HUD's own row gets short at 1180 (app.css).
export const SKY_IS_A_BUTTON_BELOW = 1_320
// A window lower than this has the HUD's row scroll with the page, so the
// tabs and the page's own header don't take half of it between them.
export const HUD_SCROLLS_BELOW = 800
// The most of the page's height its header may take and still stay in view.
export const HEADER_STAYS_UP_TO = 0.3
// From this width the + at the top right has room for its words.
export const NEW_QUEST_IS_WORDED_FROM = 1_400
// The sky dial's popover, which its button names as what it opens.
export const SKY_POPOVER_ID = 'sky-popover'

// The keys of ⇧⌘N, Ctrl+Shift+N on Windows, which makes a new note on any screen, for aria-keyshortcuts.
export const NEW_NOTE_SHORTCUT = { mac: 'Shift+Meta+N', windows: 'Control+Shift+N' }

// How often the active quest's pane measures its lines again.
export const LINES_REFRESH_MS = 30_000

// Codex appends session events independently of Queue-tea record changes.
export const ACTIVITY_REFRESH_MS = 1_000

// The Designs editor: how long after the last change it saves, how far zoom
// goes, the drag that counts as a move, and how far arrows nudge.
export const AUTOSAVE_MS = 600
export const ZOOM_RANGE = { low: 0.1, high: 8 } as const
export const DRAG_SLOP_PX = 3
export const NUDGE_PX = { small: 1, big: 10 } as const
// The width a card's thumbnail fits into.
export const THUMB_BOX = { width: 220, height: 300 } as const

// How often the update button asks whether a new version is ready.
export const UPDATE_POLL_MS = 2_000

// How long a note waits after typing stops before it saves itself.
export const NOTE_AUTOSAVE_MS = 800
// Bound the list's rendered rows, including when every folder is folded.
export const NOTE_LIST_PAGE_SIZE = 100
export const NOTE_BREW_DRAG_TYPE = 'application/x-queue-tea-brewquest'
// How long BrewQuest's teapot shows a reaction before it settles back.
export const BREW_REACTION_MS = { success: 2_400, confused: 2_000, error: 4_000 } as const
// How many notes the [[ link picker offers at once.
export const NOTE_PICKER_ROWS = 8
// How many notes the ⌘K palette lists, and how long a matching line it shows.
export const PALETTE_NOTE_ROWS = 5
export const PALETTE_SNIPPET = 60
// Rows of the 8 kept for quests, when that many match.
export const NOTE_PICKER_QUEST_ROWS = 3
// The note graph's layout: how far apart linked notes sit, how hard notes push
// apart and how gently all of them are drawn to the middle. A layout that has
// most of its points kept starts warm, so it settles quickly and doesn't jump.
// 150 steps and a looser Barnes-Hut (theta 1.2) lay out 5,000 notes in about
// 1.4 s cold and 1 s warm; d3's own 300 steps and 0.9 took 4.7 s.
export const GRAPH_LINK_DISTANCE = 60
export const GRAPH_CHARGE = -120
export const GRAPH_GRAVITY = 0.04
export const GRAPH_TICKS = 150
export const GRAPH_THETA = 1.2
export const GRAPH_WARM_ALPHA = 0.1
// How many layout steps pass between two progress reports.
export const GRAPH_PROGRESS_TICKS = 20
// The note graph on screen: the wait before its spinner shows, the zoom at
// which every title shows on the whole realm, how near a click must land on a
// node, how long a title may be, the zoom range, and how far the mouse moves
// before a press is a pan and not a click.
export const GRAPH_SPINNER_MS = 150
export const GRAPH_LABEL_ZOOM = 1.5
export const GRAPH_HIT_PX = 10
export const GRAPH_LABEL_CHARS = 40
export const GRAPH_ZOOM_MIN = 0.05
export const GRAPH_ZOOM_MAX = 4
export const GRAPH_DRAG_PX = 3
// The room Fit leaves around the graph, in pixels.
export const GRAPH_FIT_PX = 40

// The canvas: the zoom range, how far a press moves before it drags, how far
// an arrow key moves or resizes a card (Shift: four times that), the smallest
// card, the room Fit leaves, how far a new card steps aside from one already
// there, how far a line bows out of a card's side at most, how much of a
// note's text its card shows, and each new card's size.
export const CANVAS_ZOOM_MIN = 0.1
export const CANVAS_ZOOM_MAX = 2
export const CANVAS_DRAG_PX = 3
export const CANVAS_STEP_PX = 20
export const CANVAS_MIN_SIZE = { width: 120, height: 60 } as const
export const CANVAS_FIT_PX = 40
export const CANVAS_CASCADE_PX = 30
export const CANVAS_CURVE_PX = 120
export const CANVAS_EXCERPT = 240
export const CANVAS_CARD_SIZE = { note: { width: 280, height: 160 }, quest: { width: 280, height: 100 }, link: { width: 300, height: 140 }, file: { width: 300, height: 240 } } as const

// The calendar: how tall an hour is in the week grid, the hour it opens
// scrolled to, how many items a month's day shows before "+N more", and how
// often the now line and today move.
export const CALENDAR_HOUR_PX = 44
export const CALENDAR_OPEN_HOUR = 8
// How far above that hour's line the week opens, so its label (centred on the
// line) shows whole.
export const CALENDAR_OPEN_LEAD_PX = 12
// The week's grid fills the window to its bottom edge, but never shows fewer
// hours than this.
export const CALENDAR_WEEK_MIN_HOURS = 6
export const CALENDAR_MONTH_ITEMS = 3
// The most dots a narrow month's day draws; the count beside them says the rest.
export const CALENDAR_MONTH_DOTS = 3
// Below this width the Calendar folds Import and Export into More…, its
// clock line into a button, and its month's chips into dots. A week's range,
// "30 Nov – 6 Dec 2026", needs the most room in the tools row.
export const CALENDAR_FOLDS_BELOW = 1_280
export const CALENDAR_CLOCK_MS = 60_000
// Events an import's preview lists by name; the rest are counted.
export const CALENDAR_IMPORT_ROWS = 100
// A MenuButton's menu: the gap between it and its button, and the least room
// it keeps from the window's edges (the sheet's max-width and max-height match).
export const MENU_GAP_PX = 6
export const MENU_EDGE_PX = 8
