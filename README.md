<p align="center"><img src=".claude-plugin/icon.png" width="160" alt="Queue-tea"></p>

# Queue-tea

A Claude Code mod that keeps one task per working folder, with parallel tasks in separate Git worktrees and the rest in a priority queue. It gives each task its own git branch, starts every task in a fresh conversation, and records the time and effort that went into each one.

## What it does

- **Sorts every message you type.** A short model check decides whether the message continues the current task, is new work, is a quick side question, or can't be told apart. New work is held back, and a band above the prompt asks for its priority (urgent, high, mid, okay, low) and difficulty (light, medium, hard).
- **One task at a time, under a tea cup.** A small animated tea cup sits above the prompt and shows what Queue-tea is doing: idle (z's), brewing (steam), needs you (a blinking !), or done (twinkles), with a line saying what. Click it (in the fullscreen terminal), press its **Menu** button, or type `/queue-tea` for its menu: **Brew now**, **Backlog** (the suggested task marked ★), **Current task**, **History**, **Usage & time**, **Settings** and **Help** (the commands and keys). Keys `1`–`7` pick an entry, `m` goes back to the list, and Esc closes it. Each action has a key (`d` done, `b` back to queue, `s` start…).
- **Back to queue.** The current task can go back in Up next with a handoff note; starting it again goes back to its branch.
- **Features.** A task can be filed under another, one level deep, and the Backlog folds each feature's tasks under it with how far they are ("1/3 done ▰▰▱▱▱"). Name a feature in your message, or set an active one with `/feature <title>`, and new work is offered under it; when it isn't clear, the band asks: a feature, **New feature…**, or **On its own**. Nothing is filed under a feature without your say, and a feature's tasks start like any other: the git check first, one at a time.
- **A branch per task.** Before a task starts, nothing may be uncommitted or unpushed. The task then gets `task/<short-title>`, made from the branch you're on.
- **You commit and push.** Claude's `git commit`, `git push` and anything else that commits are refused. If a commit still appears during a turn, the menu names it and the cup asks for you.
- **Short conversations, so the 5-hour allowance lasts.** Each task starts after `/clear`. Past 100,000 tokens, Claude writes a handoff note (overview, what changed, current state with the last commit and tests run, decisions, next steps) and the task carries on in a fresh conversation. At 90% of the allowance, a handoff note is written so nothing is lost.
- **A record of the work.** Each task's dates, active time per day, messages that were understanding or improving, files read and changed, and lines added and removed are kept in `~/.queue-tea/projects/`. Records from before the rename, in `~/.queue-tie/projects/`, are copied there the first time it starts, and the old folder is left as it was. Each write keeps the record it replaces beside it, so a record that can't be read (a hand edit gone wrong) can go back to that copy from the menu; the broken file is kept too. Finished tasks also get a row in a task log inside the project, at `docs/task_log.md` unless you pick another path.
- **A workspace for each realm.** In the app, Home holds one realm's helpers, a chat, its running quests, its files and real terminals. You pick who answers in the chat: Claude Code, ChatGPT through Codex, a model on your own computer, or no one, which leaves plain commands. With the first two, what you say and what it reads goes to Anthropic or OpenAI. It can plan work, write notes and add calendar events, each on a card that waits for your press. See [Living Realms](docs/living-realms.md).
- **Lessons that have to prove themselves.** In the Academy, opened from Tea-ch in the app, Tea-ch drafts one lesson from something that went wrong and compares answers with and without it. Nothing it learns is used until you approve it, and for now nothing real can be approved. See the [guide](docs/tea-ch-guide.md).
- **Daily Realm work time.** Overlapping work on tasks in the same Realm counts once in that Realm's daily total. Tasks from 1–4 pm and 2–5 pm keep 3 hours each, while the Realm shows 4 hours. Gaps remain excluded. Older minutes without recorded work periods are preserved as recorded. See [daily work time in a Realm](docs/realm-work-time.md).

## Commands

These slash commands are registered in Claude Code. Codex uses the equivalent `$brew`, `$instant`, `$tea`, `$steep`, `$done`, `$feature` and `$queue-tea` skills with Queue-tea’s local MCP server. The six helpers are also available as Codex skills. See [Codex setup, behavior and limits](docs/codex-integration.md).

| Command | Does |
| --- | --- |
| `/queue-tea` | Opens the tea cup's menu with its keys |
| `/done` | Asks whether the current task is done for now |
| `/steep <message>` | Steeps it for later: files the message as a new task, with no check |
| `/brew <request>` | Does it now, outside the queue: no check, no task, same branch and conversation |
| `/instant <request>` | The same as `/brew` |
| `/tea <question>` | Answers or explains, outside the queue: no check, no task, no files changed |
| `/feature [<title> \| off]` | Shows, sets or clears the active feature new tasks are offered under |

`/brew` (or **Brew now** in the menu) is for work you want right away without filing it, such as `/brew get the dev server running and tell me its URL`. The current task stays current, and its branch and conversation stay as they are. Claude is told to do the work and check that it worked, not just describe it. The commit and push guard still applies. Time spent goes to the project, as with a quick question. A fresh conversation that is due waits until the next turn, so the answer stays on screen. Words that start with `/` are not sent, since Claude Code would run them as a command: put a word before the `/`. A request that doesn't reach Claude is not lost: a toast says so, and it goes back in the prompt box if you haven't typed there since.

## Helpers

Six subagents come with Queue-tea, each with a job, the skills for it and a logo of its own: a piece of tea-ware with a face, arms, legs and an outfit from its job, such as Tea-DD's flask in a lab coat. Ask for one by name ("have Commit Chai-n write the commits") or @-mention it. In the workspace app you can also give a helper an order beside the realm's chat and watch it work ([app/README.md](app/README.md)); Tea-cide's menu opens its audit workspace instead.

| | Helper | Its job | Skills it starts with |
| --- | --- | --- | --- |
| <img src=".claude-plugin/helpers/commit-chai-n.svg" width="72" alt="Commit Chai-n"> | **Commit Chai-n** (`queue-tea:commit-chai-n`) | Branch names, splitting work into commits and writing their messages, pull requests, and planning pushes, merges and pulls. It hands you the commands that commit, push or merge, ready to paste into a terminal with no leading `!`, and never runs them. Merge conflicts go to Tea-Concile | `git-workflow-and-versioning` |
| <img src=".claude-plugin/helpers/mocha-mockup.svg" width="72" alt="Mocha Mockup"> | **Mocha Mockup** (`queue-tea:mocha-mockup`) | The design stage, before code: options and trade-offs, screens and their states, keys, interfaces and data, acceptance criteria | `spec-driven-development`, `api-and-interface-design`, `frontend-ui-engineering`, `frontend-design` |
| <img src=".claude-plugin/helpers/chai-pter.svg" width="72" alt="Chai-pter"> | **Chai-pter** (`queue-tea:chai-pter`) | Writing docs and keeping them true to the code, in plain writing that reads as a person wrote it. Uses `write-like-a-human`'s word and pattern lists when that skill is in `~/.claude/skills` | `documentation-and-adrs` |
| <img src=".claude-plugin/helpers/tea-dd.svg" width="72" alt="Tea-DD"> | **Tea-DD** (`queue-tea:tea-dd`) | Tests for every feature and fix, in the project's own style; for a bug, the failing test first. It runs them and reports the results | `test-driven-development`, `verification-before-completion` |
| <img src=".claude-plugin/helpers/tea-concile.svg" width="72" alt="Tea-Concile"> | **Tea-Concile** (`queue-tea:tea-concile`) | A merge that stopped on conflicts: it reads what both quests were for, keeps both where they fit, stages the result and leaves you each choice the quests made differently, marked on its file in Branches. It never commits | `tea-concile` |
| <img src=".claude-plugin/helpers/tea-cide.svg" width="72" alt="Tea-cide"> | **Tea-cide** (`queue-tea:tea-cide`) | Design and decision audits on screenshots of your app: what's wrong for the person using it, why that matters and what should change. Each is a finding you approve, reject, defer, dismiss or send back for a closer look, and the approved ones go to BrewQuest as a note. It runs with read-only tools and never edits, runs or files anything. Its workspace opens from its menu in the app ([docs/tea-cide.md](docs/tea-cide.md)) | None |

A seventh, **BrewQuest** (`queue-tea:brewquest`), isn't one to ask for. The workspace app's Notes page runs it on a note to draft quests for you to review, with read-only tools; nothing is filed until you press **File** ([docs/brewquest.md](docs/brewquest.md)). It also answers in each realm's chat.

Queue-tea brings one skill of its own, **Tea-concile** (`queue-tea:tea-concile`), the procedure Tea-Concile follows. Branches in the app shows Tea-Concile beside a prepared merge with conflicts: press it or drag it onto the merge. Review work also says which files a merge would conflict in before you prepare it. Tea-Concile works only in that merge's folder, reads what each quest was for, keeps the higher version number, keeps both sides' rows in logs and lists, regenerates lockfiles and generated files, and combines code so both changes survive. Where the two quests really disagree, it leaves the file to you with its recommendation, shown on that file, and any resolution can go back to its conflict with **Put the conflict back** until you merge. For a merge you ran yourself, ask for Tea-Concile by name. It never commits. See [docs/tea-concile.md](docs/tea-concile.md). The other skills come from the agent-skills, superpowers and frontend-design plugins; a helper without one of them installed starts without it. Each helper's shell commands go through the same commit and push guard as Claude's.

A new quest has the four quest helpers on, and its test profile picks which of them run: a Quick change (a label, a text or an order) goes implement, Quick checks, review with none of them, Standard leaves out Mocha Mockup and Commit Chai-n, and Release leaves out Mocha Mockup. Turn a helper's chip off in the quest's pane to keep it out, or name it in your message to run it anyway. Each helper ends its report with what it found and recommends, and before you're asked whether the quest is done, Claude says which recommendations it carried out. When each helper runs, what it is told, what happens when one fails and what Queue-tea records about their runs are in [Helper policies](docs/helper-policies.md).

## Settings

Change these in `/config`.

| Setting | Default |
| --- | --- |
| Idle gap that stops the clock | 15 minutes |
| Conversation size that starts a fresh one | 100,000 tokens |
| Allowance use that writes a handoff note | 90% |
| Message check time limit | 10 seconds |

## Install

At the prompt of a terminal session:

```
/plugin marketplace add whoseunassailable/queue-tea
/plugin install queue-tea@queue-tea
```

Pick the user scope so it loads in every project.

To work on it, install from your clone instead, so an edit reaches a session on `/reload-plugins`:

```
/plugin marketplace add <path to your clone>
/plugin install queue-tea@queue-tea
```

## Develop

Claude Code normally generates the ignored `.claude-plugin/types` directory when it loads the mod.
If a fresh worktree lacks those files, run `node tools/setup_plugin_types.mjs` from its root.
The command uses the installed Claude Code version's local plugin-authoring bundle.
If the bundle isn't cached, pass the matching declaration file from an existing worktree
as the only argument, for example `node tools/setup_plugin_types.mjs "../other/.claude-plugin/types/claude-code/index.d.ts"`.
It leaves existing files alone. After a CLI upgrade, load the mod again to refresh generated types.

```
claude plugin test .
npx -y -p typescript@5.9 tsc -p .
claude plugin validate .
node tools/check_layers.mjs
```

The design is in [docs/spec.md](docs/spec.md), the code's shape in [docs/architecture.md](docs/architecture.md) and the build plan in [docs/plan.md](docs/plan.md).

For dependency setup in the app's isolated merge checks, see [Merge-check dependency setup](docs/merge-check-dependencies.md).

For capturing ideas, finding notes and filing a saga in the workspace app,
see the [Notes user guide](docs/notes-user-guide.md).

For Tea-ch and its Academy, see the [Tea-ch guide](docs/tea-ch-guide.md).

## License

MIT. See [LICENSE](LICENSE).
