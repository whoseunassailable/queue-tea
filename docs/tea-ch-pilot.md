# Running a real comparison

This compares one installed model with and without a lesson, marked by a
program outside Tea-ch. It is a developer's tool: a gated test in
`app/main/features/teach/data/pilot.live.spec.ts` runs the same engine, gate
and store as the app, against a home folder of its own. The app then reads the
file it leaves, with **Import results…**.

## What it needs

- The model, already installed. Nothing is downloaded.
- A second Ollama on port 11435 with its cloud off. Yours, on 11434, isn't
  touched.
- An examiner: a program that has the questions and their answers.
- A plan, written before the first question is asked.

```powershell
$env:OLLAMA_HOST = '127.0.0.1:11435'
$env:OLLAMA_NO_CLOUD = '1'
$env:OLLAMA_NOPRUNE = '1'
ollama serve
```

Then, from `app` in another window:

```powershell
$env:QUEUE_TEA_PILOT = 'D:\path\to\plan.json'
$env:QUEUE_TEA_PILOT_OUT = 'D:\path\to\a new folder'
npx vitest run main/features/teach/data/pilot.live.spec.ts
```

It leaves `academy.json`, which **Import results…** reads, and `review.json`,
the verdict with its reasons. Without `QUEUE_TEA_PILOT` the test is skipped, so
the ordinary suites never ask a model anything.

## The plan

| Field | What it is |
| --- | --- |
| `run` | The comparison's name. An Academy refuses a different one with the same name |
| `realm`, `realmName` | The realm the results are for |
| `role`, `model`, `prompt` | The profile without the lesson. `prompt` comes first, then the lesson, then the question |
| `evidence` | `source`, and `file`: the text the lesson was learned from |
| `compares` | Leave it out to compare the lesson with none. `picking` compares it in every prompt with it only where it fits |
| `lesson` | `trigger`, `text`, `counterexample`, `reviewWhen`. With `form` as `steps` it is a workflow, and `text` has one step on each line |
| `target` | The families of questions the lesson is for |
| `seed` | The first question's seed. Both sides get the same one |
| `examiner` | `command`, `args` and `folder` |
| `budget` | The limits of each call and of the whole run |

The rules are not in the plan: they are always the strictest five in
`POLICY_FLOOR`, and are sealed with everything else before the first question.

## The examiner

Any program that reads and writes one JSON object a line. It gets no
environment beyond what Windows and Python need to start.

```text
it writes first  {"origin":"…","scorer":"…","suite":"…","split":"held-out","tasks":[{"task":"q-001","family":"…","template":"…","critical":false,"text":"…"}]}
then it reads    {"task":"q-001","output":"what the model wrote"}
and answers      {"task":"q-001","pass":true}
```

`pass` is `null` when it can't say. It is never told which side wrote an
answer. A name it can't be trusted with doesn't help it: only an origin listed
in `PROTECTED_EVALUATORS` may qualify anything, and that list is empty.

## The first pilot

On 30 December 2026: `gpt-oss:20b`, with thinking on, and a four-line lesson
about how many legs a woodlouse, a starfish and a crab have. The questions were
70 new puzzles nobody had used before, marked by their own library's scorer.
The lesson, the questions and the rules were fixed before the first answer.

**The result: inconclusive.** The lesson was tried on 7 kinds of task, and a
real answer needs 20. It can't be approved either, because the marker isn't a
protected evaluator: the same person and the same computer held the answers.

| Family | Without | With |
| --- | ---: | ---: |
| Legs, with the three animals (what the lesson is for) | 10 of 28 | 27 of 28 |
| Legs, with other animals | 17 of 20 | 18 of 20 |
| Other puzzles | 20 of 20 | 20 of 20 |
| Must-keep sums | 2 of 2 | 2 of 2 |

- **The gain is large:** 61 points on what the lesson is for. Allowing for
  luck, somewhere from 29 to 89.
- **It's mostly one fact.** Puzzles with a woodlouse went from 0 to 15 of 16.
  The model already knew about crabs.
- **It costs more:** 77,221 tokens instead of 49,716, and 29.7 minutes instead
  of 21.8. Even questions that have nothing to do with legs took longer.
- **Three got better and two got worse** among the legs with other animals.
  That's too few to call a gain or a harm.

### Doing it again

A second run of the same plan, an hour later, gave all 140 answers word for
word the same. So it can be repeated on that computer, with that model file and
Ollama 0.40.26. It doesn't make the result any surer: the seeds are fixed, so
it is the same throw of the dice, not another one.

### Where it came from

| Part | Value |
| --- | --- |
| Model | `gpt-oss:20b`, `f38aa0c53da5…`, MXFP4, on Ollama 0.40.26 |
| Lesson | `sha256:d8cb281d43a6…` |
| Experiment, as sealed before the first question | `sha256:216fcfc54b16…` |
| Rules | `sha256:e98142733690…`: the five in `POLICY_FLOOR` |
| Marker | Reasoning Gym 0.1.19's own scorer, suite `leg-counting-pilot-1` |
| Questions with their answers | SHA-256 `198da5bced3b…`, written down before the run |

The questions, the marker, the plan and both runs are in Rohan's lab, outside
this repository.

### What it shows, and doesn't

It shows that evidence, a lesson, sealed profiles, the runner, an outside
marker, the gate and the Academy work together on a real model, and that the
gate says no to a good-looking result that doesn't meet its rules.

It doesn't show that this lesson helps with anything but these puzzles, or that
lessons in general work. It fills a gap in what the model knows; it doesn't
teach it a skill.

## Lessons only where they fit

The same day, the same model and lesson, and 62 other new puzzles: the lesson
in every prompt, against the lesson only where it fits.

**The result: inconclusive.** Two pairs had no score, which left 19 kinds of
task where 20 are needed, and the marker isn't protected.

| Family | Always | When it fits |
| --- | ---: | ---: |
| Other puzzles (what picking is for) | 35 of 38 | 36 of 38 |
| Legs | 20 of 20 | 20 of 20 |
| Must-keep sums | 1 of 2 | 2 of 2 |

- **No gain in right answers is shown.** Nothing got worse either.
- **It's cheaper where the lesson doesn't belong:** 31,271 tokens instead of
  55,244 on the 38 other puzzles that both sides answered, and 13.0 minutes
  instead of 20.4.
- **Legs still got the lesson.** Those answers cost exactly the same on both
  sides.
- **Three answers ran into the five-minute limit,** all counting primes, two of
  them without the lesson. They aren't in the token count.

It was one run with one lesson, and it picked by comparing words (`cues-1`).
That gave the lesson to none of 58 leg questions asked in everyday words, so it
was replaced.

## Picked by meaning

Later the same day: the model itself now says which lessons fit
([how](tea-ch-architecture.md#lessons-that-fit-the-task-tch-21)). 24 new
questions, ten of them about legs in everyday words.

| Family | Always | When it fits |
| --- | ---: | ---: |
| Legs, in everyday words | 10 of 10 | 10 of 10 |
| Sums and near misses (what picking is for) | 12 of 12 | 12 of 12 |
| Must-keep sums | 2 of 2 | 2 of 2 |

**The result: unchanged.** The lesson reached all ten leg questions, and
nothing got worse. It took 18% fewer tokens, most of that from one question,
and 29% more time, as the model was loaded once more for each pick. It's too
small a run to show more than that.
