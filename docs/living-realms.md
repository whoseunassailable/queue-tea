# Living Realms

The spec and plan for the redesign Rohan sketched in the five pictures of `prototype_idea` (2026-12-30) and the text that came with them. Home becomes a workspace for one realm: its helpers, a chat, its running quests, its files and a terminal, together.

Status: built on 2026-12-30 and 31, and out with 4.0.0. Talking with helpers at work came right after, then the choice of who answers, plans, notes and finding things in the chat. What waits is under [Not in this round](#not-in-this-round).

## What each picture asks for

| Picture | What it shows | Stage |
| --- | --- | --- |
| `new_home` | Helpers on the left, the realm's chat in the middle, active quests on the right, a terminal along the bottom | 1, 3, 4 |
| `chat_option` | "Start all eligible quests": BrewQuest lists them as Ready or Waiting and says why | 4 |
| `running_quest` | One quest while it runs: what it has done, what it changed, its terminal, a box for more instructions, Pause, Stop and Take over | 5 |
| `image_2` | A file explorer and an editor with tabs, on the quest's own branch | 2 |
| `architecture` | A workspace over an orchestrator, four engines, a model gateway and saved events | all |

## The screen

Home keeps its place and ⌘1, and becomes the realm's workspace. It has three modes over the same realm, sessions and terminals:

| Mode | For | Holds |
| --- | --- | --- |
| **Companion** | Talking and handing out work | Helpers, chat, active quests |
| **Developer** | Files and code | Explorer, editor, the quest or folder being edited |
| **Mission Control** | Everything that runs, and the queue | What Home showed before this: next up, the quest groups, the dragon and the victories |

Companion's two lists of quests say how many they hold and show their first five: of the active quests, those that ask you for something come first, and the one you have open always shows. **Show all 15** opens the rest in place, and **Show fewer** folds them again. A list stays as you left it while the app runs.

The terminal is a dock along the bottom in every mode. It opens and closes, and stays as it was when the mode or the realm changes. In a window too narrow for the columns, one shows at a time, picked with buttons such as **Talk** and **Quests**.

Each realm keeps the mode it was left in, and a realm opened for the first time takes the last one picked. Pressing a realm opens its Home, from whatever page you are on: in the sidebar, in the command palette, or after adding its folder. Only **Open …** on a card in Plan's quest board stays in Plan. Home then shows what you left there: the quest or note that was open and its tab, the folder Developer was in, whether its side panel was hidden, and the part a narrow window showed. That, and words typed to the helpers and not sent, are kept while the app runs. The mode and whether the terminal is open are kept after that too. The realm's notes are a tab beside the chat.

## Rules that hold everywhere

1. **A change is shown before it is made.** The chat reads by itself. Anything that changes a quest, a note or the calendar, starts a session, sends words to one or sends a helper to work becomes a card with what will happen and a button named after it. Only "remember …" and "forget …", typed as plain commands, are done at once. A typed "yes" presses it when exactly one card waits, it is the last thing that was said, and it was on the screen when the yes was sent. An answer button under a question is no yes: the model wrote its words, so they only go back to whoever asked, and a question never comes together with a card. A question gets an answer and no card, and an answer without a card never points at a button. A newer card for the same thing closes the older one. In the lab gpt-oss got 148 of 160 requests on a real board right, but 6 tries changed something nobody asked for.
2. **Some things the chat can't do at all:** finish a quest, commit, push, merge, delete or approve a lesson. There is no action for them, so no wording reaches one. Words reach a quest's terminal only through a card that shows them whole.
3. **The chat never writes a record.** It asks the same calls the buttons ask, with the same checks and refusals.
4. **Files stay inside the realm's folder or the quest's worktree.** A path that leaves it, by `..`, by a drive or by a link, is refused in main, not in the window.
5. **A save never writes over a newer file.** The editor sends what it read; if the file is another by now, it says so and shows both choices. Files save by themselves, except while Claude Code is in the middle of a turn in the same folder: then they wait until it is done, or for Ctrl+S (⌘S), so the two don't write at once. Queue-tea can't tell when Codex is in a turn, so there only the newer-file check protects. A file that was deleted meanwhile is not put back unless you say so.
6. **A session outlives its view.** Terminals live in main. Changing mode, page or realm, or reloading the window, ends nothing. Quitting Queue-tea does, and it asks first when something still runs, a notebook's cells included. It also asks about words in files that aren't saved yet, and finishing a quest names the ones in its folder. A quest that is no longer in hand keeps its folder in the list until those are saved or closed.
7. **Progress is what happened.** Steps come from the quest's record, its checks and its commits. No percentage is guessed, so the picture's progress bar is left out.
8. **Talk leaves this computer only for a mind you picked.** Until you pick, a model in Ollama on this computer answers, if there is one. Claude Code and ChatGPT answer only once you choose them, in that realm. A helper that does work is always a Claude Code session, whoever answers the talk. The line over the box names who answers, and says so when the next words go to a helper's session.
9. **A helper at work asks a person, and only a button answers.** Claude Code decides what is safe by its own rules (its auto mode). What it doesn't find safe comes to the chat with the whole command or file and everything that goes along with it, and runs once after **Allow once**. What is too long to show whole can't be allowed there. Typed words never count as leave, and neither does a press meant for the question before it. Committing, pushing and merging stay refused, in PowerShell too, and no button for them is shown.

## The parts

| In the picture | In the app | What it owns |
| --- | --- | --- |
| Realm Workspace | `renderer/features/realm/` | The modes, the columns, the dock |
| Realm Orchestrator | `main/features/chat/` | Words to a known action, who answers, the check, the card, the call |
| Finding | `main/features/finder/` | One index over a realm's quests, notes, calendar, files, commits and talk, in memory |
| Helper Engine | `main/features/helpers/`, and `chat/` for talk | Who a helper is, what it remembers, its runs |
| Quest Engine | `hooks/shared/backlog`, `main/features/tasks/` | Unchanged |
| Execution Engine | `main/features/terminal/` | Terminals: start, type, resize, read back, end |
| Workspace Engine | `main/features/files/`, and `notebooks/` for running cells | Folders, files, search, changes; each notebook's Python |
| Model Gateway | `main/features/models/` | Which local models there are, and one conversation call: this computer only, thinking left on, no limit on the answer |
| Saved events | `~/.queue-tea/chat/<realm>.json`, `~/.queue-tea/local_runs.json` | The chat with what was done and when, what helpers were told to remember, each helper's last Claude Code session, and which quests run on a local model |

## How the parts behave

**The chat.** Plain commands ("what can start?", "start all eligible quests", "note: …", "remember that…", "stop", "yes") are read by rules and need no model. What can start is the same as on the board, however many quests are in hand, and one card starts six at most. Other words go to whoever is picked to answer. Before it answers, it is told what lies in the folder, how the README begins, the quests, the names of the notes, what it was told to remember, what comes up in the next seven days, which helpers work on what, which file or quest is open beside it, and what Queue-tea found for your words. It can list, search and read files, and read quests, changes, the last commits and their differences, notes and the older talk; but not a file that may hold keys, nor one outside the realm's folder, also not by a link that leads there. It can offer to start, put back, add, change or reprioritize quests, to tell a quest's session something, to send a helper, and to remember something, and the things under **Plans, notes and events** below. An answer that fails has **Try again**. You can go on writing while one answers: up to five messages wait their turn and can be taken back. Naming up to three helpers in one message has each answer in turn, "what does Mocha think?" asks Mocha, and a helper can bring in another. A ` ```mermaid ` block is drawn as a picture, here, in notes, in Markdown files and for `.mmd` files. A flowchart with brackets or quotes in the wrong place, as models write them, is mended before it is drawn. While the model hasn't begun, the chat says it is waiting for it: it may be loading, or busy with something else. After five minutes without a sign it gives up and says so. Claude Code and ChatGPT are stopped after eight minutes each time they are asked.

**Who answers.** The line over the box ends with **Answered by …**, or **Pick who answers**. Press it to choose. The list says where your words go before you pick, and what to do about one that isn't installed or signed in. Each realm keeps its own choice.

| Pick | Where your words go | What it needs |
| --- | --- | --- |
| **Claude Code** | To Anthropic, with your Claude account | `claude` installed, and signed in with `claude auth login` |
| **ChatGPT** | To OpenAI, with your ChatGPT account, through Codex | `codex` installed, and signed in with `codex login` |
| A model, such as **gpt-oss 20B** | Nowhere: it runs on this computer | Ollama running, with a model in it |
| **No one** | Nowhere | Nothing. Plain commands work, and other words are looked up in the quests, notes and files |

With Claude Code or ChatGPT, more than your words goes out: the talk so far, everything the chat is told before it answers, the parts of notes, files and older talk that were found for your words, and whatever it then asks to read. It counts against your plan. Files that usually hold keys are left out by their name or ending, such as `.env` or `.pem`; a key pasted into a note or into any other file is not noticed.

None of them can change anything. Claude Code runs without its tools. Codex runs with its shell, browser, apps and the like turned off, in a read-only sandbox. Both start in a folder of Queue-tea's and not in the project, and ask Queue-tea for what they want to read, under the same rules as a model on this computer. What they want changed becomes a card.

**Finding things.** A question is looked up in the realm's quests, notes, calendar, files, commits and older talk at once. This goes by words, not by what a sentence means. It knows word endings, forgives a letter or two typed wrong, and has a short list of English words for the same thing, so "faster" finds a note called "Opening slowly". For a name from the code, such as `SEARCH_LIMIT`, the line that defines it comes first. What was written in quite other words, or in another language, can be missed. Not looked in: files git ignores, files over 400 kB, data files (JSON, CSV, logs and the like) over 60 kB, pictures, PDFs and other files without plain text, lockfiles, archived notes and files that usually hold keys. Of the history it has the subjects and file names of the last 2,000 commits. Of a very big realm it reads the first 24 MB, code and docs before data. What it read stays in memory and is read again after a restart.

**Plans, notes and events.** Each is a card, and nothing is written before you press its button or answer it with a yes.

- **A plan** is a goal and up to 20 steps, each with what shows it is done, its size in points and the steps it waits for. **Add 5 quests** files all of them or none, as a saga with its quests, or under the saga or quest the goal names. Nothing starts, and every quest gets medium difficulty. When the model gives three steps or more no order, each waits for the one before it. **Change something** takes you back to the box: say what should be different, and a new card takes the old one's place. Words about a step, such as “the last step should be a help page”, only ever change the plan that waits. If the model fails after it has made a card, the card still shows.
- **A note** can be read whole on its card, a long one with **Show all**. **Save note** writes it, in Inbox when no folder was named. **Add to note** puts words at the end of a note that is there; nothing in it is replaced.
- **An event** shows its weekday and date. Check them before **Add to calendar**: a model read them from your words.

**An instruction for a session.** It is pasted into the session's terminal and sent only once the session has drawn it in its box. While a session asks for a permission, Enter would say yes, so nothing is sent and the words stay in the box here. Codex opens with a question about updates when there is a new version, and that counts the same way.

**A helper at work.** Its work shows at the end of the talk: the order, what it does now, what it said on the way, how many steps and minutes, which files it changed, and **Stop**. What you write to it goes into its session, which reads it after the step it is at. What it asks shows there too; if Queue-tea isn't in front, the computer says that it waits. The 30 minutes a helper has don't run while it waits for you. When it ends, its last words stay in the chat with the files it changed, and writing to it goes on with the same session, also after Queue-tea was closed. Work that was cut off has **Go on**. Over the box it always says who hears the words, and what they do there; its × gives them to BrewQuest instead. Tea-Concile's questions about a merge show beside that merge.

**The helpers.** Pressing one puts its name in the chat box. Its ⋯ menu says what it is for, gives it an order without any model in between, tries a failed order again, stops its job, and shows what it remembers in this realm. The state under its name comes from what runs: the answer being written, its job, or a comparison in the Academy.

**The editor.** Monaco, with its own language services for TypeScript, JavaScript, JSON, CSS and HTML; other languages have colours only. Go to definition follows relative imports into files that aren't open. **Every use of a name** (Shift+F12) looks through the whole folder: the files that say the name are read first, then the editor's own TypeScript tells which of them mean this one. F2 changes a name that only its own file uses; for one that others use too it says so and changes nothing, since only a file on screen is saved. **Change with words** (Ctrl+I, ⌘I) asks whoever answers in the chat for new lines, so with Claude Code or ChatGPT the lines you picked and those around them go there. It shows them beside the old ones, and puts them in only on **Use it**; one undo takes them out.

**Programs from a project.** Git, Python and the others are looked for on the computer, never in the project's folder first, so a `git.exe` that came with a project isn't run by looking at it. A Python in the project's `.venv` runs only when you run a cell.

**Other files.** Markdown, web pages (without their scripts), pictures, PDFs, CSV and TSV as tables, notebooks, logs by level, and bytes for the rest.

**Notebooks.** A Python notebook's cells run here: one with its ▶, Ctrl+Enter (⌘Enter) or Shift+Enter, or all with **Run all**. Opening a notebook runs nothing. Queue-tea looks for a Python with `ipykernel` in the project's own `.venv` or `venv` first (beside the notebook, above it, then in the realm's folder), then on the computer. If it finds none it says what to install and for which Python, and installs nothing itself. What a cell prints appears as it comes and is saved in the file the way Jupyter writes it. Each notebook has its own Python, which keeps what the cells made while you look at other pages; it ends with **End Python**, with the notebook's tab, or with the app, and closing either while cells run asks first. At most 4 run at once, and one cell keeps its first million characters. Cells that ask for typed input, and interactive widgets, don't work here. Notebooks in other languages can be read, not run.

**Split terminals.** **Split** in the terminal's bar opens another terminal beside the one in front, in the same folder. The keyboard goes to the one you press, a tab you pick takes that one's place, and **Show one** goes back without closing anything. In a narrow window only the one you are in is drawn.

**A packed app.** The terminal needs a native piece, node-pty. The build copies it for its own system into `out/pty`, and the packed app loads it from `resources/pty` (`tools/pack_pty.mjs`), because electron-builder refuses the linked `node_modules` that updates build with.

## Stages

| # | Stage | Done when |
| --- | --- | --- |
| 1 | **Terminal** | A real shell runs in the dock on Windows; tabs, two side by side, resize, copy, links; it is still there after leaving Home and after a window reload; closing a busy one asks |
| 2 | **Files and editor** | Explorer, tabs, two panes, colours and completion, find in files, open by name; save with the newer-file check; the realm's folder or a quest's worktree |
| 3 | **Realm workspace** | The three modes; the living helpers in the left column take an order, show their work and stop, so the Guild Hall page can go |
| 4 | **Realm chat** | Commands work with no model; with one, plain words do too; the picture's "start all eligible" gives Ready and Waiting; every change has its card |
| 5 | **Running quest** | Activity, Changes and Terminal; an instruction reaches the session; Pause, Stop and Take over; a quest can start inside Queue-tea, on Claude Code, Codex or a local model |
| 6 | **Other files** | Markdown and page preview, pictures, PDF, tables, notebooks to read, edit and run, logs, and bytes for the rest |
| 7 | **Helpers with memory** | Each has a voice, knows the realm, remembers what it is told to, and shows and forgets it on request |
| 8 | **Clearing up** | The Guild Hall page goes, old links to it lead Home, its links lead to the workspace; docs, window tests, packaging |

They come as one change, except that the Guild Hall page's removal is a patch of its own, so it can wait or be refused.

## Not in this round

| Asked for | Why it waits |
| --- | --- |
| Removing Plan | Its board, saved views, bulk changes and calendar have no replacement in the chat. It stays until Rohan decides |
| BrewMark as a helper | It isn't part of Queue-tea. A card with nothing behind it would only pretend |
| Changing a name in several files at once | It would write in files you aren't looking at. Every use is listed, and each is a click away |
| Marking mistakes in YAML, XML and TOML | They have colours. Marking needs a parser for each; JSON has it |
| Language servers beyond the editor's own (TypeScript, JSON, CSS, HTML) | One process for each language, each with its own install |
| A session that outlives Queue-tea itself, and running on another computer | Needs a separate service and a safe way to sign in |
| Debugging, VS Code extensions | Large, and VS Code does them |
| Go to definition into packages and path aliases | It follows relative imports. The rest needs a language server |

## Who writes what

Claude plans, writes the parts that touch the disk, processes or screens, and reviews everything. Small rules with a clear answer go to local models: Tea-DD writes the tests from the contract first, `gpt-oss:20b` writes the code, and it mends what the tests catch. If it is still wrong, the next local model tries, then Claude. How each did is in the lab, `research/living-realms`.

## Checks

- Tests before code; the app's and the mod's whole suites after each stage.
- Each stage in the real window at 1440 and 900, by keyboard too.
- Deliberate breakages for the rules above, to see the tests catch them.
- The packaged Windows app starts and opens a terminal, since that part has a native piece.
