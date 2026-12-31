# Should Tea-ch train the model itself? (TCH-24)

**No, not for now.** Decided on 2026-12-30. Tea-ch goes on with lessons and
workflows: text in the prompt, with the model unchanged. Nothing was downloaded or
trained to decide this, and nothing here allows either.

"Training" here means a LoRA or QLoRA adapter for `gpt-oss:20b`, made on Rohan's PC
(Radeon RX 9060 XT with 16 GB, 32 GB of memory, Windows 11).

## The eight rules

They were written before the evidence was gathered. A go needs all eight, and would
only be a small pilot.

| # | A go needs | Result |
|---|---|---|
| 1 | A kind of task that stays under 75% right on 20 unseen tasks, after two different lessons | **Fails.** One lesson took leg puzzles from 139 to 188 of 200. The weakest kinds left have had no lesson yet |
| 2 | 500 checked examples of that kind, from 50 task shapes | **Fails.** No kind is named, and the board holds 69 finished quests |
| 3 | A protected evaluator, with no overlap with the examples | **Fails.** None is named |
| 4 | A training route that the maker supports on this card and this Windows, with memory to spare, 100 GB of disk and 12 hours at most | **Fails.** AMD says of Windows: "No ML training support." Unsloth says that it works. Linux isn't installed. The time isn't known |
| 5 | Licences that permit it | Holds: gpt-oss-20b and Unsloth are Apache-2.0, and three teaching sets are MIT, Apache-2.0 and CC-BY-4.0 |
| 6 | No private text without a clear yes to training | Holds for public sets only. A trained model can't be made to forget one piece |
| 7 | An adapter that is a file of its own, works in Ollama and is taken back in one step | **Can't be shown** for gpt-oss. Unsloth describes merging into a whole new model |
| 8 | The five rules of TCH-13, against the best lesson | Ready. It waits for rule 3 |

Memory alone wouldn't stop it: Unsloth gives 14 GB for QLoRA. The full table, the
sources and the lab's numbers are in the lab, `research/training-decision`.

## What would change it

In this order, as each is cheaper than the next:

1. Rule 1 holds for a kind of task that matters. "Weigh two options and advise" is the
   first to try lessons on: 5 of 12 right, by one strict judge.
2. Rohan names a protected evaluator.
3. AMD supports training on this card in Windows, or Rohan chooses to install Linux.
4. The 500 examples exist, with licences that allow it.
5. A separate adapter for the model is shown to work in Ollama.

Look again when the first holds, not by date.

## The work, if it ever becomes a go

This is a quest of its own. It isn't filed, and it starts only with Rohan's yes to its
downloads, its disk space and its training data, each asked for by name.

| Part | What it covers |
|---|---|
| Data | One kind of task, public or made for this, checked for licence, private text and overlap with every exam. Its hash is fixed before training |
| Tools | An environment of its own on drive D. Ollama, the original model and Queue-tea stay as they are |
| One run | Fixed settings, a limit on time and disk, and a stop button. The result is a new file with a hash |
| Exam | Three sides: the bare model, the best lesson and the trained model. TCH-13's five rules against the best lesson, and the other kinds of task looked at for harm |
| Record | A profile that names the trained model by its digest. Today a comparison changes one lesson and nothing else, so this needs a change to `checkRunLessons`, agreed on first |
| Undo | Choosing the original again, tried before anything is approved |

**Not part of it:** training on quests, notes or chats, training by itself or on a
schedule, sharing a trained model, and giving a trained model any production work.
