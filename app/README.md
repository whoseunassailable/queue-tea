# Queue-tea, the workspace app

Every project's queue, in a window beside Claude Code. It's Electron with a Preact window, and it runs the mod's own rules over Node. The spec is [docs/workspace-app.md](../docs/workspace-app.md), the design [docs/workspace-app-design.md](../docs/workspace-app-design.md), and the plans [docs/plan-workspace-app.md](../docs/plan-workspace-app.md) and [docs/plan-workspace-app-2.md](../docs/plan-workspace-app-2.md).

Today the window has every screen: Home, Plan, Quests, Designs, Branches, Notes, Chronicle (with mana and time), Calendar, the Hoard, Tea-ch's Academy, Tea-cide's audit workspace, the Library and Settings, for every project in `~/.queue-tea`, with first run, the failed record, the ⌘K palette, the menu bar and the narrow window. It has every edit: priority, New quest, chapters, Seal…, Part of…, Play next, Remove, Undo, and a quest's title, difficulty, description (images and PDFs too) and criteria. **These edits change your real records**, through the same lock, `.bak` copy and atomic replace as the mod, so a session writing at the same moment can't lose a change.

Designs (⌘3) shows a realm's design versions from `docs/designs/` in its own folder, with an editor that saves as you go, a comments box on every design, and **Next version…**, which files the open comments as a quest for Claude to draft the next version from. These are your real files too, written whole and one at a time. The format is in [docs/design-tab.md](../docs/design-tab.md).

On Home each helper but Tea-cide takes an order. Pick a realm in the sidebar, choose **Give it an order** in a helper's **⋯** menu and press **Send**: the app runs Claude Code in the background as that helper, in the worktree of the quest under way or else the realm's folder. The line under the helper's name shows each step, the answer comes in the chat, and **Stop** ends it. Each helper takes one order at a time, and the five can work at once. Tea-Concile is also sent from a merge with conflicts in Branches ([docs/tea-concile.md](../docs/tea-concile.md)). It needs `claude` installed and signed in, with the queue-tea plugin. The answer stays in the chat, also after the app quits.

Tea-ch's **⋯** menu opens its Academy, which works from evidence you pick and takes no orders. See [docs/tea-ch-guide.md](../docs/tea-ch-guide.md).

Tea-cide's **⋯** menu opens its audit workspace instead of taking an order. Add screenshots of the realm's app: drop or pick PNG, JPEG, GIF or WebP files, paste one with ⌘V, or press **View ▸ Capture screen for Tea-cide** (⌥⌘T) on any page to capture this window. Pick **Quick audit** or **Design critique**, say what to look at, pick the perspectives and press **Start** (⌘↩). Claude Code runs Tea-cide in the realm's folder with read-only tools for 10 minutes at most, and **Stop** ends it. Decide each finding with **Approve**, **Reject**, **Defer**, **Dismiss** or **Investigate further** (A, R, D, X, I; U undoes; ↑↓ moves). Then **Send N approved to BrewQuest** writes one note and opens BrewQuest's review on it. Audits live in `~/.queue-tea/teacide/<realm key>.json`, the last 30 per realm, and their screenshots in the realm's notes. See [docs/tea-cide.md](../docs/tea-cide.md).

**Start in Codex** and **Continue in Codex** prepare Queue-tea’s Codex skills and local MCP server before opening the terminal. Codex gets the same command workflows through `$brew`, `$instant`, `$tea`, `$steep`, `$done`, `$feature` and `$queue-tea`, plus the helper skills, with Tea-Concile and its skill as one. Available companion skills are linked from the local Claude installation. Bare Claude slash commands and its interactive tea-cup menu are not registered in Codex. Existing sessions need a new launch to pick up the server configuration. See [Codex setup and limits](../docs/codex-integration.md).

It also runs a quest from end to end: Start through the git check, onto the quest's branch, and over to Claude Code; Judgement; Finish quest with the task log row and the victory; Back to the board; and sealing the active quest. Start creates a branch in its own checkout; Finish updates the task record and log. From Branches, you can review pending files, approve a selected-file commit, resolve a prepared merge, run its checks, approve integration, and separately approve a push. The general agent interface still refuses commits, merges, pushes and pulls.

A quest's details no longer list its task activity. Queue-tea still records the step a quest is on, and Branches shows it when you review the work: the step under way ("Now: Running checks · npm test"), or the last one it finished. A step is a branch created or switched to, a file read, edited or written, a command or a check. A connected Claude Code session records each tool call when it starts and returns. The local Codex adapter reads native command, file-change and background-result events, including commands nested in exec batches and resumed older sessions. Steps follow record changes automatically; Codex panes refresh every second and read appended log bytes incrementally. **Refresh details** in a quest's details reads them again and keeps the last result visible if the read fails.

Only that one step is kept, with no command or test output and no list of earlier steps, so a long quest doesn't grow its record. An older record that still holds a step log loses it the next time it is saved. Up to 20 commits since the task's starting commit are read for tracking. Commit messages and containing remote branches come from local Git history; a branch such as `origin/main` is labelled as local tracking data, not live verification of a push. Arbitrary external terminals are outside what Queue-tea records. Git operations and checks started from Queue-tea stream output before they finish. A step with no completion result stays marked **Awaiting result**, including when its session has stopped.

A realm can name its GitHub account, from the HUD, Settings, or when it's added. The accounts are the ones `gh` knows, and adding one runs `gh`'s own sign-in: the app holds no tokens, and it needs `brew install gh`. Connecting names the account for you to see; it doesn't change how git pushes. The Library keeps your books in `~/.queue-tea/library.json`, apart from every project.

With a session open, the app asks it through the record. With none, it opens a terminal running `claude`. Until the mod's half is merged and running, a session won't act on what the app asks, so the app shows it waiting.

## Run it

Every command runs from this folder.

```sh
npm install
npx --no install-electron    # Electron 45 fetches its binary here, not during install
npm run dev
```

## Install it

```sh
npm run install-app   # builds, then copies Queue-tea.app to /Applications
```

The app can stay open. The build is signed ad hoc, so the first time macOS may ask you to confirm opening it. `npm run package` only builds, into `dist/`, and `npm run package:stage` builds a stage app that installs beside it. Install command line tool… in the app's menu then gives you `queue-tea open [path]`.

`npm run install-app` works only from a clean checkout of `main`. A commit installs nothing. A successful push to `main` (from **Push to origin/main** or `node tools/push.mjs`) builds and installs exactly that commit. It reuses `app/node_modules` from a checkout with the same `package-lock.json` and never runs `npm ci`. Progress shows under **Settings** in the sidebar, and the output is in `~/Library/Logs/Queue-tea/refresh.log`. An open app moves to the new version by itself: it waits until you're in another app with no dialog open, no text field in use and nothing being saved and no helper at work, then restarts behind what you're using, on the same screen and in the same place. A new major version (2.0.0, 3.0.0) asks first if you're using the window, with Restart now and Later. Sessions in Terminal keep running through a restart. About Queue-tea in the app's menu shows which version you have.

## Check it

```sh
npm test            # unit and component tests, *.spec.ts(x)
npm run typecheck   # also fails if the app reaches anything that imports claude-code
npm run e2e         # builds, then drives the real app on a temporary HOME
npm run e2e:packaged  # the same, on the built apps themselves
npm run test:codex  # after build: real stdio MCP client/server and isolated skill setup
```

`npm test` is also what an update runs, in the background while you work, so it keeps to half the Mac's cores (`maxWorkers` in `vitest.config.ts`; the limits are in `tools/test_limits.ts`). With every core but one, as Vitest does by default, an update on an 8-core MacBook Air timed out tests that take seconds on their own. Pass `--maxWorkers=N` to choose for one run. The specs that time how fast something runs, `*_performance.spec.ts`, form the **speed budgets** project: they start only once every other file has finished, so a budget measures the code and not the other tests. They still fail the run, and the update, when the code gets slower.

Keep the Mac awake for the end-to-end run, with `caffeinate -dimsu npm run e2e`: a sleeping display stops the window painting, and the failures look like the app's.

To look at the skies, set `QUEUE_TEA_SHOTS` to a folder before `npm run e2e`. Set `QUEUE_TEA_REAL_COPY` to a folder of record copies to see those too.

## Flavors

`QUEUE_TEA_FLAVOR` is `dev`, `stage` or `prod`. An unpackaged app is `dev` and a packaged one `prod`. Each has its own app id, settings and log folder, and only `dev` logs anything below a warning.


### Branch review and merge

Branches shows actual local commit ancestry and each quest's current step. Open **Review work** to inspect changes, commit selected files, prepare an isolated merge, resolve text conflicts, and explicitly approve applying the result. Configured npm test, typecheck, lint, validate and build scripts can run against the prepared result, with live output and cancellation. Results record the prepared Git tree; failed, cancelled or stale checks block merging until a passing retry. The review's **Checks** tab lists the latest run of each of these checks, or says that none were observed; an agent's own command output isn't kept. Compatible installed dependencies are reused in the isolated folder without installing software. Publishing has its own remote check and Push button. No remote access happens while browsing or merging locally. Completed operations and command output are retained in `~/.queue-tea/integrations/` for restart recovery.

The branch workflow integration tests are opt-in because they create disposable commits, merges, and a local-only push: `QUEUE_TEA_GIT_TESTS=1 npm test -- main/features/branches/api/branch_integration.spec.ts`. Ordinary test runs skip that suite. The read-only branch UI test inspects local history. `branch_workflow.e2e.ts` drives the complete start → observed work → commit → checks → merge → push flow in disposable repositories with a local bare remote.

Production updates require a clean integration-branch build with source provenance containing the installed app's history. Feature commits no longer replace `/Applications/Queue-tea.app`. Installations retain the prior bundle for recovery. See [the workflow design](../docs/branch-workflow.md) for legacy-app adoption and limitations.
