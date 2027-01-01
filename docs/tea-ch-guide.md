# Tea-ch: a guide

Tea-ch turns something that went wrong into one short lesson, then compares
answers with and without it, so you can see whether the lesson helped. It
lives in the Academy: on **Home**, in Tea-ch's **⋯** menu, **Open the Academy**.

Three things to know first:

- **You can't approve a real lesson yet.** Tea-ch only trusts results from a
  marking program that keeps its answers protected, and none is set up.
- **Comparisons started in the app are practice.** A real one runs outside the
  app; you import its results and read them here.
- **An approved lesson would change nothing outside the Academy yet.** No
  helper or review reads the profile in use.

## Quick start

Pick a realm in the sidebar and open the Academy. The practice example takes
about a minute and needs no model.

1. **Add the practice example.** It's a made-up mistake, marked Synthetic.
2. **Draft lesson**, change its words if you like, then **Save**.
3. **Mark reviewed.** The lesson is locked from here on.
4. **Run comparison.** Three tasks, each done with and without the lesson. Stop
   it whenever you like.
5. Read the result: better, worse, the same, or didn't count. A practice result
   can't be approved, and says so.

A finished quest can be imported too: **Import a finished quest…** shows
exactly what would be stored, and lets you leave parts out. Its cause stays unknown, so it
can't become a lesson from the screen yet.

## Real results

**Import results…** reads the file a real comparison leaves
([how to run one](tea-ch-pilot.md)). Tea-ch works every number out again and
refuses the whole file if any part is missing, changed or from another realm.
The lesson opens with its result:

| It says | It means |
| --- | --- |
| Qualified | Better on enough kinds of task, and nothing that must hold broke. Only a protected evaluator can lead here. |
| Inconclusive | Not enough to tell, or good numbers from an evaluator that isn't protected. The sentence says which. |
| Unchanged | It made no difference. |
| Worse | It broke a must-keep check, or lost more than 5% in one family of tasks. A gain elsewhere doesn't make up for it. |
| Didn't count | The run failed or went past its limits. |

Under it are the right answers by family, the gain with the range luck allows,
what both sides cost, and **Why it can't be approved**.

## Approving and rolling back

- **Approve and activate…** opens only for a qualified result. The question
  names the profile in use now and the one after.
- **Roll back…** at the top of the Academy brings back exactly the profile
  that was in use before. Press it again to go back one more. Nothing is
  erased.
- Delete the evidence a lesson came from and the lesson goes **on hold**: it
  stops being used at once, and you can still roll back.

If the Academy won't open, its files still hold everything: see
[When something goes wrong](#when-something-goes-wrong).

## Teaching a way of working

A draft can be **One instruction** or **Steps, in order**: two to eight steps, one
on each line. The model gets them numbered. Steps are for a way of working, such
as "count first, then write, then check". They're compared, approved and rolled
back like any lesson, one change at a time.

Steps are only words. They can't give a helper a tool, another model or more to
spend, whatever they say.

## What a helper is qualified for

**Qualified for**, at the bottom of the Academy, lists each helper and kind of
task that a real comparison was for. It says **Qualified**, with its receipt and
the day it runs out, or **Unknown**, with the reason. It turns to unknown by itself
when the model, the lesson, the rules or the scorer changes, or after 90 days.

It only informs. Queue-tea gives out no work by it, and for now every row reads
unknown, because no evaluator is protected yet.

## Learning from finished quests

**Learning from finished quests**, at the bottom of the Academy, is off until you turn
it on, for one realm at a time. On, it keeps a few facts about each quest you finish
from then on: how its checks ended, which helpers ran or failed, how much advice was
left undone, whether it was harder than expected, and its minutes. It keeps no title,
message, file name or code. It can't say which model did the quest, because Queue-tea
doesn't record that.

Once a day, while Queue-tea is open, it sorts the new ones. Those with a bad sign are
listed under **Worth a look**, where you can **Import…** one as evidence or **Set
aside**. Nothing is imported or approved by itself, and no model is asked.

**Pause sorting** holds the daily sorting and goes on keeping facts. **Turn off** stops
both at once. **Everything kept** shows all of it, and deletes one or all. The facts go
by themselves after 90 days, or when 200 newer ones have come.

## Lessons only where they fit

A profile can give every task all its lessons, or each task only those that
fit. For the second, the profile's own model is first shown the task and each
lesson's **When** and **Not when**, and names the ones that help. So a good
**Not when** keeps a lesson out of tasks that only look alike. At most three
lessons and 4 KB go in. If the model's answer can't be read, the task gets them
all.

It's a change like any other, so it has to be compared first. Such a result
shows under the lesson, with the columns **Always** and **When it fits**. It can
only be made outside the app for now ([how](tea-ch-pilot.md#the-plan)).

## Privacy

- Everything is on this computer, in `.queue-tea/teach` in your home folder,
  one folder a realm. No realm reads another's.
- The Academy sends nothing anywhere. Real comparisons use a model on this
  computer, with Ollama's cloud switched off and checked before every question.
- Text that looks like a password or key is refused. That check can miss one,
  so read the preview before you import.
- Logs hold names and codes, never evidence or lessons.
- **Delete evidence…** deletes its text for good. Lessons and results stay, as
  they hold none of it. An export you saved earlier is yours to delete.
- **Export…** writes the whole Academy of one realm, evidence included, to a
  file you choose. Think before sending it on.

## Limits

| Limit | Value |
| --- | --- |
| Space a realm | 256 MB or 10,000 records. When full, delete evidence to make room |
| One piece of evidence | 32 KB |
| One lesson | 2 KB. Written as steps: 2 to 8, each up to 512 bytes |
| Comparisons at once | One, across all realms and windows |
| A real comparison | At most 200 model calls, 5 minutes a call and 4 hours in all |
| How long a qualification lasts | 90 days from its result |
| Your five rules for a real result | 20 kinds of task; a gain above 10%; at most 5% lost in any family; at most 5% without a score; what the lesson is for named before the run |

## Known failures

- **Real comparisons have no button.** They need a script and a second Ollama.
- **Only the practice example can become a lesson from the screen.** A quest's
  record says what happened, not why.
- **macOS isn't tested.** Reading, importing and practice should work there.
  Real comparisons must not be offered on a Mac until its checks pass.
- **A file someone sealed on purpose can't be told from a real one.** Hashes
  show damage, not who wrote it. Import only files you made or trust.
- **A power cut can lose the last change**, never an earlier one.
- The optional teacher (a model that suggests causes) has no screen. In tests
  its suggestions were weak, and evidence could talk it into a wrong one, so
  nothing acts on them.

## When something goes wrong

| You see | Do this |
| --- | --- |
| A comparison was interrupted | **Check cleanup**. It makes sure nothing is still running, then lets you start again |
| "Ollama isn't running" | Nothing, unless you want a real comparison. Practice and reading don't need it |
| Records don't read | They're kept and never used. Restore the file from a backup, or leave it |
| Full | Delete old evidence |
| The Academy can't be read | Close Queue-tea, copy `.queue-tea/teach` somewhere safe, open it again. The log says which file is at fault |
| You want Tea-ch gone | Close Queue-tea and delete `.queue-tea/teach`. Quests aren't in it |

A Queue-tea from before the Academy never touches this folder, so going back
to one and forward again leaves the Academy as it was.

## Checking it yourself

From the repository, on the version you want to check:

```powershell
claude plugin test .
node tools/check_layers.mjs
npx -y -p typescript@5.9 tsc -p .
cd app
npm ci
npm run typecheck
npm test
npx electron-vite build
npx playwright test e2e/academy.e2e.ts
```

The last one opens the Academy in windows with a home folder of their own; it
never touches yours. **On Windows, don't run `npm run e2e`:** other window
tests stand in for Claude, Codex and the terminal with Mac scripts, which
Windows ignores, so they open real terminals and start the real ones.
[tea-ch-release-review.md](tea-ch-release-review.md) says what these
gave for this version.
