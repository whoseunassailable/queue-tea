# Helper policies

When each helper runs, how a quest's test profile decides which ones it needs, what each is told when it starts and what Queue-tea keeps of its report, what happens when one fails, and what Queue-tea measures about them. The helpers themselves are described in [Helpers](spec.md#helpers); the profiles in [Test profiles](spec.md#test-profiles).

## When each helper runs

A new quest has all four quest helpers on: Mocha Mockup, Tea-DD, Chai-pter and Commit Chai-n. Its test profile decides which of them run. The **Helpers** chips in the quest pane only take one out: a chip turned off keeps that helper out whatever the profile. An older quest keeps the chips it was saved with.

| Helper | Policy | When it runs |
| --- | --- | --- |
| Tea-DD (`queue-tea:tea-dd`) | Automatic | Picks the profile when none is set, and is the one helper that can start before there is one. Writes and runs the tests at Standard and up. At Quick, Claude runs the Quick checks itself |
| Mocha Mockup (`queue-tea:mocha-mockup`) | Automatic | At Deep and Critical: the design comes before the code |
| Chai-pter (`queue-tea:chai-pter`) | Automatic | At Standard and up, once behaviour changes |
| Commit Chai-n (`queue-tea:commit-chai-n`) | Automatic | At Deep, Critical and Release: it prepares the commits once the acceptance criteria are met and the tests pass. At Quick and Standard there is one commit, and Claude proposes it itself (`propose_commit`, in Assisted Git mode) |
| Tea-concile (`queue-tea:tea-concile`) | Manual | A skill, not a subagent. Only when a merge stops on conflicts and Rohan asks Claude to resolve them ([Helpers](../README.md#helpers)) |
| Tea-cide (`queue-tea:tea-cide`) | Automatic | At Standard, Deep and Critical, when the quest changes what a screen shows: it tastes Mocha Mockup's mockups before code, then the built screens, between Mocha Mockup and Tea-DD. Skipped at Quick and Release. Its audits without a quest still run only when Rohan starts one in the Guild Hall ([tea-cide.md](tea-cide.md)) |

The policies live in `hooks/shared/records/domain/services/helper_policy.ts` (`HELPER_POLICIES`), with the table of which helpers each profile skips (`SKIPPED_AT`). Rohan can still @-mention any helper or name it in his message, or give it an order in the Guild Hall, whatever its policy ([When Queue-tea turns a start away](#when-queue-tea-turns-a-start-away)).

## Routing by profile

A quest's brief, which Claude reads on every reply, carries one line for each helper it should use, in work order: Mocha Mockup, Tea-DD, Chai-pter, Commit Chai-n.

1. **Classify first.** While a quest has a helper on and no profile yet, the brief starts with: "First classify the change: pick its test profile (set_test_profile says which is which) and record it before you design or write code, so only the helpers it needs run." The `set_test_profile` description carries the five profiles, so Claude can pick one without starting Tea-DD. Until a profile is recorded, Tea-DD is the only helper that starts, since it picks one.
2. **Quick sheds them all.** At Quick (only how it looks, its text or its order), the brief drops every helper line and says: "This is a Quick change: implement it, run the Quick checks yourself (the type check, and the changed files' own tests or a look at the screen, as the project's CLAUDE.md names them), then review." It names the helpers that are on but skipped, and asks Claude to fix a doc line that names what changed, such as a label or an order.
3. **Standard and Release shed what they have no stage for.** The brief drops the lines of the helpers the profile skips, and the answer to `set_test_profile` names them: "Recorded Standard on the quest. Run the checks it asks for. Mocha Mockup and Commit Chai-n are not needed at Standard: skip them."
4. **Deep and Critical keep them all.** Every helper that is on keeps its line.
5. **Moving up brings them back.** When a change reaches further, Claude records a higher profile and the skipped helpers' lines return on its next reply.

So moving Notes to the fourth place in the navigation goes classify, implement, Quick checks, review: no Mocha Mockup, Tea-DD, Chai-pter or Commit Chai-n run, even with every chip pressed.

A profile Rohan picks routes the same way as one Tea-DD picks. The same rule decides the done reminder, which asks for Tea-DD, then Commit Chai-n, only when the profile runs them: at Quick it asks for neither, and at Standard only for Tea-DD.

### When Queue-tea turns a start away

When Claude starts a quest helper, Queue-tea checks it first. A helper the quest doesn't need now is turned away before it starts, and the refusal isn't counted as a run. Claude reads why:

| Why | What Claude reads |
| --- | --- |
| A run of the same helper is still at work on this quest | "Tea-DD didn't start: a Tea-DD run is still working on this quest, and its report comes back here when it ends, after a /clear too. Wait for it, or send it a message to change its work." |
| Rohan turned its chip off | "Chai-pter didn't start: Rohan turned it off for this quest. Go on without it; if he names it in a message, it runs." |
| No profile yet, and it isn't Tea-DD | "Mocha Mockup didn't start: classify the change first. Record its test profile with set_test_profile (or have Tea-DD pick it), then only the helpers it needs run." |
| The profile skips it | "Mocha Mockup didn't start: it isn't needed at Standard. Go on without it. If the change reaches further, record a higher profile; if Rohan names it in a message, it runs." |

A run is at work from its start until its turn ends, whether it answered or was stopped, and again while a message Claude sends it has it working. A helper Rohan named in his last typed message always starts, a second run included. Tea-Concile, a Tea-cide audit started from its workspace, and agents that aren't Queue-tea's start without the check, and so does any helper during a `/brew` or `/tea` errand.

## What each helper is told

When a quest helper starts, Queue-tea adds a **From Queue-tea** section to the end of its prompt. It holds:

- the quest's title and the helper's part: what it owns and what it leaves to the others, from `HELPER_PARTS` in `hooks/features/tasks/presentation/constants/tasks_text.ts`. Chai-pter's reads "Make the docs match the changed code. Leave the code and its tests alone."
- the quest's description, cut to 1,500 characters, and its acceptance criteria, numbered
- the test profile and who picked it, or "Test profile: not picked yet."
- every report kept on the quest so far, in work order, under "What the helpers reported so far on this quest. Build on it; don't redo it:". The helper's own last report is marked "(your last run)", and a recommendation Claude has answered for says whether it was carried out
- a last line asking for the findings block

Tea-Concile's prompt gets no section, nor does a Tea-cide audit's from its workspace, nor a helper's during a `/brew` or `/tea` errand. Tea-cide on a quest gets the section with fresh eyes: of the reports it sees only Mocha Mockup's and its own last round, and a last line names the round and the folder of screenshots to read.

## What each helper reports

Each quest helper ends its report with a `queue-tea-findings` block, as its file in `agents/` describes: a JSON list of entries such as `{ "kind": "recommendation", "text": "Check the date before reading the old record." }`. A recommendation is something Claude should still do on this quest's code, tests or docs; a finding is something Claude should know. Commit Chai-n gives findings only, since Claude doesn't commit. On a quest Tea-cide adds a severity to each entry (`critical`, `high`, `medium` or `low`): Medium or higher is a recommendation Claude fixes before the next round, the rest are findings. From round 2 it reports each earlier entry again with `"fixed": true` or `false`, so Rohan's choice on it carries over. In its workspace it ends with a `tea-cide-audit` block instead, which only that workspace reads ([The finding](tea-cide.md#the-finding)).

When a helper's turn ends with its answer, in the background too, Queue-tea reads the last block in that answer and keeps it as that helper's report on the quest it started for (`helperReports` on the task). It replaces the helper's report before, and lands on that quest even when another one is current by then. Each entry's text is cut to 240 characters; entries of another kind, with no text, or repeated are dropped, and at most 8 are kept. An answer with no block, or a block that isn't a JSON list, leaves the report unread, with nothing to show, and the reason goes to the debug log.

The field is absent until a helper reports, and older records without it read as before. A hand-edited report or entry that doesn't read is dropped, never the task. The quest pane shows the reports under **What the helpers did** ([The recipe panel](recipe-panel.md#what-the-helpers-did)).

While the quest has recommendations, the brief lists them, numbered in work order, and `task_looks_done` needs a `{ implemented, evidence }` entry for each before Rohan is asked. The answers are saved on the reports and summed up beside the done question ([Telling the mod a task looks done](spec.md#telling-the-mod-a-task-looks-done)).

## When a helper fails

A helper counts as run only when its Agent call comes back without an error and without being refused. A call that fails, is refused, or throws doesn't count, so the done reminder still asks for it. A start Queue-tea turns away ([above](#when-queue-tea-turns-a-start-away)) is neither a run nor a failure.

- **The reminder.** When Claude calls `task_looks_done` with every acceptance criterion and recommendation answered ([Telling the mod a task looks done](spec.md#telling-the-mod-a-task-looks-done)), and Tea-DD or Commit Chai-n is on, needed at the profile and hasn't run, the tool answers once: "Tea-DD is on for this task and hasn't run yet. Run it, then call task_looks_done again. If it failed or can't run here, say why in checked when you call again."
- **After one reminder,** Rohan is asked whether the task is done, and the menu's "Claude checked: …" line ends with "Tea-DD is on and didn't run." Nothing is marked done without him.
- **A helper that isn't installed,** or that Claude Code refuses, fails its Agent call, so it is handled the same way: one reminder, then Rohan decides.
- **A helper sent to the background** counts as run when it starts, since Claude reads its result later.

A helper call made during a `/brew` or `/tea` errand isn't counted against the quest.

On Codex, Codex records a helper's run itself with `helper_finished`, and its done reminder follows the same profile rule ([Helpers and companion skills](codex-integration.md#helpers-and-companion-skills)). Passing the helper's whole answer as `report` keeps its findings on the task, as a Claude Code run's are. Codex starts its helpers itself, so Queue-tea doesn't turn any away or add the **From Queue-tea** section. Those runs aren't measured.

## What is measured

Each Queue-tea helper call made for the current quest adds to that quest's `helperUsage` in the record, by helper:

- `runs`: every call that started, failed ones included
- `failed`: the ones that errored or that Claude Code refused
- `timed` and `ms`: how many had a duration, and their total in milliseconds. Claude Code's own duration is used when its answer has one; otherwise Queue-tea's clock from the call to its answer. A background run has none
- `counted` and `tokens`: how many reported tokens, and their total. Claude Code's total is used when its answer has one, else input plus output tokens. When neither is there, the run isn't counted, so `tokens` is never a guess

Averages come from these: `ms / timed` and `tokens / counted`. A hand-edited `helperUsage` that doesn't add up (more failed, timed or counted runs than runs) is dropped for that helper when the record is read. The field is absent until a helper runs. The quest pane shows each helper's runs and failed runs under **What the helpers did**; time and tokens have no view yet, and the dashboard is still to come (Q10.12 in the roadmap).

## Which model runs what

- **The message check** forks the session's own model, so most of the prompt comes from its cache. When there is nothing to fork from, it asks `claude-haiku-5-5` instead ([The message check](spec.md#the-message-check)).
- **The handoff note** forks the session's model.
- **Helpers** run on the session's model. Their agent files set no `model`, so none is switched for a lighter one yet.
