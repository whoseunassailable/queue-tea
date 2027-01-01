# The Academy: entry, states and action rules

> Since 2026-12-31 the helpers live beside each realm's chat. Tea-ch's card became its menu on Home, and the Academy is at `/academy`, which the command palette opens too, since no page above it is left. Since 2027-01-01 its heading is "Tea-ch's Academy", its role reads **Lessons**, and **Import evidence…** is called **Import a finished quest…**. Pressing a realm in the sidebar opens that realm's Home, so open the Academy again from there. The rest stands.

Design record for TCH-15 (`t-c0262623`), 2026-12-16. **State:** built.
TCH-16 exposes the engine calls it needs and TCH-17 built the screen; what
differs is in [the architecture](tea-ch-architecture.md#what-differs-from-the-design). The
learning rules behind every state come from
[tea-ch-architecture.md](tea-ch-architecture.md); this record decides only
where the Academy lives, what it shows in each state, and exactly when each
action can be used. Words in quotes are the copy the user reads; they move to
the app's localisation file when the screen is built.

## 1. Where it lives

The Academy is Tea-ch's workspace for one realm: the evidence it learned from,
the lesson drawn from it, and the comparison that shows whether the lesson
helped. It is one screen, opened from Tea-ch's card in the Guild Hall, the same
way Tea-cide's card opens Tea-cide's workspace.

| Decision | Choice | Why |
| --- | --- | --- |
| Entry | A seventh card in the Guild Hall, Tea-ch, with **Open the Academy ›** where the other cards have their order box | Helpers live in the Guild Hall, and the hall already works with the realm picked in the sidebar. Tea-ch takes no free orders: it learns from evidence you pick, so a box for orders would invite one it can't follow. |
| Route | `/guild/academy`, nested under the Guild Hall it opens from, declared in the routes file beside `/guild/tea-cide` | A route names its screen and nests under the one it opens from. The sidebar keeps Guild Hall highlighted on it, as it does for Tea-cide. |
| No top-level route | No `/academy`, `/tea-ch` or `/learning`; no sidebar row, no command-palette "Go to" entry, no old path to redirect | The Academy belongs to one helper. A second way in would be a second place to keep in step, and the sidebar's pinned rows are for app-wide pages. |
| Realm scope | The realm picked in the sidebar. Switching realm reloads the screen for the new realm and clears what was picked | Every record carries its realm key; another realm's evidence, lessons and runs are never shown or touched. |
| Not a quest helper | Tea-ch is not offered on quests and has no @-mention to copy | It learns between quests rather than working on one, and nothing in Claude Code can be asked for by that name. |
| Other ways in | A toast when a comparison finishes while you are elsewhere, with **Open the Academy**, which picks the realm the result belongs to before opening it | The result is worth seeing when it lands, and the toast is how Tea-cide's captures already point back to its workspace. |

### Tea-ch's card in the Guild Hall

The card follows the other six: Tea-ch as a lidded cup (in a graduation cap), the name, the
role chip **Learning**, the state chip, the speech bubble, the summary and the
link. Its bubble says the most useful thing in the realm, first match wins:

| Situation | Bubble | State chip |
| --- | --- | --- |
| A comparison is running in this realm | "Comparing: pair 3 of 7." with a spinner, and **Stop** | At work |
| A comparison is running in another realm, or no realm is picked | "Comparing in Gait-feedback. One comparison runs at a time." with **Stop** | At work |
| A run was interrupted and its cleanup is unchecked | "A comparison was interrupted. Check its cleanup before the next one." | Stuck |
| No realm picked | "Pick a realm in the sidebar, and I'll show you what I've learned there." | Ready |
| Reading | "Checking the Academy…" with a spinner | Ready |
| A result arrived since you last opened the Academy | "Result ready: Inconclusive." (the outcome's word) | Done |
| Lessons wait for review | "2 lessons wait for your review." | Ready |
| Evidence but no lessons | "3 pieces of evidence, no lesson yet." | Ready |
| Nothing imported | "Nothing to learn from yet." | Ready |
| The read failed | "I couldn't read the Academy. Open it to try again." | Stuck |

Under the summary: "Tea-ch takes no orders: it learns from evidence you pick in
its Academy." then **Open the Academy ›**. The link works with no realm picked;
the screen then asks for one.

Stop sits on the card because a comparison is the one Tea-ch job that holds the
machine, and the Guild Hall is where every other helper is stopped. It is the
same Stop as the Academy's and follows the same rule (section 4): it shows
whenever a comparison runs, whichever realm is picked, or none.

## 2. The screen

Three panes under the header, the pattern Tea-cide's workspace already uses:
a list on the left, what you picked in the middle, and the comparison on the
right. The wide panes work as they do there; the narrow layout and the keys
differ, as described below.

```
1440 px · a reviewed practice lesson, its comparison finished
┌──────────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ ‹ Guild Hall                                                                                                     │
│ Academy   {Learning} {Ready}                                                                                     │
│ Tea-ch learns from Gait-feedback's finished quests. Nothing it learns is used until you approve it.              │
│                                                                                                                  │
│ ┌──────────────────────────────────────────────────────────────────────────────────────────────────────────────┐ │
│ │ Reviews use the original profile.                                                                            │ │
│ │ Model ● llama3.2 ready  ·  Evaluator ◐ Practice only  [ Connect BrewMark… ]  ·  12 of 256 MB                 │ │
│ └──────────────────────────────────────────────────────────────────────────────────────────────────────────────┘ │
│ ┌ [Evidence 2] [Lessons 1] ──────┐ ┌ Lesson ─────────────────────────────────┐ ┌ Comparison ───────────────────┐ │
│ │▍Check the pane shows the pick  │ │ {Reviewed} {Synthetic}                  │ │ {Inconclusive} {Synthetic}    │ │
│ │   Reviewed · Inconclusive      │ │ Check the pane shows the pick           │ │ Practice run · 16 Dec 14:02   │ │
│ │   {Synthetic}                  │ │ For Gait-feedback · reviews             │ │                               │ │
│ │                                │ │                                         │ │ What moved                    │ │
│ │                                │ │ When       reviewing a details pane     │ │ Better 4 · Worse 0 · Same 2   │ │
│ │                                │ │            that follows a selection     │ │ Didn't count 1: timed out     │ │
│ │                                │ │ Do         select A then B, and check   │ │ Must-keep checks: all held    │ │
│ │                                │ │            the details belong to B …    │ │ 41 s · memory not reported    │ │
│ │                                │ │ Not when   the view loads at once       │ │                               │ │
│ │                                │ │ Look again when selection or loading    │ │ Why it's inconclusive         │ │
│ │                                │ │            rules change                 │ │ Practice runs use canned      │ │
│ │                                │ │                                         │ │ answers, so they show the     │ │
│ │                                │ │ ▸ What changes in the profile  +5 lines │ │ steps work, not that the      │ │
│ │                                │ │ ▸ Learned from 1 piece of evidence      │ │ lesson helps.                 │ │
│ │                                │ │                                         │ │                               │ │
│ │                                │ │                                         │ │ [ Approve and activate… ]  ⊘  │ │
│ │                                │ │                                         │ │ Practice results can't be     │ │
│ │                                │ │                                         │ │ approved.                     │ │
│ │ [ Import evidence… ]           │ │ [ New draft from this ]  [ Reject… ]    │ │ [ Run again… ]  ▸ Earlier 1   │ │
│ └────────────────────────────────┘ └─────────────────────────────────────────┘ └───────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

- **Header:** back to the Guild Hall, the title, Tea-ch's role and state chips,
  and one line naming the realm and the promise that nothing is used until
  Rohan approves it.
- **The readiness strip** sits between the header and the panes and says,
  in one place, what Tea-ch can do right now: which profile the realm uses for
  each helper role (one line per role that has profiles; V1 has one), the local
  model, the evaluator and the realm's Academy space. **Roll back…** sits on
  the profile line when a lesson profile is in use. Each chip is a word and a
  shape, never colour alone: ● ready, ◐ partly or checking, ○ missing,
  ⚠ needs attention.
- **Left, the list:** two tabs, Evidence and Lessons, with counts.
  Evidence rows show the title, the source chip (Observed, Reported or
  Synthetic) and what the diagnosis found. Lesson rows show the trigger as the
  title, the lesson's status and the latest comparison's outcome.
  **Import evidence…** stays at the foot of the Evidence tab.
- **Middle, what you picked.** Evidence: where it came from, the redacted
  preview, the diagnosis with its alternative causes and the check that could
  prove it wrong, and the lessons drawn from it. A lesson: its trigger, what to
  do, when not to, when to look at it again, its scope, the exact change to the
  profile folded under **What changes in the profile**, and the evidence it
  came from.
- **Right, the comparison** of the picked lesson: its run while it runs, then
  the result: the outcome, what moved, the must-keep checks, time and resources
  (anything not measured says "not reported"), and why the next action is or
  isn't available. Earlier attempts fold under **Earlier**. With evidence
  picked, the right pane is not shown and the middle takes its width.
- **Synthetic** is always visible as a chip on the evidence, the lesson and the
  result it touches, in words and not only colour, and practice results say
  "Practice run" where a real one says "Comparison".

```
The comparison pane while it runs, and once stopped
┌ Comparison ───────────────────┐   ┌ Comparison ───────────────────┐
│ {Running}                     │   │ {Stopped}                     │
│ ◐ Comparing pair 3 of 7       │   │ You stopped it at pair 3 of 7.│
│   The lesson's turn on task 3 │   │ Its record is kept, and it    │
│ ▰▰▰▱▱▱▱  4 min of 20 at most  │   │ won't start again on its own. │
│ 5 of 14 model calls           │   │                               │
│                               │   │ [ Run again… ]  ▸ Earlier 1   │
│ [ Stop ]  ⌘.                  │   │                               │
│ The lesson and both profiles  │   │                               │
│ are locked while it runs.     │   │                               │
└───────────────────────────────┘   └───────────────────────────────┘
```

### Narrow window

Below 1100 px one pane shows at a time. Tea-cide switches between its panes
with a three-way switch; the Academy drills in instead, because its panes
follow from what you pick. The list fills the width; picking a row opens it
in place with **‹ All evidence** or **‹ All lessons** above it, and a lesson's
comparison follows the lesson in the same column rather than becoming a third
pane.

The sidebar stays until 760 px, so at 900 px the screen has about 650 px. A
footer that sticks to the bottom of the window holds one thing: **Stop** while
a comparison runs, otherwise the picked item's next action with its reason
when blocked (Mark reviewed on a draft, Run comparison on a reviewed lesson,
Approve and activate… or Run again… on a finished result). Every other action
stays where it sits in the pane. The readiness strip folds to one line of
chips, a word and a shape each ("Original profile", "● Model", "◐ Practice
only", "12 of 256 MB"); a part that needs attention also shows its full
sentence and its link under the chips, wrapping rather than cutting a word.
Below 760 px the sidebar folds away as on every screen.

```
900 px with the sidebar shown, about 650 px for the screen · a lesson opened from the list, scrolled to its comparison
┌──────────────────────────────────────────────────────────────┐
│ ‹ Guild Hall                                                 │
│ Academy  {Learning} {At work}                                │
│ Original profile · ● Model · ● BrewMark · 31 of 256 MB       │
│ ‹ All lessons                                                │
│ ┌──────────────────────────────────────────────────────────┐ │
│ │ {Reviewed}  Check the pane shows the pick                │ │
│ │ …                                                        │ │
│ │ Comparison  {Running}                                    │ │
│ │ ◐ Comparing pair 3 of 7 · 4 min of 20 at most            │ │
│ │ 5 of 14 model calls                                      │ │
│ ├──────────────────────────────────────────────────────────┤ │
│ │ [ Stop ]  ⌘.       The lesson is locked while it runs.   │ │
│ └──────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────┘
```

## 3. States

Every pane that waits shows where it is, never a blank or silent screen. The
loading line appears after 150 ms, as on every screen. Failures say what went
wrong and how to put it right, in plain words, with **Try again**; the
exception's own text goes to the log, never to the screen.

### The screen

| State | What shows |
| --- | --- |
| No realm picked | The header, then "Pick a realm in the sidebar to see what Tea-ch learned there." |
| The picked realm's record can't be read | The header, then "Gait-feedback's record can't be read, so its Academy can't open." with **Open Gait-feedback's page**, which says how to mend it. |
| Loading | "Reading the Academy for Gait-feedback…" with the spinner, in place of the panes. |
| Partly loaded | The list arrives before the model and evaluator checks finish. Those chips say "Checking the model…" and "Checking BrewMark…" with the spinner; the list can be used, and actions that need them wait (section 4) with that reason. |
| Done but empty | "Nothing to learn from yet. Import a finished quest, or try the practice example to see how a lesson is tested." with **Import evidence…** and **Add the practice example**. |
| Failed to read | "The Academy for Gait-feedback couldn't be read. Its files may be busy or damaged; try again, and if it keeps failing, the log says which file." with **Try again**, in place of the panes. The readiness strip still shows. |
| Changed elsewhere | When the Academy's records change on disk (a run finishing, another window), the screen reloads them in place. What was picked stays picked; a field being edited keeps its text. If the picked item is gone: "This was deleted elsewhere." with **‹ All evidence**. |
| Nothing picked | The middle says "Pick evidence to see its diagnosis." or "Pick a lesson to see it and its comparison.", and the right pane is not shown. |
| Realm switched | The screen reloads for the new realm and clears the pick. A run in the old realm keeps going and shows on the strip as "Tea-ch is comparing in Gait-feedback." |

### The readiness strip

| Part | States, with their words |
| --- | --- |
| Profile in use | "Reviews use the original profile." · "Reviews use lesson profile L-3, since 12 Dec." with **Roll back…** · "Rolling back…" with the spinner · "Lesson profile L-3 is on hold: evidence it learned from was deleted. Roll back or review it again." (⚠) |
| Model | "● llama3.2 ready" · "◐ Checking the model…" · "○ No local model found. Install one with Ollama; reading and importing still work." · "○ Ollama isn't running. Start it, then check again." with **Check again** · "⚠ llama3.2 isn't verified on this Mac yet, so real comparisons are off here." |
| Evaluator | "● BrewMark ready" · "◐ Checking BrewMark…" · "◐ Practice only: connect BrewMark for real comparisons" with **Connect BrewMark…** · "○ BrewMark can't be reached. Practice comparisons still work." with **Check again**. **Connect BrewMark…** opens the realm's settings page at its evaluator setting; the setting itself is TCH-16's. |
| Space | "12 of 256 MB" · "240 of 256 MB: nearly full" (⚠) · "Full: delete old evidence to make room." (⚠) |
| Busy elsewhere | "Tea-ch is comparing in Gait-feedback." with **Stop** · "Tea-ch is comparing in another Queue-tea window." · "A comparison was interrupted. Check its cleanup before the next one." (⚠) with **Check cleanup** |

### Evidence

| State | What shows | Source chip |
| --- | --- | --- |
| Importing | The row with the spinner: "Importing and diagnosing…" | as chosen |
| Diagnosed | The likely cause, its alternatives, and the check that could prove it wrong | Observed · Reported · Synthetic |
| Needs checking | "The cause is unknown. Run this check, then import what it shows as new evidence:" and the check | any |
| Quarantined | "Set aside: " and why, in words ("the run failed before the model answered", "the receipt doesn't match its experiment"). It is kept for the record and never learned from. | any |
| Deleting | The row with the spinner: "Deleting…" | any |

Diagnosis runs on import with the fixed rules, so there is no separate step and
no model is needed for it. Missing parts of a trace say "Not recorded", never a
guess.

### Lessons

| Status | What shows |
| --- | --- |
| None yet (the Lessons tab) | "No lessons yet. Pick diagnosed evidence and choose Draft lesson." with **‹ Evidence** |
| Draft | The fields filled in from the diagnosis, with **Edit**, **Mark reviewed** and **Reject…**; while editing, **Save** and **Cancel** |
| Reviewed | Read-only, with **New draft from this** and **Reject…**. The comparison pane offers **Run comparison** or **Import results…** |
| In use | "In use for reviews since 12 Dec." and the result that qualified it, with **New draft from this** |
| On hold | "Evidence this lesson learned from was deleted. It isn't used until you review it again." with **Review again** |
| Rejected | "Rejected on 14 Dec. Kept for the record; Tea-ch won't use it." No actions. |
| Superseded | "Replaced by L-5 on 15 Dec. Kept for the record; Tea-ch won't use it." No actions. |

### Comparisons

| State | What shows |
| --- | --- |
| None yet | "Not compared yet." and the action that starts one, or why it can't start yet (section 4) |
| Starting | "Starting: checking the model and locking the lesson…" with the spinner |
| Running | The phase ("The original's turn on task 3", "The lesson's turn on task 3", "Waiting for BrewMark's scores"), pairs done of the total, time used of the cap, model calls of the cap, **Stop** |
| Stopping | "Stopping…" with the spinner; Stop can't be pressed again |
| Stopped | "You stopped it at pair 3 of 7. Its record is kept, and it won't start again on its own." |
| Interrupted | "Interrupted at pair 3 of 7: Queue-tea closed while it ran." or "…: the model didn't stop within 5 seconds." Then "No other comparison can start until its cleanup is checked." with **Check cleanup** |
| Qualified | "Qualified: it helped on enough independent tasks, and broke nothing that must hold." |
| Regressed | "Worse: it made 2 results worse." or "Worse: it broke a must-keep check: the details must belong to the item picked." The losing result is kept. |
| Unchanged | "No change: every result came out the same." |
| Inconclusive | "Inconclusive: too few independent task families to tell." For practice runs: "Practice runs use canned answers, so they show the steps work, not that the lesson helps." For a real exploratory run: "Exploratory: no qualification policy is locked yet." |
| Invalid | "Didn't count: " and the reason ("the model wasn't available", "it ran past its 20-minute limit", "a receipt couldn't be checked"). No claim about the model is made. |
| Contaminated | "Can't count: protected answers reached the run. It needs a fresh set of protected tasks." |
| Receipt set aside | "BrewMark's receipt was set aside: " and why ("it was for another experiment", "its version is unknown"). |

Every result shows the same parts in the same order: outcome, what moved
(better, worse, same, didn't count, each as a number), the must-keep checks,
time and resources, provenance (model, evaluator and both profile fingerprints,
folded), then why the next action is or isn't available.

## 4. Action rules

Each action below lists every condition it needs, in the order they are
checked. When one fails, the action stays visible and the **first** unmet
condition's sentence shows directly under it, linked to it for screen readers.
A blocked button is marked unavailable rather than removed or greyed into
silence: it stays in the tab order, and pressing it keeps focus on it and
reads its reason out again.
Conditions are checked on screen for the reason and again by the app's main
process when the action arrives. If they no longer hold there, nothing changes
and the reply says why in the same words.

Every action carries the realm and the version of what it acts on. Two refusals
apply to all of them and are not repeated below:

- Realm switched since the screen read it: "You switched realms, so nothing changed. Try again in Gait-feedback."
- The item changed since the screen read it: "This changed since you opened it. It's been reloaded; look again and retry."

Stop is exempt from both. It names the run, not the realm or a version, and a
run's record moves on with every pair, so Stop always reaches the run it was
pressed for, whichever realm is picked.

| Action | Where | Needs, in order | Blocked, it says | What it does |
| --- | --- | --- | --- | --- |
| Open the Academy | Tea-ch's card | nothing | — | Opens `/guild/academy`. |
| Import evidence… | Evidence tab foot, empty state | 1. Space below the cap | 1. "The Academy is full. Delete old evidence to make room." | Opens the import sheet (below). |
| Add the practice example | Empty state, Evidence tab foot while it isn't imported | 1. Space below the cap · 2. Not already imported | 1. as above · 2. hidden once it is in the list | Imports the built-in selection/details fixture labelled Synthetic. |
| Draft lesson | Picked evidence | 1. Diagnosed, not quarantined or needing a check · 2. The cause is one a lesson can address (missing context, missing knowledge, missed workflow step, tool misuse, unclear requirement) · 3. No draft from this evidence already | 1. "The cause is unknown. Run the check above first." or "Set-aside evidence can't teach a lesson." · 2. "A lesson can't fix this cause: " + the cause ("the runtime failed", "the task itself was broken", "it's beyond what this model can do"). · 3. "There's already a draft from this evidence." with a link to it | Creates a draft filled in from the diagnosis and opens it. |
| Edit | Draft lesson | 1. Status Draft | hidden past Draft | Makes the fields editable in place (form rules below), with **Save** and **Cancel** in place of Edit. |
| Save | Draft being edited | 1. Every field valid | The fields' own errors, under each field | Saves the draft and leaves editing. |
| Cancel | Draft being edited | nothing | — | Drops the unsaved changes and leaves editing. |
| Mark reviewed | Draft lesson | 1. Not being edited · 2. Every field valid | 1. "Save or cancel your changes first." · 2. the fields' own errors, under each field | Draft → Reviewed. The lesson is locked from here on; a change means a new draft. |
| Reject… | Draft or Reviewed lesson | 1. Not in a running comparison | "The lesson is locked while it runs." | Confirms "Reject this lesson? It stays in the record, and Tea-ch won't use it." Then → Rejected. |
| New draft from this | Reviewed, In use or On hold lesson; called **Review again** when On hold | 1. No draft from this lesson already | "There's already a draft from this lesson." with a link to it | Opens a new draft with the same fields. This lesson stays as it is until the new one is approved, which marks it Superseded; an on-hold profile stays out of use until a new comparison qualifies and is approved, or Rohan rolls back. |
| Run comparison | Comparison pane of a lesson | 1. Lesson Reviewed · 2. The model and evaluator checks have finished · 3. A model ready and verified on this computer, or the lesson is Synthetic · 4. An evaluator ready, or the lesson is Synthetic · 5. No comparison running anywhere · 6. No interrupted run waiting for its cleanup check · 7. Space below the cap · 8. Every limit can be enforced · 9. No protected answers reached an earlier run, or the lesson is Synthetic | 1. "Mark the lesson reviewed first.", or "Review the lesson again first." when it is On hold · 2. "Checking the model and BrewMark…" · 3. the model chip's sentence · 4. the evaluator chip's sentence, with **Connect BrewMark…** · 5. "Tea-ch is already comparing in Gait-feedback. One comparison runs at a time." with **Stop** · 6. "Check the interrupted run's cleanup first." · 7. "The Academy is full. Delete old evidence to make room." · 8. "This model can't be held to the time and size limits, so it can't run here." · 9. "Protected answers reached an earlier run. BrewMark needs a fresh set of protected tasks first." | Locks the lesson and both profiles, then runs. A Synthetic lesson runs against the practice model and evaluator, never a real one. |
| Import results… | Comparison pane of a lesson | 1. Lesson Reviewed · 2. Evaluator connected | 1. "Mark the lesson reviewed first." · 2. the evaluator chip's sentence, with **Connect BrewMark…** | Imports a receipt BrewMark wrote for this lesson. A receipt that doesn't check out is set aside with its reason. |
| Stop | Comparison pane, narrow footer, Tea-ch's card, the strip's busy line, a blocked Run comparison, ⌘. | 1. A comparison is running | hidden when none is | Asks the run to stop at once, no confirmation, whichever realm is picked. Shows Stopping, then Stopped; Interrupted if cleanup isn't confirmed within 5 seconds. |
| Run again… | Comparison pane once a run has ended, whatever its outcome, unless the lesson is In use, Rejected or Superseded | 1. Every Run comparison condition | as Run comparison | Asks "Why run it again?" (required: "Reason is required.") and starts a new attempt. The old one stays under Earlier, and the reason is kept with the new one. |
| Check cleanup | Strip and comparison pane, Interrupted only | 1. Nothing else checking | "Checking…" | Confirms the model process is gone. Done: "Cleaned up. Comparisons can run again." Not done: "The model is still running. Quit Ollama, then check again." |
| Approve and activate… | Every finished comparison | 1. Not Synthetic · 2. Outcome Qualified · 3. The receipt checked out · 4. No evidence behind it was deleted · 5. The profile in use is still the one it was compared against · 6. No approval or rollback saving | 1. "Practice results can't be approved." · 2. The outcome's own sentence ("Inconclusive: too few independent task families to tell.") · 3. "BrewMark's receipt was set aside, so this result can't be approved." · 4. "Evidence behind this result was deleted. Review the lesson again." · 5. "The profile in use changed since this ran. Run it again against the current one." · 6. "Saving another change…" | Confirms (below), then switches the realm's profile for that role and records the approval in one save. |
| Roll back… | Profile line of the strip | 1. A lesson profile in use · 2. No approval or rollback saving | 1. hidden with the original in use · 2. "Saving another change…" | Confirms (below), then restores the exact profile used before, with a new record entry. A running comparison keeps the profiles it started with. |
| Delete evidence… | Picked evidence | 1. Not in a running comparison | "It's part of the running comparison. Stop it first." | Confirms (below), then deletes its stored text, keeps a short record that it existed, invalidates the results that depended on it, and puts the lessons drawn from it On hold. |

### The sheets and dialogs

- **Import evidence.** Pick one source: a finished quest from this realm (only
  finished ones are listed, newest first) or the practice example. The quest
  list shows "Reading Gait-feedback's finished quests…" with the spinner while
  it loads; with none, "No finished quests in Gait-feedback yet. Finish one, or
  import the practice example."; and if it can't be read, "Gait-feedback's
  quests couldn't be read. Try again, and if it keeps failing, the log says
  why." with **Try again**, while the practice example stays available. Then a
  preview of every field that would be stored, each with a tick to leave it
  out, and anything that looks like a secret already left out and marked
  "Left out: looks like a key". Choose how it was seen: Observed (the quest's
  own record shows it), Reported (you saw it happen) or, for the practice
  example only, Synthetic, which can't be changed. **Import**. Errors, under
  their field: "Quest is required." · "How it was seen is required." · "Keep
  at least one field." Already imported: "Already imported on 12 Dec." with
  **Open it**, and nothing is added. The quest's own record is never changed.
- **Lesson fields.** When\*, Do\*, Not when\*, Look again when\*. Scope is
  shown, not edited ("Gait-feedback · reviews"). Each checked when it loses
  focus and all on Mark reviewed: "When is required." and so on; the four
  together over 2 KB: "Keep the lesson under 2 KB; it's 2.4 KB now." shown
  under the last field.
- **Approve and activate.** "Use lesson L-3 for reviews in Gait-feedback?" then
  "Now: the original profile (a1b2…) → After: lesson profile L-3 (c3d4…)" and
  "Roll back any time from the Academy." **Approve and use it** / **Cancel**.
- **Roll back.** "Go back to the original profile for reviews in
  Gait-feedback?" then "Now: L-3 (c3d4…) → After: the original (a1b2…)".
  **Roll back** / **Cancel**.
- **Delete evidence.** "Delete this evidence?" then what depends on it: "1
  lesson and 2 results learned from it. The results will no longer count, and
  lesson profile L-3, which is in use, goes on hold until you review it." when
  that is so. **Delete** / **Cancel**.
- A one-off action that fails (import, approve, roll back, delete) shows its
  failure in a dialog: what didn't happen, that nothing changed, and **Try
  again**. A refused action (the two refusals above, a stale approval) says so
  in the same dialog, and nothing has changed.

## 5. Keys and focus

| Key | Does |
| --- | --- |
| ↑ ↓ | Move through the list |
| Return | Open the picked row (at narrow widths it replaces the list) |
| Esc | Close a sheet or dialog; at narrow widths, back to the list |
| ⌘↩ | Run comparison, or Run again… once a run has ended. Blocked, focus moves to that button and its reason is read out |
| ⌘. | Stop the running comparison |

↑ ↓ and Return do nothing while you type in a field. ⌘↩ and ⌘. work while
you type, as ⌘↩ does in Tea-cide's workspace, but never move focus out of the
field: a blocked ⌘↩ reads its reason out instead. No key acts while a sheet or
dialog is open, except Esc.

- Opening the screen puts focus on the first row, or on the empty state's
  **Import evidence…**.
- At narrow widths, opening a row moves focus to its title; **‹ All
  evidence** puts it back on the row it came from.
- Sheets and dialogs keep focus inside, open on their first field or on
  Cancel for anything that deletes or changes the profile in use, and return
  focus to the button that opened them.
- A run's progress and its result are announced politely, without moving
  focus. Stop keeps focus as it turns into Stopping.
- When an action removes the button that was pressed, focus never falls to
  the page. Mark reviewed, Save, Cancel, Reject and Stopping turning Stopped put
  it on the pane's new status line, which reads out what happened. Run
  comparison and Run again hand it to Stop, which takes their place; New draft
  from this, to the draft's first field. Deleting evidence moves it to the next
  row in the list, or to the empty state's **Import evidence…** when none is
  left.
- A realm switch puts focus on the screen's title.
- With reduced motion or Calm mode the progress bar and Tea-ch stay still;
  the words carry the state.

## 6. Out of scope here

The engine calls are TCH-16's; the build, its tests and its screenshots are
TCH-17's. An animated Academy is after V1.

TCH-22 added two things to these screens. A draft chooses **One instruction** or
**Steps, in order** above its fields. **Qualified for** is a closed panel under
the panes: a table of helper, kind of task and standing, in words with ● or ○
beside them, and nothing to press.

TCH-23 added **Learning from finished quests**, a second closed panel under that one.
Off, it says what turning it on keeps and never keeps, with one button. On, it has the
last sorting, **Pause sorting** and **Turn off**, the list **Worth a look** with the
reason in words, and **Everything kept** with a delete on each row.
