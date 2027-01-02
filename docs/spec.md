# Queue-tea: design

A Claude Code mod that keeps one task per working folder, with parallel tasks in separate Git worktrees and the rest in a priority queue, makes each task's git branch, starts every task in a fresh conversation, and records the time and effort that went into each one.

- **Date:** 2026-10-20
- **State:** built; installed at the user scope from this folder on 2026-10-20. The panel redesign and the features from ChatGPT's review (Back to queue, the fuller handoff note, the "Claude checked" line, the commit warning) were added the same day
- **Next:** make this folder a git repository (Rohan makes the first commit)
- **Later, as its own project:** the weekly board, which reads what Queue-tea records (see [What the board will need](#what-the-board-will-need))

## Why

Rohan works on several projects with Claude Code and wants to:

- remember which tasks are waiting, in which order, without keeping notes
- see what was finished and when
- keep each task on its own branch, committed and pushed by Rohan alone
- keep conversations short, so the 5-hour usage allowance lasts

## Not included

- Switching to another task before the current one is done. An urgent task waits at the front of the queue.
- Reopening a finished task. Coming back to it files a new task.
- Time spent outside Claude Code, such as in the editor. The mod cannot see it. Codex is the one exception: its time is read from its own log (see [Time](#time)).
- The weekly board. It is a separate project with its own spec.

## Words used here

| Word | Means |
| --- | --- |
| Project | One git repository, taken at its top folder. A repository with an app, a server and a website in separate folders is one project. A folder that is not a git repository is a project too, without branches |
| Task | One piece of work: a feature, a fix, a clean-up |
| Current task | The task being worked on in a folder. A project can have several, one per worktree |
| Codex | OpenAI's Codex CLI, which the workspace app can put on the current task in place of Claude Code. See [Codex in place of Claude Code](#codex-in-place-of-claude-code) |
| Feature | A task with other tasks filed under it, one level deep. It is a task like any other: it waits in the queue, starts and finishes the same way |
| Active feature | The feature Rohan says he is working within; new work is offered under it, never filed under it without his say |
| Queue | The project's waiting tasks, in priority order |
| Handoff note | What a fresh conversation needs to carry on a task, under five headings: Overview, What changed, Current state (branch, last commit, what is uncommitted, tests run), Decisions, Next steps |
| Record | The file on the Mac that holds a project's tasks, time and effort |
| Docs log | The table of finished tasks written into the project itself |

## The pieces

Each piece has one job, and only it touches its own data.

| Piece | Its job |
| --- | --- |
| Record | Reads and writes the project's record file. Nothing else touches the file |
| Message check | Before each typed message reaches Claude: same task, new task, quick question, command or can't tell; understanding or improving; for a new task, a title and a difficulty guess |
| Task flow | The queue order; starting and finishing tasks; the git check and the branch; the handoff note and the fresh conversation |
| Display | The tea cup in the band above the prompt, its menu, the status line, the commands |
| Git guard | Refuses every command of Claude's that commits or pushes |
| Docs log | Adds a finished task's row to the project's docs log |
| Helpers | Six subagents in `agents/`: four that a task can hand work to (git, design, docs and tests), one that reconciles a merge, and one that audits screenshots for design problems. See [Helpers](#helpers) |

## Priority and difficulty

- **Priority:** urgent, high, mid, okay, low, in that order.
- **Difficulty:** light, medium, hard. A task has two: the one expected when it is filed (guessed by the message check, changeable), and the one it turned out to be (picked when it is done).
- **Queue order:** priority first, then oldest first within a priority.

## A task's life

A task is **queued**, then **current**, then **done**. A queued task can also be **removed**, and a current one put **back in the queue**.

### Filing a task

A message the check judges new is held back: Claude never sees it. The band above the prompt shows the title, the priority buttons and the difficulty with the guess picked. **Save** queues it and a toast says "Queued: <title> (high)". **Same task** sends the message to Claude after all. **Cancel** drops it: it is neither sent nor filed, and it goes back in the prompt box when nothing has been typed there since.

A held message is counted (understanding or improving) and its time goes to the current task only once **Same task** sends it.

When nothing is current, the saved task starts straight away.

When a task that isn't removed looks like the same work, the band says so in the warning colour, under the title. Two titles look alike when most of their words match, once filler words ("the", "add", "please") and plurals are set aside; the closest wins, and on a tie the current task, then a queued one, then a done one. For a queued task it reads "Already waiting: "<title>". Add this message to it, or Save it as a task of its own." with **Add to it**, which adds the message to that task's filed messages (once) and closes the band with a toast, "Added to: <title>". For the current task it reads "Looks like the task under way: "<title>". Same task sends it there." For a done task it reads "Looks done already: "<title>", finished <day>. Save only if this is more work." **Save** still files a task of its own in every case. When the queued task started in the meantime, **Add to it** adds nothing and the band says so.

When there are features to offer (the active feature, the current task or its feature, other features with open tasks), the band also asks what the task is **Part of**: **On its own**, one of them, or **New feature…**, which takes a name and files the feature with the task under it. One is picked beforehand when the message names a feature (its whole title, or its id), or when the message check says it is part of one. When the check can't tell, two features are named, or a feature is active and nothing says the task belongs to it, nothing is picked and **Save** waits until Rohan picks. The check is also shown the five newest open tasks on their own, so a broad task with nothing under it yet ("Fix the documentation") can take its first piece: when the check says the message is part of one, that task is offered and picked, and becomes a feature once the task is saved; when it can't tell, they are offered too. See [Features](#features).

### Starting a task

This happens when nothing is current and a task is filed, or when Rohan picks the next task from the menu.

1. **Git check.** Nothing may be uncommitted and the branch must have no commits that haven't been pushed. A branch that has never been pushed counts as not pushed when it has commits no remote branch has, and a repository with no remote always does. A branch that has never been pushed but whose commits are all on a remote already, such as a task branch just made from a pushed one, has nothing to push and passes. When the check fails, the menu says what is left ("3 files not committed · 2 commits not pushed") with **Check again**, and the task waits. The mod never commits or pushes.
2. **Branch.** It makes `task/<short-title>` from the branch checked out now (the last task's branch) and switches to it. The short title is up to four meaningful words of the title, in order, at most 30 characters, without links, hosts, port numbers, filler words ("the", "of", "please") and punctuation: "Feature parity audit of the menu against the engine" gives `task/feature-parity-audit-menu`. The task keeps its whole title. A taken name gets `-2`, `-3` and so on, the lowest free one. A branch made before the short names keeps its name. It notes the commit the task started from. A task that was put back in the queue switches to its own branch instead, and keeps its start commit and start date.
3. **Fresh conversation.** It clears the conversation (`/clear`) and sends the first message: the task's title, its description and criteria, and the messages filed with it. A link in the description to a file Queue-tea saved becomes that file's absolute path, and a line after the description asks Claude to look at each file before it starts ([Files in a quest's description](workspace-app.md#files-in-a-quests-description)).

### Finishing a task

1. Claude tells the mod when a reply looks like it finished what the task asked (see [Telling the mod a task looks done](#telling-the-mod-a-task-looks-done)). The menu asks "Is <task> done for now?" with **Yes** and **Not yet**. `/done` asks the same at any time.
2. After **Yes**, the band asks for the difficulty it turned out to be, with the expected one picked.
3. The mod measures the change in git, writes the task to the record and adds its row to the docs log. The docs log row is an uncommitted change, so it goes into the commit Rohan makes next.
4. The menu shows the whole queue with each task's priority and difficulty, the top row marked as the suggestion. Rohan presses a task and **Start**, which runs [Starting a task](#starting-a-task) from the git check.

### Features

A task can be filed under another, its feature (`parentIds` in the record). One level deep: a task with tasks under it is part of none, and a task under a feature has none under it. Records written before features read as every task on its own.

A task can be part of several features at once, for logic two features share (the same change for Users and for Admins). Its row stands under the first of them; each other one shows a dim line in its place ("↔ Check the password · listed under Users") and counts it in its progress, so it is done once and done for both. Its criteria can be one set for every feature, or a set for each (`criteriaByParent`), and the first message and the brief give each feature's set under "Acceptance criteria as part of <feature>:". Several features are picked in the app ([Several sagas](workspace-app.md#several-sagas)); the menu's **Part of…** picks one. A record written before this keeps loading: its single `parentId` reads as a list of one.

- **Active feature.** `/feature <title>` (or the task's id) makes an open task on its own the active feature; `/feature` says which it is, `/feature off` clears it. **Active feature** on a backlog row or the current task does the same, and pressed again clears it; **Clear** beside the backlog's "◆ Active feature" line too. It is kept in the record, so it outlasts a restart, and it is cleared only by Rohan or when its task is removed.
- **Filing.** See [Filing a task](#filing-a-task). The active feature is offered first, but a task is never filed under it without a sign or Rohan's pick. Filing a task under a feature changes nothing about the current task, its branch or the conversation. With nothing current, the task filed starts, never a new feature filed with it.
- **Moving.** **Part of…** on a backlog row or the current task lists the features the task can go under, **On its own** when it is under one, and **Cancel**. A pick makes it part of that feature only; a task part of several says so ("Now part of Users and Admins."). A move that would nest deeper than one level is refused, saying why. A feature it leaves keeps its criteria set, in case it comes back.
- **Starting.** A task under a feature starts like any other: the git check first, and only while nothing else is current. Between tasks of the same priority, a feature's own tasks come before the feature.
- **Removing** a feature leaves its tasks on their own; if it was the active feature, none is.
- **`/brew`** files nothing, feature or not.

### Putting a task back

**Back to queue** in the menu puts the current task back in Up next. The mod first asks Claude for a handoff note and saves it with the task; then the task is queued again with its branch, start commit, time and priority kept, and the menu asks for the next task. When the note can't be written, the task is still put back and the menu says so. Starting it later runs the git check, switches to its branch, and sends the first message with the note.

### Coming back later

A session that opens in a project with a current task shows that task in the menu with **Continue**, above it a card of the note it carries on from: the checkpoint Claude wrote, or a plain handoff note when that is newer or the only one. Continue sends the first message from that note and the task's messages. When the checked-out branch is not the task's branch, the menu says so and offers **Switch**. Switch works only when nothing is uncommitted; otherwise the menu says what is uncommitted and leaves it to Rohan.

### Parallel quests and branches

The app's **Quests** page can start another quest while others are in progress. Each new app start creates a branch from `main` (or `master`, then the current branch when neither exists) and a separate folder at `~/.queue-tea/worktrees/<project key>/<branch name without task/>`. The original checkout, including uncommitted changes, stays as it was. A task put back keeps its branch and folder and resumes there. Existing tasks with no saved worktree stay in the original checkout. Non-Git projects still allow one current task in their folder.

**Branches**, beside Quests, shows quest branches attached to their saved base, their status, Claude Code or Codex, their folder and their saga. Open a quest title for its details, a saga for its board entry, or the terminal button to return to that quest. Home and Quests show every current task separately. Buttons always address the selected task. Terminal and iTerm2 windows opened by the app carry their folder as a title so the app can find them again. On Windows both choices open a Windows PowerShell window titled with the folder's path, and Claude Code and Codex are started so they leave that title alone ([Terminals](workspace-app.md#terminals)). VS Code opens the selected folder and copies the launch command when needed.

**Merge instructions** checks the local branch, both working folders, ancestry and merge conflicts. Claude never commits, pushes or merges; Rohan does, from a terminal or with the app's Branches page, which commits, merges and pushes only when he presses the button ([branch-workflow.md](branch-workflow.md)). When a merge completes on the Branches page, Queue-tea deletes build folders without asking, in the merged task's own folder and in every other finished task's folder whose branch is already merged into its base. A task put back keeps its build folders for when it resumes. It skips a folder someone is working in: the task is current, another current task uses the folder, or a Claude Code session working there, directly or through a symlink, wrote its heartbeat in the last 90 seconds. A task is usually still current when its own merge completes, so its folder is cleared at the next merge after it finishes, or from **Free space** once it is finished. The build folders are `node_modules`, `build`, `.dart_tool`, `dist`, `.gradle`, `Pods`, `.next` and `target`, at any depth, and only those git lists as ignored (`git ls-files --others --ignored --directory`, checked again with `git check-ignore`), so a tracked folder, a folder holding tracked files and a symlink stay. It never runs `git clean -X`, which would delete `.env` files too. While an app update is running (its state in `~/Library/Logs/Queue-tea/state.json`, or `%LOCALAPPDATA%\Queue-tea\Logs\state.json` on Windows, is `queued`, `checking`, `building`, `verifying` or `installing`), a completed merge clears nothing and its log says "Kept every build folder: an app update is building. Free space can clear them once it has finished." The update builds with the first matching `node_modules` among the Queue-tea repository's worktrees, and that can be a task folder's. An update that stalled (no change for 15 seconds and its worker gone) or a damaged state file blocks nothing. The merge's operation log names the build folders cleared in the task's own folder, or says that folder was kept, and counts the other merged tasks' folders it cleared. If clearing one folder fails, the error is logged and the other folders are still cleared. The merge stands, and **Free space** can try again.

**Free space** on the Branches page asks first. Its sheet lists each task's folder with its size on disk and what clearing would free, and clears the build folders of the ones Rohan picks. A merged folder with nothing uncommitted or untracked also shows **Remove folder**, which after a confirm runs a plain `git worktree remove`, never `--force`. It keeps the branch and clears the task's `worktreePath`, so starting the task again in the app makes a new folder. Removal deletes the folder with its ignored files, `.env` included. A merged folder with changes is kept, and the sheet lists its changed files. A dirty task log is work to commit too. The sheet never clears or removes a folder someone is working in, and leaves out the project's own checkout and the merge's integration folders. While an app update is running, clearing and **Remove folder** both refuse and leave every folder as it was: "An app update is building and may be using these packages. Try again once it has finished."

Version 1 records load as version 2, with each older task's `worktreePath` defaulting to null. Writes save version 2 so old clients refuse them instead of losing parallel state. Claude Code resolves the project's record through Git's common directory but uses its own checkout for task selection, requests, effort, checkpoints, Git and task logs. Codex time is read from the selected task's folder. The mod's menu still starts one task in its own folder; additional parallel work starts in the app.

### Codex in place of Claude Code

In the workspace app ([workspace-app.md](workspace-app.md)), a task can run on OpenAI's Codex CLI instead of Claude Code. Claude Code stays the default; Codex is there for when the 5-hour allowance runs out partway through a task. The mod's menu has no Codex buttons, so every move below is made in the app. Each working folder has at most one current task; the app can start several in separate worktrees.

- **Starting on Codex.** **Start in Codex** runs the git check and makes or switches the branch as [Starting a task](#starting-a-task) does. Then, in place of the fresh conversation, the app writes a brief to `~/.queue-tea/briefs/<task id>.md` and opens the terminal chosen in its Settings, in the project's folder, running `codex --sandbox workspace-write --ask-for-approval on-request "<brief>"`. The brief is read from that file, so its quotes and line breaks reach Codex intact. With VS Code as the terminal, the folder opens and the line is copied to paste. No Claude Code session is asked to do anything.
- **The brief.** Queue-tea's rules come first: stay in the project's folder and on the task's branch; never commit, push, merge, rebase, cherry-pick, revert, reset or tag, and never run `gh pr merge`; ask before deleting files outside the task's own changes, installing software or reaching the network; name the command and what it printed when saying a check passed; say when the task looks done and what's left. After them comes the same first message Claude Code gets: the title, the description and criteria, the messages filed with the task, its latest checkpoint or handoff note, and what git says now.
- **Moving to Codex.** **Continue in Codex** moves the current task to Codex. While a Claude Code turn is running in the project it is refused and nothing changes; the app says to wait for the turn to end, or stop it with Esc, and try again. Otherwise any request the app left for a session about this task is dropped, so Claude Code won't take it up, and Codex opens with the brief. No checkpoint is written for the move: the brief carries the latest one.
- **Back to Claude Code.** **Continue in Claude Code** adds the task's time on Codex (see [Time](#time)) and hands the task over the way the app's Start does: a request to an open session, or a terminal running `claude`. Codex's window stays open, and the app's toast asks Rohan to close it so only one works on the task. Pressing **Continue** in a Claude Code session's menu does the same: it adds the time on Codex first, then Claude takes the task.
- **While Codex has the task,** a Claude Code session in the project still counts its time, but to the project, as when no task is current; its messages and files go to no task. Putting the task back, from the menu or the app, writes no handoff note, since Claude has nothing to note.

## The message check

- **Checks:** every message Rohan types. Not slash commands, and not messages the mod sends itself.
- **How:** one short model question over the conversation as it stands (`$.model.fork`), so most of it is served from the prompt cache. The answer is a small JSON object.
- **Answers:**

  | Answer | What happens |
  | --- | --- |
  | Same task | The message goes to Claude |
  | New task | Held back; [Filing a task](#filing-a-task) |
  | Quick question | A side question that isn't work to queue ("what does this error mean?"). It goes to Claude and is not filed |
| Command | An ask for the tools rather than a change: run the tests, commit, push, open, restart or show something. It goes to Claude and is not filed. It isn't counted as understanding or improving, and its time goes to the current task |
  | Can't tell | The band shows **Same task**, **New task**, **Quick question** (sent as a quick question: not counted, its time to the project) and **Cancel** |

- **Also answers:** understanding or improving, for every message; a short title and a difficulty guess for a new task.
- **With nothing current:** a message that is work becomes a new task; a quick question or a command goes through.
- **While it runs:** the status line says "Queue-tea: checking your message…".
- **When it fails** (a model error, or no answer within 10 seconds): the can't-tell buttons, with a line saying the check didn't run. It never guesses. The error goes to the debug log.
- **`/steep <message>`** files the message as a new task with no check.
- **`/brew <request>`** (or `/instant`) and **`/tea <question>`** skip the check: the words go to Claude as Rohan's own, in this conversation, with no task, branch change or clear. See [Errands](#errands).

### Errands

An errand is work Rohan wants done now without filing it (`/brew`, `/instant`) or a question Rohan wants answered (`/tea`).

- **What Claude reads:** the command leaves a hidden note before the words. It says this is outside the queue, that the current task, its branch and the queue stay as they are, and not to call `task_looks_done`. For `/brew`, it says to do the work rather than describe it and to check it worked (for a server: that it is listening, and its URL). For `/tea`, it says to change no files.
- **During its turn:** a `task_looks_done` call asks nothing, and a `set_test_profile` call records nothing. A fresh conversation past the size waits for the next turn; the handoff note at the allowance mark is still written.
- **Time:** goes to the project, as after a quick question, until the next task message.
- **Guards:** unchanged. Claude's commits and pushes are still refused.
- **Words that don't reach Claude:** Claude Code takes no prompt from a plugin that starts with `/` (it would run as a command), so such words are not sent: the reply says why, adds no note, and the line goes back in the prompt box. Words refused or dropped for any other reason are not lost either: a toast says so, and the line goes back in the prompt box when nothing has been typed there since.

## Keeping usage down

Every reply re-reads the whole conversation, so a long conversation makes each message use more of the 5-hour allowance. Conversations are kept short:

1. **A fresh conversation for every task** ([Starting a task](#starting-a-task)).
2. **A fresh conversation by size, mid-task.** After each turn the mod reads the conversation's size (`$.session.usage()`). Past 100,000 tokens, it asks Claude for a handoff note (`$.model.fork`), saves it with the task, clears the conversation and sends the first message from the note. Same branch, no git check. The question names the five headings and gives what git says at that moment (branch, last commit, files not committed), so the note's Current state need not guess.
3. **The allowance on show.** The five-hour window's use and reset time, from the rate-limit readings, in the menu and the status line: "5h: 62% · resets 16:40".
4. **A handoff note at 90% of the allowance**, written straight away, so a limit reached partway through a task loses nothing; work carries on from the note after the reset.

When the handoff note cannot be written, the conversation is not cleared. The status line says so and the mod tries again after the next reply.

### What the mod itself costs

- The message check: one small call per typed message, its conversation part mostly read from the cache.
- A handoff note: one call when a conversation is cleared mid-task.
- Telling the mod a task looks done adds no call ([below](#telling-the-mod-a-task-looks-done)).

### Telling the mod a task looks done

The mod registers a tool for Claude (`$.tool.register`, listed from the start) and adds a short section to the system prompt saying when to call it: when a reply has finished what the current task asked. Calling it opens the "done for now?" question in the menu. This costs no extra model call, which a check after every reply would.

The tool takes three arguments. `checked` is optional: a line on what Claude checked before calling ("ran the tests: 143 pass"). The menu shows it under the question as "Claude checked: …". `criteria` is for a quest with acceptance criteria, and `recommendations` for one whose helpers recommended something.

When the quest has acceptance criteria, the section lists them, numbered straight through: the quest's own set first, then each feature's set after a line `Under "<feature>":`. It tells Claude to check the work against each one before calling, and that code written doesn't meet a criterion: a check that passed, or what Claude saw, does. A quest without criteria keeps the one-line section.

`criteria` takes one `{ met, evidence }` entry per criterion, in that order. A call with an entry missing, an entry without evidence, or the wrong number of entries is turned back, every time: the tool answers with the numbered criteria and the numbers that are missing, nothing is saved, and Rohan isn't asked. Once every criterion is answered, the "Claude checked" line starts with the count, such as "Criteria: 2 of 3 met. Not met: 2 (no e2e on this Mac).", with the first two reasons cut to 60 characters and "+N more" for the rest. The rule can't tell real evidence from hollow evidence; Rohan judges that.

When the quest's helpers have reported recommendations ([What each helper reports](helper-policies.md#what-each-helper-reports)), the section ends with them, numbered in work order (Mocha Mockup's, Tea-DD's, Chai-pter's, then Commit Chai-n's), under "Helper recommendations, in the order task_looks_done takes them: for each, whether it was carried out and what shows it, or why not." `recommendations` takes one `{ implemented, evidence }` entry for each, in that order. They are checked after the criteria, by the same rule: an entry missing, an entry without evidence, or the wrong number of entries is turned back with the numbered list and the numbers missing, starting "Rohan was not asked.", and nothing is saved. More entries than recommendations adds "You gave 4 entries for 3; a helper may have reported again." Once every one is answered, the "Claude checked" line gives their count after the criteria's, such as "Recommendations: 2 of 3 carried out. Not: 3 (needs the Mac awake for e2e).", cut the same way. When Rohan is asked, each answer is saved on its recommendation with the time, and the quest pane shows it.

When a helper the quest needs is on and hasn't run, the first call that gets past the criteria and the recommendations asks Claude to run it instead, and the next call goes to Rohan with "<helper> is on and didn't run." after what Claude checked. A helper whose run failed hasn't run ([When a helper fails](helper-policies.md#when-a-helper-fails)).

## What Rohan sees

### The tea cup

A small tea cup sits in the band above the prompt, always, unless a survey holds the band. It is the cup in `.claude-plugin/icon.png` in eleven columns and three rows: cream with amber tea, a sage tea-bag tag, a face with pink cheeks. Beside it, three lines: "Queue-tea" and its mood, a line saying why, and **Menu** with how to open it.

```
   ) ( )     Queue-tea brewing
 ▄▀▀▀▀▀▀▀▄   Fix the login timeout · 42m
▐▀ ▄•ω•▄ ▀)  m: Menu · /queue-tea, or click the cup
```

Its mood comes from Queue-tea's own state, first match wins:

| Mood | When | Face, and above it |
| --- | --- | --- |
| Needs you | The record can't be read; the band asks something; "Is this done for now?"; the git hold; a branch mismatch; the commit warning; Continue offered | `•o•`, a blinking ! |
| Brewing | The message check; work in progress; loading; a task current; a turn running outside the queue | `•ω•`, steam, a blink now and then |
| Done | A task finished in the last 15 minutes, none current | `^ω^`, twinkles |
| Idle | Anything else: "Nothing queued", or "3 waiting · ★ <task>" | `-ω-`, z's |

- **Animation:** the cup is a `Client` surface module (`hooks/features/tea_cup/presentation/views/teacup.tsx`) that plays its frames on the surface's own clock. Nothing in the hooks module runs for it and nothing is written, the record or `$.state`. Pointing at it winks.
- **Opening the menu:** a click on the cup (the fullscreen terminal reports clicks; the main screen does not, so the band then names only `/queue-tea`), **Menu** (`m` once the band has the keys), or `/queue-tea`. While a mood is "needs you" for the current task, the menu opens on **Current task**.
- **Still:** where the surface runs no `Client`, or the cup's module failed (`ui.fault`), the first frame is drawn as plain text. Under 40 columns the band has the words without the cup.

### The menu

A pane opened with the keys and `closeOnEscape`: inline above the prompt (16 rows), or docked narrow (46 columns) in a wide fullscreen terminal. Esc closes it while it has the keys; the surface gives it the keys only over an empty prompt, so `/queue-tea` does and a click on the cup may not (a click in the menu then gives them). Opening it, moving between its views and closing it write nothing: which view shows and whether it is open are `$.state` values for the session.

```
Queue-tea · example-app            5h: 62% · resets 16:40
1: Brew now      do it now, outside the queue
2: Backlog       2 waiting · ★ Fix the login timeout
3: Current task  Add dark mode · 1h 12m
4: History       3 this week · 6h 40m
5: Usage & time  5h 62% · today 1h 12m
6: Settings      /config options and paths
7: Help          /steep /brew /tea /feature
1–7 pick · tab move · enter press · esc close
```

Each view starts with the header, the lines under it, and **‹ Menu** (`m`).

- **Header:** "Queue-tea · <project>" with the allowance on the right.
- **Lines under it, while they apply:** a warning about a commit made during a turn (with **OK**), the message check running, work in progress ("Saving a handoff note…"), a notice.
- **Brew now:** a field; what is typed goes as `/brew` does (see [Errands](#errands)): the note in a row only Claude reads, then the words as Rohan's. The menu closes so the answer shows.
- **Current task** (In progress): a solid bar, then the current task's priority tag (coloured by priority), its title cut with "…" to fit, and a dim line: expected difficulty, branch, time so far; then the step the task is on ("Now: running · npm test"), or dim once it has ended ("Last step: ran checks · npm test · failed"); then, for a task under a feature, "◆ part of <feature> · 1/2 done ▰▰▰▱▱", or for a feature, how far its tasks are. Under it, in the warning colour, what has moved under the task since it started ("! The branch task/now is gone.", a start commit no longer on its branch, the base branch ahead). Then, while they apply:
  - the git check's hold, with **Check again**; a branch mismatch, with **Switch**;
  - "Is this done for now?" with **Yes** and **Not yet**, and "Claude checked: …" when Claude said;
  - the handoff card and **Continue** (below);
  - **Done**, which goes straight to the difficulty band, **Back to queue**, **Blocked…**, which puts the task back blocked, with a checkpoint, **Part of…** and **Active feature**.

  With nothing current: "No task in progress." and **Start ★ <task>**.
- **Backlog:** a grey bar with the count of the tasks that can start, "◆ Active feature: <title>" with **Clear** while one is set, **Time I have** (any, 30m, 1h, 2h; for this session), then those tasks in the order of the suggestion (Play next, what fits the time, priority raised by what waits, what unblocks more, the oldest). Each row: ★ on the suggestion, the priority tag, the title; a dim line with the expected difficulty, the estimate ("~1h 30m", "~30m short"), how long it has waited, and for a task put back its branch and time so far. Under ★, a dim line says why ("high, from what waits for it · unblocks Screen"). Pressing a row opens **Start** (while nothing is current; the view then moves to Current task), the five priorities, **Play next** (pressed again, it comes off), **Blocked…**, **Part of…** (not on a feature), **Active feature** (not on a task under one) and **Remove**. A feature's tasks are drawn under it, the feature standing where the first of them stands in the order: ▸ before its title shows them and ▾ folds them away, folded to start with. Under its title, how far it is ("◆ 1/3 done ▰▰▱▱▱ · 1 in progress · 1 blocked"), and while folded the ★ task in it with why. Unfolded: its tasks that can start, in order, then its blocked ones, then the one in progress (▶) and those done (✓). Its title opens its own buttons while it is queued. Then a red **Blocked** bar with the blocked tasks not shown with their feature, each with what blocks it, and the features with nothing that can start; an open one has the priorities, **Unblock**, **Part of…** and **Remove**. Then a grey **Other projects** bar, read when the record loads: each other project with tasks waiting, one dim line ("example-app · 2 waiting · ★ Fix the login"). Under the rows, a **New task** field that files what is typed (the band then asks for its priority).
- **Blocked…** (from a row or the current task): "What does <task> wait for?", the tasks it can wait for (none that would make two tasks wait for each other), a reason field, and **Cancel**.
- **History:** a green bar with the count and the week's time, this week's finished tasks, latest first, five at most ("done 3h"), and the week chart: one bar a day, Monday to Sunday, the busiest day full height, a day with no time blank. Then the tasks finished before this week, with their dates.
- **Usage & time:** the 5-hour allowance, today's and this week's time, the week chart, the current task's time and effort (messages, files, and its lines so far: `git diff --shortstat` from its start commit, measured at a session's start and after each turn, left out until then), and project time outside tasks this week.
- **Settings:** the four `userConfig` values, the task log's path and the record's file. They are changed with `/config`.
- **Help:** the commands, the most used first, each with what it does; then the keys by where they work (Backlog, an open row, a row or the current task, Current task, a record that can't be read). Two columns, the second wrapping under itself in a narrow menu. Its list line names the common commands.
- **Key hints:** one dim line. Hotkeys work only while the menu has the keys; when it hasn't, the line says how to give them to it (ctrl+x tab, or a click).

#### The handoff card

Shown with **Continue**: the checkpoint, as numbered sections (Goal, Acceptance criteria, Changes made ✓, Decisions, Approaches rejected, Remaining ☐, Blockers, Next action ☐), or a plain handoff note when that is newer. A handoff note is shown in a frame, with when it was written, as numbered sections (1 Overview, 2 What changed, 3 Current state, 4 Decisions, 5 Next steps). Points under Next steps are drawn as ☐, under What changed as ✓. A note in an older shape is split at its own headings ("Done:", "Left:"); a note with fewer than two headings is shown as plain text.

#### Keys

| Key | Does |
| --- | --- |
| `1`–`7` | On the list: Brew now, Backlog, Current task, History, Usage & time, Settings, Help |
| `m` | Back to the list; in the band, Menu |
| `s` | Start: the open row, or ★ when no row is open |
| `d` | Done: the difficulty band |
| `y` / `n` | Yes / Not yet, to "Is this done for now?" |
| `b` | Back to queue |
| `c` | Continue |
| `w` | Switch to the task's branch |
| `r` | Check again; Try again when the record can't be read |
| `l` | Use the last good copy, when the record can't be read |
| `1`–`5` | The open row's priority, urgent to low |
| `f` | Play next: the open row, on or off |
| `k` | Blocked…: the open row, or the current task |
| `u` | Unblock the open row |
| `t` | Time I have: the next of any, 30m, 1h, 2h |
| `1`–`9` | In Blocked…: the task it waits for |
| `p` | Part of…: the open row, or the current task |
| `a` | Active feature: the open row, or the current task, on or off |
| `1`–`9`, `0` | In Part of…: the feature to go under; `0` On its own |
| `x` | Remove the open row |
| `o` | Dismiss the commit warning |
| Esc | Close the menu |

Only the view showing has its keys, so `1`–`5` on an open Backlog row never pick a list entry.

States:

| State | Shows |
| --- | --- |
| Loading | A turning character (the terminal has no circular spinner) and "Reading your queue…" |
| Empty | "Nothing queued yet. Tell me what you're working on and it becomes the first task." |
| Failed | What went wrong in plain words ("Couldn't read your task record"), and why: it isn't valid JSON (with the line and column where it goes wrong), a newer Queue-tea wrote it, it isn't a record, or Claude Code could not open the file, with what to check. **Try again**, and **Use the last good copy** when there is one. The error goes to the debug log |
| Working | A turning character and what is happening: "Checking your message…", "Saving a handoff note…" |

### The band above the prompt

The tea cup and its lines, always. While it needs Rohan the question takes the lines' place, beside the cup: filing a new task, the can't-tell choice, the difficulty at the end of a task, the task log's path.

### The status line

"Queue-tea: <task> · 1h 12m · 5h 62%", or "Queue-tea: checking your message…" while the check runs.

### Commands

| Command | Does |
| --- | --- |
| `/queue-tea` | Opens the tea cup's menu and gives it the keys (when the prompt is empty) |
| `/done` | Asks whether the current task is done for now, and opens the menu on Current task |
| `/steep <message>` | Files the message as a new task, no check |
| `/brew <request>` | Does it now, outside the queue (see [Errands](#errands)) |
| `/instant <request>` | The same as `/brew` |
| `/tea <question>` | Answers or explains, outside the queue, changing no files |
| `/feature [<title> \| off]` | Says which feature is active, makes the task with that title (or id) the active feature, or clears it |

## The record

### Where

One file per project: `~/.queue-tea/projects/<folder>-<hash>.json`, where `<folder>` is the repository's top folder name and `<hash>` six characters from its full path, so two repositories with the same folder name (two `frontend` folders) don't share a file. It sits outside every repository and is never committed. Records from before the rename to Queue-tea, in `~/.queue-tie/projects/`, are copied over the first time `~/.queue-tea/projects/` is missing; the old folder is left as it was.

### Writing it

Each write first takes a lock, a folder beside the file (`<record>.lock`) that only one session can make, so two sessions in the same project don't undo each other. A lock still there after two seconds is from a session that stopped mid-write, and is taken over. The mod then reads the file again and changes only the task it is working on. A write never leaves a half-written file behind, and the record it replaces is kept as `<record>.bak`, the last good copy.

Claude Code lets a mod read or write a file in one go only up to 4 MiB (4,194,304 bytes); that is the limit the Gait-feedback record hit on 2026-11-12. The mod reads a larger record in parts, so an old record that grew past it still loads. Its `.bak` is then the record as read, without the old step log, because the whole file can't be written back.

### What a task holds

- id, title, priority, expected and actual difficulty
- state: queued, current, done, removed
- the messages filed with it, and its latest handoff note with its date
- its branch and the commit it started from
- the features it is part of (`parentIds`), the first being where its row stands, or none; and, when it has a set of criteria for each of them, those sets (`criteriaByParent`, by feature id). A record with the older `parentId` reads as a list of that one
- created, started and finished dates
- time, per day, and its testing time: when its checks ran (`testPeriods`) and how many of its minutes fell inside them (`minutesInChecks`). Both are absent until a check finishes
- its test profile (`testProfile`), absent until Tea-DD or Rohan picks one ([Test profiles](#test-profiles))
- which helpers are on and which have run (`helpers`), and what its helper runs took (`helperUsage`): runs, failed runs, time and tokens by helper, absent until one runs ([Helper policies](helper-policies.md#what-is-measured))
- each helper's last report (`helperReports`): its findings and recommendations, with Claude's answer on each recommendation once it says the quest looks done; absent until one reports ([What each helper reports](helper-policies.md#what-each-helper-reports))
- effort (below)
- when it went to Codex (`codexSince`), or null while Claude Code has it. A record from before Codex reads as Claude Code's
- the step it is on now, or did last (`step`): its kind, what it acts on (cut to 200 characters), when it started and ended, and how it went; and the background checks it waits on (`waiting`, up to 10). No command or test output is kept, and no list of past steps. A record that still holds the old step log (`activity`) loses it on its next save, from the mod or the app

An example with made-up values:

```json
{
  "project": { "name": "example-app", "path": "/Users/example/projects/example-app" },
  "docsLogPath": "docs/task_log.md",
  "tasks": [
    {
      "id": "t-0001",
      "title": "Retry button on the scan page",
      "state": "done",
      "priority": "high",
      "difficulty": { "expected": "light", "actual": "medium" },
      "messages": ["The scan page needs a retry button when Bluetooth is off"],
      "handoff": null,
      "branch": "task/retry-button-scan-page",
      "startCommit": "a1b2c3d",
      "created": "2026-10-21T09:12:00+02:00",
      "started": "2026-10-21T09:13:00+02:00",
      "finished": "2026-10-21T11:02:00+02:00",
      "minutesByDay": { "2026-10-21": 84 },
      "effort": {
        "understandingMessages": 3,
        "improvingMessages": 7,
        "filesRead": 12,
        "filesChanged": 4,
        "linesAdded": 160,
        "linesRemoved": 38
      }
    }
  ],
  "unassignedMinutesByDay": { "2026-10-21": 9 }
}
```

### Time

The time between two moments of activity (a message of Rohan's, a turn of Claude's starting or ending, a tool call) counts when the gap is 15 minutes or less, and not at all when it is longer. It goes to the current task, by day, so a week adds up across days. Quick questions, and anything while no task is current, count toward the project (`unassignedMinutesByDay`) and no task.

A task's time splits into testing and building. Each check Claude runs on the task is timed from its start to its finish, and that span joins the task's `testPeriods`, merged so two checks at once, or a step saved twice, count once. A command is a check when one of its steps (split at `&&`, `||`, `;`, `|` and new lines) starts with a test runner, type check or linter once `caffeinate`, `env`, `time`, `timeout`, `npx` and `NAME=value` in front are set aside. A `node` script named `lint` or `check`, alone or followed by `_` or `-` and more, and ending `.js`, `.mjs` or `.cjs`, counts as a linter. So `cd app && npm test`, `caffeinate -i npm run e2e`, `npx -y -p typescript@5.9 tsc -p .`, `claude plugin test .` and `node tools/check_layers.mjs` are checks; `npm run build`, `node tools/push.mjs`, `node tools/checkout.mjs`, `ls tests` and `grep e2e` are not. The full list is `isTestCommand` in `hooks/shared/checkpoints/domain/services/checkpoints.ts`.

Building time is the task's minutes less the ones that fell inside a check (`minutesInChecks`). A check's span counts in full, while the clock skips gaps over 15 minutes, so testing and building need not add up to the task's time: a 20-minute end-to-end run with nothing else happening is 20 minutes of testing and adds nothing to the clock. A check run in the background ends when Claude Code delivers its task notification, or when Claude reads its result with `GetTask`, whichever comes first, and its span then joins testing time. The notification's status decides the result: `completed` passes unless its summary names a non-zero exit code, and `failed` or `killed` fails. Only Claude Code can mark a prompt as a task notification, so typed text that looks like one ends nothing. While Claude waits idle for the check, the waited minutes fall inside it and come out of building time; a wait over 15 minutes was never on the clock. Work Claude did in an earlier turn while the check ran stays building time, since Claude was building then. Codex's checks aren't timed, so a task's time on Codex counts as building. The app's quest pane shows both while Claude Code has the task ([section 4.4 of the design](workspace-app-design.md#44-a-tasks-detail-current-queued-and-done)); the mod's menu doesn't.

Codex runs without the mod, so its time comes from Codex's own session logs, `~/.codex/sessions/<yyyy>/<mm>/<dd>/rollout-*.jsonl`. When a task leaves Codex (Done, Back to queue, Blocked…, or **Continue in Claude Code**), Queue-tea reads the sessions run in the project's folder since the task went to Codex and adds their time to the task by the same 15-minute rule, by day. When the log can't be read, the action still happens without that time, and the menu's notice (or a toast in the app) says "Couldn't read Codex's log, so this task's time on Codex wasn't added." Only the day folders from the day before the move to the day after now are read, so a Codex session started earlier than that and carried on since is missed. While Codex has the task, a Claude Code session's time goes to the project.

### Effort

- Understanding and improving messages, from the message check.
- Files read and files changed by Claude, counted from Claude's tool calls, each file once.
- Lines added and removed and files touched, from git when the task is done: the task's start commit against the files as they are, uncommitted work included. New files that git does not track yet are not counted.

## The docs log

- **Where:** set per project in the record (`docsLogPath`). The first time a task is finished in a project, the band asks for it, suggesting `docs/task_log.md`.
- **Staying in the project.** A path that would put the log outside the project's folder is refused, in the mod and the app alike (`logFileIn` in `hooks/features/tasks/domain/services/task_rules.ts`). A project on a Windows drive (`D:\`) or network share (`\\server\share`) takes Windows rules: either separator works and case is ignored. There a path is refused when `..` takes it out of the folder, when it has a colon past the drive (a drive-relative path such as `D:x.md`, or a stream), or when a name in it ends in a dot or a space, which Windows would trim, so the file written wouldn't be the file checked. The app's quest form and task input refuse a path ending in `/` or `\`, since that names a folder.
- **Holds:** titles and numbers about the work only; never message text, never anything from a recording.
- **Shape:** newest first, one heading per date. An example with made-up values:

```markdown
# Task Log

Every task finished in this project, newest first. Written by Queue-tea.

## 2026-10-21

| Task | Priority | Difficulty | Time | Branch |
| --- | --- | --- | --- | --- |
| Retry button on the scan page | High | Light → Medium | 1h 24m | `task/retry-button-scan-page` |
```

## The git guard

Refuses Claude's shell commands that commit or push, side effects included:

- `git commit` (and `--amend`), `git push` (and `--force`, `--tags`)
- `git merge`, `git rebase`, `git cherry-pick`, `git revert`
- `gh repo create --push`, `gh pr merge`

It finds them inside chained commands (`cd x && git commit`) and with `git -C <path>`. Claude is told "Queue-tea: commits and pushes are yours to make."; in an Assisted realm the refusal adds that Claude should propose the commit with `propose_commit` instead ([Git modes](git-modes.md)). When the guard itself fails, it refuses with the plain line. It matches command spellings, so it catches the usual forms but not every possible one. The mod's own git work (status, branches, the diff) runs as its own processes and is not blocked.

Because the guard can miss a spelling, the mod also looks after each turn: it notes the commit checked out when a turn starts, and when the turn ends on the same branch with new commits on top, a toast and a warning line in the menu name them ("During the last turn a commit appeared: 1a2b3c4 …"). A commit Rohan makes in another terminal during a turn is named too; the line asks him to check it was his. A change of branch is not counted.

None of this covers a task on Codex, which runs without the mod: no guard, no message check, no band and no effort counts. In their place, the app always starts Codex with `--sandbox workspace-write --ask-for-approval on-request`, whatever Rohan's Codex config says. The workspace-write sandbox keeps `.git` read-only, so Codex can't commit: on Codex 0.141.0, `git add` fails with "Operation not permitted" on `.git/index.lock`. With on-request approval, anything that would run outside the sandbox waits for Rohan's yes. The brief asks for the same in words ([Codex in place of Claude Code](#codex-in-place-of-claude-code)).

## Helpers

Subagents that come with the plugin, in `agents/`, one file each. Claude hands one a piece of a task when Rohan names it or the work matches its description; Rohan can also @-mention it, or give it an order beside the chat in the workspace app, which runs Claude Code in the background as that helper ([The helpers' orders](workspace-app.md#the-helpers-orders)). Tea-cide takes no order: its menu opens its audit workspace. Each starts with skills from other plugins or from Queue-tea's own `skills/` (the `skills` field), loaded in full when it is spawned as a subagent; a skill that isn't installed is left out. They are subagents, so the [git guard](#the-git-guard) refuses their commits and pushes too.

Each is a piece of tea-ware with a face, arms, legs and an outfit from its job, so they read as one family with the Queue-tea cup:

| Helper | Drawn as |
| --- | --- |
| Commit Chai-n | a sturdy mug with a chain-link handle, in overalls and boots, holding a commit tag on a chain |
| Mocha Mockup | a latte bowl with foam for hair, in a beret, a splashed apron and clogs, holding a pencil |
| Chai-pter | a chai glass in a knitted cardigan, round glasses and slippers, with a book and a pen |
| Tea-DD | a flask that flares like a lab coat, in goggles and sneakers, holding a test tube |
| Tea-Concile | a two-handled cup with two ribbons tied into a heart, in one light shoe and one dark |
| Tea-cide | an espresso cup in a saucer for a boater hat, a monocle and a waistcoat, with a spoon for a cane |
| Tea-ch | a lidded cup in a graduation cap, a gown, a shirt and tie and loafers, with a star pointer |
| BrewQuest | a teapot on a journey, with its map; a drawing of its own, apart from the tea-ware |

The app draws them live, and shows what each is doing with its pose and face ([their design](workspace-app-design.md#413-guild-hall-formerly-the-tea-room)). The first six also have a logo, `.claude-plugin/helpers/<name>.svg`: the same drawing without arms or tool, for the quest chips at 20 px and the README at 72 px. Tea-ch has none. The logos are exported from the app's drawing, and a test fails when one no longer matches it. After changing a drawing, export them again from `app/`:

```sh
npx vitest run renderer/features/guild/presentation/widgets/tea_ware/logo.spec.tsx -u
```

- **Commit Chai-n** (`queue-tea:commit-chai-n`): reads the state of the branch; names branches by the [Branch](#starting-a-task) rules, never renaming one that exists; splits work into atomic commits and writes their messages; drafts pull requests to a file; checks a merge before it happens. A merge's conflicts go to Tea-Concile. Every command that commits, pushes, merges or pulls goes to Rohan as a line to paste into a terminal, with no leading `!`. It opens a pull request (`gh pr create`) only when asked to in that request, after Rohan pushed.
- **Mocha Mockup** (`queue-tea:mocha-mockup`): the design stage. The goal and the limits (sizes, old records, the project's rules), two or three options with their trade-offs and a recommendation, mockups at the real size with every state and the keys, interfaces and data flow, acceptance criteria, and open questions each with a suggested answer. It writes no production code.
- **Chai-pter** (`queue-tea:chai-pter`): writes docs and keeps them true to the code, checking each command, key, path and default it names. Plain writing in the doc's own voice, with an edit pass for vocabulary and one for structure; with `write-like-a-human` in `~/.claude/skills`, it uses that skill's word and pattern lists.
- **Tea-DD** (`queue-tea:tea-dd`): tests for each feature and fix in the project's own runner and style, at the lowest level that shows the behaviour; for a bug, the failing test first. Before running anything it picks a [test profile](#test-profiles) and records it. It runs the new tests and the tests of what changed first, then the rest of the profile's checks, and before writing an end-to-end test it looks for one that already walks the flow to extend. It reports the profile, its reason and who chose it, and the counts. It never skips, deletes or loosens a test to get to green.
- **Tea-Concile** (`queue-tea:tea-concile`): reconciles a merge that stopped on conflicts, sent from Branches in the app. It follows Queue-tea's Tea-concile skill, reads what both quests and the quests that landed in between were for, keeps both where they fit, and leaves Rohan each choice the quests made differently, with its recommendation, in a list Branches shows on each file. It stages and never commits; a quest can't turn it on. See [tea-concile.md](tea-concile.md).
- **Tea-cide** (`queue-tea:tea-cide`): audits screenshots of a realm's app the way a person using it would, as a Quick audit or a Design critique started from its workspace. It reads every screenshot and the project's own docs with read-only tools, and answers with findings that each say what's wrong, why it matters and what should change. Each is labelled by kind (a confirmed defect, usability, product, a preference or an unverified hypothesis) and by what the screenshots show. Rohan approves, rejects, defers, dismisses or asks for a closer look at each one. The approved ones go to BrewQuest as a note, and nothing is filed until he presses **File**. It never edits, runs or files anything, takes no free order, and a quest can't turn it on. See [tea-cide.md](tea-cide.md).

Each also follows the project's graphify rule: with `graphify-out/graph.json` present, `graphify query` comes before its first search.

A new quest has the four quest helpers on, and its test profile picks which of them run: Claude classifies the change first, a Quick change goes implement, Quick checks, review with none of them, Standard leaves out Mocha Mockup and Commit Chai-n, and Release leaves out Mocha Mockup. A chip Rohan turns off keeps that helper out, and a helper the route doesn't need, or a second run of one still at work on the quest, is turned away before it starts. Each one's prompt carries the quest and what the helpers before it reported, and each ends its report with findings and recommendations that Queue-tea keeps on the quest. Each helper's policy, the routing, what it is told and reports, what happens when one fails and what is measured are in [Helper policies](helper-policies.md).

### Test profiles

A change gets as much checking as its risk needs. Tea-DD picks one of five profiles from what the change could break and what it reaches. Each runs everything the ones above it run, plus its own:

| Profile | When | Adds |
| --- | --- | --- |
| Quick | Only how it looks, its text or its order | Lint, the type check, and the changed files' own tests or a look at the screen. No end-to-end run |
| Standard | Logic inside one feature | The unit and component tests of everything the change reaches |
| Deep | A new shared piece, tool or API; a stored field old data must still read; more than one feature | Integration tests across the boundaries it crosses, and the whole unit suite |
| Critical | Git, merges, branches, saving or locking stored data, installing and updating | The end-to-end tests that walk the flows it reaches |
| Release | Publishing a version | Every suite the project has, the full end-to-end run included. Every failure is reported |

The commands for each profile in this repository are in `CLAUDE.md`; Tea-DD's own rules are in `agents/tea-dd.md`. When it can't tell what a change reaches, it goes one profile up. A change in the Critical row is never below Critical. When a check outside the profile fails, or the change reaches further than it thought, it moves up, records the profile again and reruns.

- **Recording it.** The mod registers `set_test_profile` for Claude, as it does `task_looks_done`. It takes `profile` (`quick`, `standard`, `deep`, `critical` or `release`) and `reason`, one line of at most 160 characters, and saves both on the current task. Called again, it replaces Tea-DD's earlier pick. From Claude's next reply its brief carries "Test profile: Deep, chosen by Tea-DD: <reason>", and the quest pane shows the pick.
- **Rohan's pick stands.** He picks a profile in the quest pane ([section 4.4 of the design](workspace-app-design.md#44-a-tasks-detail-current-queued-and-done)). The brief then says "Test profile: Quick, chosen by Rohan. Tea-DD keeps to it." The tool changes nothing and answers "Rohan chose Quick for this quest, so it stands. Run its checks; say in your report if you think it should differ." The record is read again inside the write, so a pick he made a moment ago stands too.
- **When nothing is recorded,** the answer says why: no task is current in the folder, a `/brew` or `/tea` errand is running, the profile isn't one of the five, the reason is empty or too long, the task stopped being current, or the record can't be read. A failed write answers "Recording the profile failed. Go on with its checks and name the profile in your report." and goes to the debug log.

On Codex the MCP server has the same tool, which also takes the task's id ([Queue-tea in Codex](codex-integration.md#commands-and-tools)).

## When things go wrong

| Case | What happens |
| --- | --- |
| Not a git repository | Queue, time and effort work; the menu says "Not a git repository, so no branches are made" |
| Branch never pushed, with commits no remote has, or no remote | Counts as not pushed: "This branch has never been pushed", with **Check again** |
| Branch never pushed, but every commit already on a remote | Nothing to push, so the task goes ahead |
| Detached HEAD | The menu says so and the task waits |
| Branch name taken | `-2`, `-3` and so on |
| Another session started a task first | Start touches nothing in git: the task is claimed in the record before its branch is made. The menu names the task started first, and this one waits in the backlog. When git then refuses the branch, the claim is taken back |
| Git refuses the branch and the claim can't be taken back | The task stays current, in the menu as in the record, and the menu says to press **Back to queue** to try again |
| The fresh conversation can't be opened | The task stays current; the menu says so and offers **Continue** |
| A feature picked in the band is removed or finished by another session before Save | Nothing is filed; the menu says the feature is no longer open and the band stays to pick again |
| Handoff note not written | No clear; the status line says so; tried again after the next reply |
| Record cannot be read | The menu's failed state says why, with **Try again**, and **Use the last good copy** when `<record>.bak` reads. The broken file is kept beside it as `<record>.broken-<date and time>`, never deleted. Nothing is cleared or started until the record reads |
| Record written by a newer Queue-tea | The failed state says to update Queue-tea, and offers no copy: an older one would lose the newer work |
| Record cannot be written | Nothing is cleared or started; the error goes to the debug log |
| Two sessions in one project | They share the record, one write at a time; the menu reads it again after each turn |
| **Continue in Codex** while a Claude Code turn runs | Refused, and nothing changes. The app says to wait for the turn to end or stop it with Esc, then try again |
| Codex's log can't be read when a task leaves Codex | The task still finishes, goes back or moves; its time on Codex isn't added, and a notice or toast says so |
| The brief can't be written | Codex isn't opened, and the app shows its open-failed card, as for a terminal that won't open |

## Settings

| Setting | Default |
| --- | --- |
| Idle gap that stops the clock | 15 minutes |
| Conversation size that starts a fresh one | 100,000 tokens |
| Allowance use that writes a handoff note | 90% |
| Message check time limit | 10 seconds |
| Docs log path | asked per project, `docs/task_log.md` suggested |

The first four are `userConfig` options, changeable in `/config`.

## What the board will need

The board is a separate project. Everything it shows comes from the record files, so the record already holds:

- every project, by name and path
- each task's dates, priority, both difficulties, branch and state
- minutes per day, per task and unassigned, so any week adds up
- effort: understanding and improving messages, files read and changed, lines added and removed

## Testing

- **`claude plugin test`**, with git, the model and the clock faked:
  - queue order
  - each git check result
  - each message check answer, and the check failing or timing out
  - the guard refusing each command listed above, and allowing `git status`, `git log`, `git diff`
  - the 15-minute time rule across days
  - the record's read-again-then-write
  - the menu's loading, empty and failed states, drawn on the terminal and desktop surfaces
  - the menu opening, its keys, its views and closing, none of it writing the record or touching the branch
  - the tea cup's four moods, its steam on the surface's clock, a click and a wink, and the still cup where there is no `Client` or no room
- **`claude plugin validate`** and a type check.
- **A live try** in a throwaway git repository: file tasks, see the cup in the band, the questions and the menu, finish one, start the next, cross the conversation size.

## Where it lives

- **Source:** `~/Documents/projects/personal_projects/queue-tea/`, its own git repository, committed by Rohan, and on GitHub at https://github.com/whoseunassailable/queue-tea (public, MIT).
- **Installed** for Rohan's user from that folder as a local marketplace, so it loads in every project and every new session, and `/reload-plugins` picks up edits to the folder.
- **Built** in the session's mods folder first, where it reloads on every change, then moved here.

## To confirm while building

- `$.fs` can write under `~/.queue-tea/`, outside the project folder. Confirmed: the records are written there.
- The write that never leaves a half-written file. Built: a temporary file, then `mv -f` over the record.
- Nothing opens by itself: the menu opens when Rohan asks (the cup, **Menu**, `/queue-tea`, `/done`). A click on the cup is a `Client`'s post, which the engine may count as the mod opening the pane on its own, so on a narrow terminal it may wait undrawn; a toast then says to type `/queue-tea`.
