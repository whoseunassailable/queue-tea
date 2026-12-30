# Tea-ch V1: release review

Written on 2026-12-30 for the version that adds this file. It says what V1
has to do, what shows that it does, and what is still open.

**Decision:** not made yet. It's Rohan's, and this file doesn't stand in for
it. Write the decision, the date and the version here when it's made.

## What V1 has to do

| Requirement | State | What shows it |
| --- | --- | --- |
| Run or import a real comparison marked by another program | Met on Windows, outside the app | The first pilot: [tea-ch-pilot.md](tea-ch-pilot.md). The app imports it; it can't start one |
| Read the reasons for its result | Met | The result, its families, the gain with its range, the cost and every blocker, under the lesson |
| Activate only a profile that may be activated | Met, and nothing real may be yet | Every approval path is refused in tests without a protected evaluator. Approving works in tests with an evaluator made for them |
| Roll back to exactly the profile before | Met in tests | Same: no real profile has been activated |
| Repeat a real comparison | Met | Two runs of the same sealed plan gave the same 140 answers |
| Checks on every system it's released for | Windows only | macOS hasn't been run at all |
| A quick start, privacy, limits, failures, rollback | Met | [tea-ch-guide.md](tea-ch-guide.md) |

A lesson that loses doesn't block a release: the engine is meant to say no. A
broken way of measuring would.

## Test results

On Windows 11, Node 26.15.0 and Claude Code 2.1.358, on 2026-12-30:

| Suite | Result |
| --- | --- |
| App (`npm test`) | 3,623 passed, 72 skipped, 0 failed |
| Plugin (`claude plugin test .`) | 1,095 passed, 0 failed |
| Tools (`node --test tools/*.test.mjs`) | 43 passed, 1 skipped, 0 failed |
| Academy in the built app (`npx playwright test e2e/academy.e2e.ts`) | 7 of 7 passed |
| Types, app and plugin | No errors |
| Layers (`node tools/check_layers.mjs`) | No errors |
| `claude plugin validate .` | Passes with one warning: `CLAUDE.md` in the root isn't loaded as context by the plugin, which is intended |

Skipped tests are the ones for another system, and the ones that ask a real
model or run real Git and only start when told to. Eleven of the optional Git
tests (`QUEUE_TEA_GIT_TESTS=1`) fail on Windows. They failed before Tea-ch's
work too, and none of them touches it.

**The other window tests weren't usable on Windows.** They were written for a
Mac: many press ⌘ keys, and some start the real Claude and Codex because their
stand-ins are Mac scripts. One run was cut short after nine minutes with many
failures.

Seven of those files start no agent, so their 177 tests were run on this
version and on `main` without the Academy:

- 13 tests in `shell.e2e.ts` fail on both.
- One in `pages.e2e.ts`, about the header's buttons, fails in three runs of
  seven on both. Another, about the orb's label, failed once in seven runs
  here, and fails on both when run by itself.
- One was out of date: it counted six cards in the Guild Hall, and the Academy
  is the seventh. It's corrected, and passes.
- The rest pass on both.

The files that start an agent weren't compared.

## Blocks a release

- **macOS:** no check has been run there. Don't offer real comparisons on a
  Mac until the ones in
  [Checked on each system](tea-ch-architecture.md#checked-on-each-system) pass.

## Doesn't block it, but say it

- No evaluator is protected, so no real lesson can be approved.
- Nothing outside the Academy uses an approved profile.
- A real comparison needs a script and a second Ollama.
- Only the practice example can become a lesson from the screen.
- TCH-19 raised what one comparison may use: 200 calls instead of 14, 16,384
  tokens an answer instead of 1,024, five minutes a call instead of one, and
  four hours in all instead of twenty minutes. A thinking model couldn't finish
  its answers under the old ones.

## Before saying yes

1. Open the Academy, do the quick start in the guide, and see that the result
   can't be approved.
2. Import the pilot's `academy.json` and read its result.
3. Decide whether Windows alone is enough for V1.
