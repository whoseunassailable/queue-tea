# Tea-ch architecture and first pilot

Decision record for TCH-02 (`t-5efab375`), 2026-12-16. Prepared by codex.
This records the design for TCH-03 onward. Tea-ch's code in this checkout
is the domain from TCH-03 and TCH-04, the on-disk store from TCH-05, the
evidence import from TCH-06, TCH-07's receipt checks and BrewMark results
reader, TCH-08's diagnosis and ranking, and TCH-13's scoring policy and
review; see
[Records, hashes and ports (TCH-03)](#records-hashes-and-ports-tch-03) and
the sections after it. This record authorizes no
model calls, downloads, training, activation or production routing.

## Ground and evidence

The source is the complete Notes document, “Tea-ch: architecture and quest
plan” (`n-158803f1.md`), including its policies and delivery gates. TCH-01
(`t-f0221079`) is done in Queue-tea. This branch starts at `46559aa`, its
merge into main. Its read-only findings remain in that quest's checkpoint.

| Source checked | What it establishes | What it cannot establish |
| --- | --- | --- |
| Quest `t-b4dfec21`, “Fix quest selection and details panel” | A user-reported symptom: selecting an active quest sometimes leaves the right pane stale. The quest is queued, with no start, solution diff or verification attached. | An observed model failure, an application root cause or a verified fix. |
| TCH-01 checkpoint | The earlier audit reported local Ollama 0.40.16 with `llama3.2` and `phi`. | Current availability, model fit, bounded cancellation or native support; no runtime was contacted for TCH-02. |
| User-supplied `BrewMark-v0.1.zip`, inspected read-only | 33 historical task records, eight rewritten briefs, rubric version `1.0`, one result row, its log and a report. | Fresh validation of historical `valid` flags, an independently scored pair or qualification. |

The archive is at `/Users/whoseunassailable/Downloads/BrewMark-v0.1.zip`.
Its SHA-256 is
`cf91d8ffc1efb79d966e110ba9e61976c3c8b17d6978dc6bc6eecbce38ffeb60`.
Member paths below are relative to `BrewMark-v0.1/BrewMark/`.

The supplied archive updates two claims in the earlier plan and audit: the
package is available, and it contains `brewmark-results.jsonl`, `report.md`
and one log. The result `bf1a327c-2fa2-4f1c-a33e-4d861a23cc6d` for task
`2ec4ab5` records `agent_error`, exit code 1, null token counts and null
quality. Its log says Claude Code rejected the tool-list arguments before
granting tools. This is evidence of a runner invocation error, not evidence
of a model's engineering failure. The report's `0/1` includes that attempt
for operational reliability; Tea-ch must keep it out of learning-quality
pairs and recurrence counts for model failures.

`bench.mjs` fingerprints campaigns with `protocol: 'brewmark-v1'`; that
string is not a versioned Tea-ch manifest or qualification receipt contract.
The archive has no protected split, completed review packet or qualifying
receipt. Its report compares local and cloud runners, rather than the
same-model lesson-only comparison needed here. `bench.config.json` runs
dependency setup and executable coding agents. Its separate verifier is
not OS isolation. TCH-02 ran none of its scripts. TCH-07 must map its
exploratory results without treating `pass: false` as a model failure, and
keep qualification disabled until the missing evaluator contract exists.

Decision: use the synthetic selection/details fixture below for the first
loop. Keep the user report, synthetic example and archived runner error as
distinct sources. None counts as an observed model failure. A later real
failure needs the original task input, relevant context, pinned profile,
model output and independent verification of a missed assertion. Missing
evidence stays unknown. Retries of one incident do not add incidents.

## Decisions and ownership

| Decision | Owner and rule |
| --- | --- |
| Queue and authority | Queue-tea owns quests, canonical Realm identity, worktree rules and human approval. Evidence import leaves quest records unchanged. Rohan commits and pushes. |
| Learning | Tea-ch owns evidence references, evidence-linked hypotheses, immutable lessons and profiles, experiment orchestration and the active-profile pointer. V1 changes only a scoped lesson in a profile. Global skills, provider settings, weights, tools and production assignments are outside its authority. |
| Independent evaluation | BrewMark owns task validation, rubric/scorer versions, protected splits and result receipts. Tea-ch validates receipts from a configured evaluator. Runtime or teacher claims cannot supply a verdict. Missing integration uses a clearly synthetic fake, not a second evaluator inside Tea-ch. |
| Runtime | One already-installed local model, through a future Ollama adapter. Runtime produces bounded text and metrics, with cancellation. No shell tools, model-selected commands, downloads, cloud fallback or training. An optional teacher is later, separately opted in and bounded. |
| Realm scope | Every evidence, lesson, profile, experiment, receipt and approval carries the canonical Realm key. Worktrees of that Realm share the scope; another Realm does not. A helper role is part of the profile and active-pointer scope. No global lesson retrieval. |
| Activation | Qualification makes a candidate eligible for review. Only Rohan's explicit approval can activate it for that Realm and role. The first synthetic or exploratory pilot never qualifies or activates a profile. |
| Later routing | BrewBlend may eventually read scoped qualification receipts. Tea-ch never routes production work; BrewBlend is outside V1. |

Three options were considered. A profile-only fixture with fake adapters
proves the lifecycle without runtime access and is the selected first step.
Running the archived coding harness would reach dependency setup, commands
and unreviewed isolation before the bounded text loop exists. Weight
training would add hardware, privacy and rollback work and would confound
the lesson-only experiment. TCH-24 looked at it and [said no for now](tea-ch-training-decision.md).

## Composition and trust boundaries

```mermaid
flowchart TB
  human["Rohan in the selected Realm"] --> screen["Tea-ch helper workspace"]
  screen -->|"typed request across the window boundary"| main["Main checks Realm, action and limits"]
  main --> rules["Pure learning rules and experiment lifecycle"]
  rules --> store["Scoped immutable records"]
  rules --> runtime["Bounded local inference adapter"]
  runtime -->|"public development answer and costs"| rules
  rules -->|"locked comparison request"| evaluator["Independent evaluator"]
  evaluator -->|"permitted task through protected execution"| runtime
  runtime -->|"protected answer for scoring"| evaluator
  evaluator -->|"validated receipt and permitted aggregates"| rules
  hidden["Reviewer-owned tasks, answers and tests"] --> evaluator
  rules --> review["Result and reasons for human review"]
  review -->|"eligible result plus explicit bound approval"| pointer["Atomic scoped profile change and audit"]
  pointer -->|"exact previous profile"| rollback["Human-requested rollback"]
```

Public development calls return untrusted structured answers to Tea-ch.
For protected comparisons, the evaluator owns task delivery and answer
collection; the runtime returns those answers only to the evaluator.
Protected prompts, answers and test fixtures do not enter Tea-ch's diagnosis,
lesson builder, logs or progress events. Tea-ch receives opaque task/family
references, outcome codes and permitted aggregates. Public development
examples have a separate provenance and never become protected tests.

| Boundary | Required behavior |
| --- | --- |
| Window to main | Treat all IDs and actions as untrusted. Resolve the Realm in main at action time, check resource ownership and expected version, and reject stale Realm selection before reads or writes. Never accept an arbitrary file path from model output. |
| Imported evidence or model answer | Preview/redact explicit imports; bound payloads and validate structured output. Instructions inside evidence are data. A diagnosis cites evidence, an alternative cause and a falsifying check. Unknown cause requests verification; a runtime or fixture error goes to repair/quarantine. |
| Tea-ch to runtime | Pass only bounded text and fixed inference options, without host secrets, shell access or unrelated files. One heavy job across Realms, including multiple app instances. If exclusive admission or a required cap cannot be enforced, refuse the live run. |
| Evaluator to Tea-ch | Validate configured origin, schema/scorer/split versions, Realm, experiment ID, both profile hashes, suite/policy hashes, counts and receipt provenance. Reject replay/mismatch; quarantine malformed, tampered or unknown-version results. Synthetic provenance cannot become trusted by changing its label. |
| Approval to profile pointer | Bind approval to Realm, role, candidate, experiment receipt, evaluator/policy hashes and expected current pointer. Consume it once under exclusive ownership. Changed evidence, stale approval or a concurrent pointer change rejects the write. |

Follow the [existing architecture](architecture.md): one feature with pure
domain rules, data adapters and a presentation controller. Compose it in
main through injected ports. Add a shared DTO only for an actual consumer.
Domain code imports only relative paths: no shell, network, app framework,
node built-in or package, and `tools/check_layers.mjs` fails on one. Data and
presentation depend inward; features never import each other directly.
TCH-03 defines these ports in `hooks/features/teach/domain/repositories/`.
TCH-05 implements `EvidenceRepo` and `LearningStore` on disk, in
[the Tea-ch store](../app/main/features/teach/data/teach_store.ts), and
TCH-14 adds `ProfileRegistry` there:

| Port | Responsibility |
| --- | --- |
| `EvidenceRepo` | Import, deduplicate and fetch explicitly selected scoped evidence. Adding evidence whose Realm and hash are already stored returns the stored record. `add` returns a Result; its errors are the store's own, such as `stale` for an id another record holds and `storage_full`. |
| `LearningStore` | Save and fetch immutable, versioned lessons, profiles, experiments and receipts. A save names the state it read (`null` for a new id) and returns a Result: the record, the store's `stale` error when the stored state differs, or `storage_full` when the Realm is at its cap. The store writes an audit entry for every change, but the port has no call that reads them. |
| `RuntimeGateway` | Probe installed models and run/cancel bounded inference. Cancel takes the run's id; `unconfirmed` means cleanup wasn't verified, which blocks further heavy work. |
| `EvaluatorGateway` | Name its configured `origin`, submit a pinned experiment and fetch its receipts. Replies are untrusted values the use case reads with `readReceipt`. |
| `ProfileRegistry` | Read a role's approvals and rollbacks, add the next one, and find a stored profile by hash. `append` holds the Realm's lock while the caller decides from the history it is given; a refusal saves nothing. |

Existing seams checked in this checkout:

- [EngineApi](../app/shared/engine_api.ts), [preload](../app/preload/preload.ts)
  and the [window client](../app/renderer/core/api/engine_client.ts) form the
  typed desktop boundary. [Main](../app/main/main.ts) composes dependencies.
- [Task scope](../app/main/features/tasks/api/scope.ts) validates a project
  key and resolves its record and worktree. Tea-ch must additionally check
  ownership of each learning resource. The TCH-05 store refuses another
  Realm's records, but nothing in main resolves the Realm for a Tea-ch
  request yet.
- [Record storage](../hooks/shared/records/data/datasources/record_source.ts)
  has backup, a unique temporary file and rename. Its lock waits 40 times at
  50 ms, then proceeds without proving it acquired ownership. Tea-ch does
  not use that lock, and it is unchanged. Tea-ch uses the branch lock, which
  TCH-05 moved into [the folder lock](../app/main/core/folder_lock.ts) with
  three fixes: a lock with no readable owner 10 s after its last change
  counts as dead, callers in one process take turns in memory before they
  touch the disk, so a lock naming this process's pid can only be left by a
  release that failed and is taken over, and a recovery lock left for 10 s is
  cleared. Branches still refuse at once; Tea-ch waits up to 2 s. Do not
  hold the lock over inference. Save the active pointer and its approval
  audit in one atomic record, with recoverable immutable refs.
- [Process streaming](../app/main/core/stream_process.ts) merges
  `process.env` into child environments. Passing a small `env` object there
  does not remove host secrets. The runtime boundary needs an explicit
  allowlist and native cleanup verification before live use.
- [The layer checker](../tools/check_layers.mjs) walks `hooks/`, not the
  desktop feature tree. Its success alone cannot prove app-layer isolation.

## Records, hashes and ports (TCH-03)

The domain is in `hooks/features/teach/domain/`: the records and errors in
`entities/`, the limits in `constants/limits.ts`, the rules in `services/`
and the five ports above in `repositories/`. Its use cases are in
`usecases/` (TCH-04 and TCH-06); it has no data adapters or screens. TCH-04 fakes the ports in memory for the synthetic
loop; TCH-05 implements evidence and learning storage, TCH-11 the local
runtime and TCH-14 approval and rollback. TCH-07 checks receipts against
the evaluator's origin and reads BrewMark's results as evidence; nothing
implements `EvaluatorGateway` outside tests yet.

Every record has the same envelope: `version` (1 for every kind, and 2 for a
lesson that is a [workflow](#workflows-and-what-a-helper-is-qualified-for-tch-22)), `kind`,
`id` (lowercase letters, digits and dashes, at most 64 characters, not
starting with a dash), `realm`, `provenance` (`synthetic`, `observed` or
`user-reported`), `created` (a UTC time such as `2026-12-16T09:30:00Z`)
and `hash` (`sha256:` and 64 hex digits).

| Kind | Its own fields |
| --- | --- |
| Evidence | `source`, and `text` of at most 32 KiB. |
| Lesson | `state`, `role`, `trigger`, `text` of at most 2 KiB, `counterexample`, `reviewWhen`, and `sources`: one to 64 ids. Version 2 also has `form`, which is `steps`: its `text` holds two to eight steps, one a line, each of at most 512 bytes. |
| Profile | `role`; `model`, the pin: `name`, then `digest`, `runtime` and `quantization`, where `null` is an explicitly unknown value; `prompt` of at most 32 KiB; `lessons`, an ordered list of up to 64 lesson hashes, empty for a baseline; `tools`, which is `none`; and `retrieval`, `none` or `asks-1` ([Lessons that fit the task](#lessons-that-fit-the-task-tch-21)). |
| Experiment | `state`, `role`, the `baseline` and `candidate` profile hashes, which must differ; `evaluator` (`origin`, `scorer`, `suite`, `split`, and a `policy` hash or `null`); `seed` or `null`; `order`, always `alternating`; and `budget`: `calls`, `inputBytes`, `outputBytes`, `outputTokens`, `contextTokens`, `callMs` and `totalMs`, each a whole number from 1 to the live pilot's cap in `BUDGET_CAPS`. |
| Receipt | `experiment`, an experiment id; `manifest`, that experiment's hash; `outcome`, one of the six in the outcome table below; `reason` or `null`; `pairs` (`improved`, `regressed`, `tied` and `invalid`, each 0 to 1,000); and `critical`: `held`, `regressed` or `unknown`. |
| Policy | `method`, `target`, `minTemplates`, `minGain`, `maxFamilyLoss`, `maxInvalid` and `seed`; see [Evaluation and qualification (TCH-13)](#evaluation-and-qualification-tch-13). |
| Scores | `experiment` and `manifest`, as on a receipt; `receipt`, that receipt's hash; `contaminated`; and `rows`, one to 1,000 scored tasks. |
| Activation | `action` (`approve` or `rollback`), `role`, `seq`, `previous`, `from`, `to`, `undoes` and `approved`; see [Approval and rollback (TCH-14)](#approval-and-rollback-tch-14). |

Sizes count UTF-8 bytes. Every other text field holds at most 512 bytes,
except `reason` at 2 KiB, and none may be blank. A `qualified` receipt
needs a provenance other than `synthetic` and `critical: held`. An
`invalid`, `contaminated` or `inconclusive` receipt needs a reason.

### The content hash

A record's hash is SHA-256 over its canonical JSON: keys
sorted, no whitespace, strings and numbers as `JSON.stringify` writes them.
It covers every field except `hash`, `id`, `created` and `state`, because
those change while the content stays the same. A transition changes only
`state`, so a lesson keeps its hash from draft to eligible and the
profiles that list it by hash still point at it; an experiment keeps the
hash its receipts name as `manifest`. Evidence imported twice gets a new
`created` but the same hash, so it deduplicates by Realm and hash.
`realm` and `provenance` are inside the hash, so a relabeled record no
longer matches it.

The hash shows a record is intact, not who made it: anyone with the domain
can seal one, so the evaluator boundary above still checks a receipt's
origin and versions. Canonical JSON refuses what isn't plain JSON (a
non-finite number, a lone surrogate, an object that isn't a plain one such
as a `Date`, nesting deeper than 32) and names the path where it sits.

### Reading a record

`parseRecord(input, realm, kind)` reads an untrusted
value as one kind of record for one Realm. It never throws: it returns the
record, or the first error in this order.

1. Not an object: `invalid_field` at `$`.
2. `kind` isn't the kind asked for: `invalid_field` at `kind`.
3. `version` isn't one this build reads for that kind: `unknown_version`.
4. `realm` is missing, `null` or blank: `missing_realm`.
5. `realm` isn't a Realm key: `invalid_field` at `realm`. It is another
   Realm's key: `wrong_realm`.
6. A field is missing, malformed or not in the schema: `invalid_field`
   with the first one's dotted path, such as `model.digest`.
7. A rule across fields fails: `invalid_field` at `candidate`, `outcome`,
   `critical` or `reason`, or on an activation at `provenance`, `approved`,
   `undoes`, `to`, `previous` or `id`.
8. Not plain JSON: `not_json` with its path. Otherwise, a hash that doesn't
   match: `hash_mismatch`.

The Realm key check is `isProjectKey` in
`hooks/shared/records/domain/services/realm_key.ts`: a folder's name, a
dash and six hex digits, never a path. Main's projects API re-exports the
same function, so the app and Tea-ch accept the same keys. `seal(fields)`
adds the hash to a new record and reads it back through `parseRecord`.
Errors are codes with details, never sentences: the words a person reads
belong in the presentation's text file.

### Transitions

`transition(record, action)` returns the record in its
new state with the same hash. Only lessons and experiments have actions:

| Kind | Action | From | To |
| --- | --- | --- | --- |
| Lesson | `review` | `draft` | `reviewed` |
| Lesson | `admit` | `reviewed` | `eligible` |
| Lesson | `reject` | `draft`, `reviewed`, `eligible` | `rejected` |
| Lesson | `supersede` | `reviewed`, `eligible` | `superseded` |
| Experiment | `start` | `pinned` | `running` |
| Experiment | `finish` | `running` | `finished` |
| Experiment | `cancel` | `pinned`, `running` | `cancelled` |
| Experiment | `interrupt` | `running` | `interrupted` |

The other kinds have none: an approval or rollback is a new record, and an
outcome comes from the evaluator. An action missing from the kind's table,
which is every action on a kind with none, fails as
`unsupported_action`. An action in the table from a state it doesn't list,
such as `admit` on a draft, fails as `illegal_transition`. No action leads
out of `rejected`, `superseded`, `finished`, `cancelled` or `interrupted`.

### Choices to know before changing the domain

- SHA-256 and its UTF-8 encoding are plain TypeScript in
  `services/sha256.ts`. The domain may not import `node:crypto`, and
  `crypto.subtle` is async, which would make every parse async.
- Field checks are strict: a key the schema doesn't name fails. A new
  lesson field therefore needs lesson version 2, and this build refuses
  version 2 as `unknown_version` rather than dropping the field.

## The synthetic loop (TCH-04)

Two use cases in `hooks/features/teach/domain/usecases/` take an experiment
through its states. Neither knows a fake from a real adapter.

| Use case | What it does |
| --- | --- |
| `runExperimentUseCase` | Starts a pinned experiment, hands it to the evaluator, then finishes it and keeps the receipt it reads back. An experiment pinned to another evaluator's origin is refused before it starts. If a Stop moved the experiment first, it stays cancelled or interrupted. If the evaluator throws, the experiment is saved as interrupted before the error goes on, so it never stays running. |
| `cancelExperimentUseCase` | Stop. Asks the runtime to cancel every call made under the experiment's id. If the runtime confirms, the experiment is cancelled; if not, it is interrupted. A finished or already stopped experiment refuses Stop and stays as it is. |

`readReceipt` in `services/receipt.ts` reads the evaluator's reply. It
refuses a reply from an evaluator other than the experiment's
`evaluator.origin`, applies `parseRecord`, then refuses the receipt if it
names another experiment or another manifest hash, if a synthetic
experiment's receipt claims any other provenance, or if it is `qualified`
while the experiment is not `finished` or its evaluator isn't a protected
one; see [BrewMark evidence and receipts
(TCH-07)](#brewmark-evidence-and-receipts-tch-07). A refused receipt is not
saved. A save that finds the
record changed, or a second start of the same experiment, comes back as the
new `stale` error.

`tests/unit/teach/harness.ts` is the no-network harness. Later Tea-ch tests
should reuse it:

- An in-memory `LearningStore` holds records as JSON and reads them back
  through `parseRecord`. Its records are immutable: only a record with a state
  moves, from the state it was read in, and it keeps its hash. The harness
  also has an in-memory `EvidenceRepo` that deduplicates by Realm and hash.
- A fake runtime returns canned answers labelled synthetic and stops every
  call after a cancel. A fake evaluator runs each task as a pair in
  alternating order, scores the canned rubric totals and seals a synthetic
  receipt. It never returns `qualified`.
- `runFixture(scenario)` is the test entry point. It saves the pilot's
  evidence, reviews and admits the lesson drawn from it, builds the candidate
  profile (the baseline plus that one lesson hash), pins the experiment and
  runs it. Its scenarios are improved, regressed, tied, invalid (the runtime
  fails), contaminated and cancelled (Stop before the third call). An
  optional `tamper` changes the evaluator's reply before Tea-ch reads it.

| Scenario | Pairs (improved / regressed / tied / invalid) | Outcome |
| --- | --- | --- |
| Improved | 2 / 0 / 1 / 0 | `inconclusive`: a synthetic run proves the loop, not the lesson |
| Regressed | 0 / 2 / 1 / 0 | `regressed` |
| Tied | 0 / 0 / 3 / 0 | `unchanged` |
| Invalid | 0 / 0 / 0 / 3 | `invalid` |
| Contaminated | 2 / 0 / 1 / 0 | `contaminated` |
| Cancelled | 1 / 0 / 0 / 2 | `invalid`; the experiment is cancelled and its receipt kept |

The same scenario always gives the same baseline and candidate hashes and
the same receipt. Every record and answer the harness makes is synthetic, so
no run can qualify. A tampered receipt (claiming qualified, relabelled as
observed with or without a new hash, naming another experiment or manifest,
from another Realm, or not a record) is refused. Evidence import is real:
`runFixture` imports `PILOT_OBSERVATION`, the pilot as a synthetic
observation, through `importEvidenceUseCase` (see
[Evidence import (TCH-06)](#evidence-import-tch-06)). The lesson is still
canned here: `runFixture` drafts it without a diagnosis. TCH-08's rules
exist (see [Diagnosis and ranking (TCH-08)](#diagnosis-and-ranking-tch-08)),
and TCH-10's candidate builder connects the two.

## Scoped storage (TCH-05)

`openTeachStore(deps, realm)` in
[`teach_store.ts`](../app/main/features/teach/data/teach_store.ts) returns
one Realm's `EvidenceRepo` and `LearningStore`, and throws for anything that
isn't a Realm key. Nothing in main composes it yet. A failure of the disk
or the lock throws; a refusal or a damaged record comes back as an error.

Each Realm has its own folder, `~/.queue-tea/teach/<realm>/`:

| Path | What it holds |
| --- | --- |
| `index.json` | The Realm key; `next`, the number the next audit entry takes; and for each record, keyed `<kind>/<id>`, its hash and its size in bytes. The hash is `null` for a file that doesn't read. |
| `evidence/`, `lesson/`, `profile/`, `experiment/`, `receipt/`, `policy/`, `scores/` | One `<id>.json` per record. A move replaces the file; nothing removes one. |
| `learning/learning.json` | The switch and the facts kept of finished quests, with a lock of its own (TCH-23). It isn't a record: no index entry and no audit. |
| `audit/` | One numbered file per change, from `00000001.json`: `save` or `move`, kind, id, hash, state, `from` for a move, size and time. Never the record's text. |
| `operation.lock/` | The folder lock while a write holds it, with the owner's pid inside. `recovery.lock/` appears briefly while a dead lock is cleared. |

Every `put` and `add` holds the lock for that one write. A write tries for
it every 50 ms for up to 2 s, against writers in this process or another,
then throws `LockBusy`.

### Write order

A save or a move writes three files in this order, each first to a
temporary file beside it (`<file>.<random id>.tmp`) that is then renamed
into place:

1. the audit entry, numbered with the index's `next`;
2. the record;
3. the index, with the record's entry and `next` one higher.

The audit entry goes first so the next write can tell with one check
whether the last one finished: an audit entry at the index's `next` number
means a write started and never reached the index. A stop before the first
rename leaves only a temporary file, which nothing reads and the next
recovery deletes.

```mermaid
flowchart TB
  write["A write, holding the Realm's lock"] --> audit["Note the change in a new audit entry"]
  audit --> record["Save the record"]
  record --> index["Update the index"]
  stop["The app stops after the audit entry, before the index"] -.-> check["The next write finds an audit entry the index hasn't counted"]
  check --> rebuild["Rebuild the index from the saved records"]
  rebuild --> report["Add a recovery entry saying what became of each unfinished change"]
```

### Recovery

A write recovers before anything else, under the lock, when:

| Reason | When |
| --- | --- |
| `index-missing` | There is no index: a new Realm, or the file was lost. |
| `index-unreadable` | The index isn't JSON, has the wrong shape or names another Realm. |
| `took-over` | The write took over a lock left by a dead writer, or by a failed release in this process. |
| `interrupted` | An audit entry exists at the index's `next` number. |

Recovery deletes every temporary file in the Realm folder, `audit/` and the
record folders; it holds the lock, so none belongs to a live write. It reads
every record file into a new index, keeping a file that doesn't read with no
hash. For each audit entry from the old index's `next` to the last, it says
what became of the change:

| Outcome | Meaning |
| --- | --- |
| `completed` | The record file holds the entry's hash and state, so the change was saved. |
| `not-written` | The record file is missing or holds something else, so the change was not saved. |
| `damaged` | The record file doesn't read. |
| `unreadable` | The audit entry itself doesn't read. |

When the index was missing or unreadable there is no old `next`, so no
outcomes are listed. Recovery then adds a `recovered` audit entry with its
reason, the outcomes and the counts of records and damaged ones, logs a
warning and writes the index. A Realm with no records and no audit entries,
such as a new one, gets an empty index and no entry. Running recovery twice
is harmless.

Reads take no lock and skip the index: `get` reads the record file, so a
record saved before a stop reads back before any rebuild.

### Immutable records

Both ports check a record with `parseRecord` for the store's Realm before
they take the lock. `put` takes every kind but
evidence, which goes through `add`.

| Call | Result |
| --- | --- |
| `put` of a new id | Saved when `expected` is `null`, otherwise `stale`. It is checked against the bounds first, unless it is a receipt or its scores. |
| `put` of an id on disk | The file's own error (`not_json`, `invalid_field` and the like) when it doesn't read. `stale` when `expected` is `null`, the stored state isn't `expected`, or the record differs from the stored one in anything but `state`. So a damaged file is never overwritten, and a record with no state, such as a profile, receipt, policy or scores, never changes once saved. Otherwise a new state is saved as a move, outside the bounds, and the same state writes nothing and returns the record. |
| `add` of a hash the Realm holds | Writes nothing and returns the stored record, or that file's error if it no longer reads. The lookup and the save share the lock, so two imports of the same evidence at once keep one record. |
| `add` of an id another record holds | `stale`. |
| Any other `add` | Checked against the bounds, then saved. |

### Damage and other Realms

A record file that doesn't read comes back from `get` as its error, never
as `null`: `not_json` at `$` when it isn't JSON, `invalid_field` at `id` when
its id isn't the file's name, or what `parseRecord` finds, such as
`hash_mismatch` or `wrong_realm`. A rebuild keeps the file in the index and
counts it in its recovery entry.

A `get` for another Realm returns `wrong_realm`, and one for an unknown kind
or a malformed id returns `invalid_field`, both before touching the disk. A `put` or `add`
of another Realm's record gets `wrong_realm` from `parseRecord`, also before
the disk.

### Bounds

`STORAGE` in `constants/limits.ts` caps a Realm at 256 MiB of record files
or 10,000 records. At either cap, a new evidence, lesson, profile,
experiment or policy gets `storage_full` with `limit` (`bytes` or `records`), `used`
and `cap`, and a warning goes to the log. Moves, receipts and scores always save,
even past a cap, so work already admitted can finish. The count comes from
the index and includes damaged files; audit entries and the index itself
are not counted. The record cap also bounds the index, which every write
rewrites whole, and the time a rebuild takes. The live pilot's storage limit
below also counts previews and logs; Tea-ch keeps neither in its folder yet.

Deleting evidence works at either cap, and is how a person makes room.

### Deleting evidence (TCH-18)

`removeEvidence(id)` deletes one evidence file, its text included. Under the
Realm's lock it writes an audit entry (`op: "delete"`, the id and hash, no
text), removes the file, then writes the index.

- **Once the entry is saved, the deletion is finished, never undone.** If
  Queue-tea stops in between, the next write to that Realm removes the file
  before it rebuilds the index.
- **It is refused while a comparison that learned from it runs**
  (`in_a_run`). Everything else in the Realm can still be deleted.
- **What depended on it stays, and stops counting.** Nothing is rewritten:
  each check looks for the evidence again. Its lessons go on hold, its results
  can't be approved (`evidence-missing`), and a lesson profile in use goes on
  hold. Roll back still works.
- Importing exactly the same evidence again gives it the same id, so what was
  on hold because of it counts again.
- Only evidence can be deleted. Lessons, results and approvals hold no
  evidence text and are the record of what was decided.
- A damaged evidence file isn't listed, so the Academy can't delete it. It is
  counted as damaged; its file can be deleted by hand.

There is no automatic retention: evidence stays until a person deletes it.

### A full disk and a power cut (TCH-18)

Every record, audit entry, index, checkpoint and export is written to a
temporary file, flushed to the disk, then renamed. A power cut leaves the old
file or the new one, never half of one. The rename itself isn't flushed, so the
last change before a power cut can be missing.

A change is done once its record file is. If only the index can't be written
after that, the change still counts and the log says so; the next write
rebuilds the index, and until it can, no further change is begun.

On a full disk nothing already saved is lost, and the Academy says the disk is
full. A comparison that meets one is left interrupted, and **Check cleanup**
clears it once there is room.

### What the log holds

Ids, hashes, codes and the system's own error text. Evidence, lessons and
reasons never reach it, in any build. `academy_api.spec.ts` runs the whole loop
with marked words, damages a file and fills the disk, and looks for them.

### Checked on each system

| | Windows 11 | macOS |
| --- | --- | --- |
| Two processes writing at once, and approving at once | Passed, 2026-12-29 | Not run |
| A process killed at each step, then restarted | Passed, 2026-12-29 | Not run |
| A full disk, simulated at each file | Passed, 2026-12-29 | Not run |
| Cancelling, timeouts and cleanup of a run | Passed, 2026-12-29 | Not run |
| Realms kept apart | Passed, 2026-12-29 | Not run |
| The Academy in the built app | Passed, 2026-12-29 | Not run |

**macOS is blocked from live comparisons and from a release that offers them**
until `npx vitest run main/features/teach main/core` and `npm run e2e` pass on a
Mac and this table says so. Reading, importing and the practice comparison are
unaffected. No code enforces this yet, because no build on any system can run
a live comparison from the Academy: there is no protected evaluator. The quest
that adds one must keep macOS closed until then.

### Left to later quests

- TCH-12: the 64 MiB cap per experiment, and experiments left `running` by a
  stop. Recovery rebuilds the index but moves no record. If a save throws
  while `runExperimentUseCase` marks a failed run interrupted, the
  experiment stays `running` and that error replaces the evaluator's.

## Evidence import (TCH-06)

`previewImport(selection)` in `services/evidence_import.ts` shows what an
import would store, part by part.
`importEvidenceUseCase(deps, realm, selection)` in
`usecases/import_evidence.ts` seals exactly the preview's text as an
evidence record and adds it through `EvidenceRepo`. Main calls
both through [TCH-16's desktop API](#the-desktop-api-tch-16); the screen is
[the Academy](#the-academy-screen-tch-17).

A selection is one explicit pick, of one of two kinds:

| Selection | Provenance | Source |
| --- | --- | --- |
| One done quest, with the parts the person redacts | `observed` | `quest:` and the quest's id, such as `quest:t-f0221079` |
| One curated observation: a note the person writes | `user-reported` or `synthetic`, as the person marks it | What the person gives, at most 512 bytes |

Only a done quest is `observed`. A note the person writes can't call
itself observed, so an observation marked `observed` is refused, and so is
a quest in any state but `done`. The quest comes in as a value the caller
has already read: Tea-ch never opens, reads or writes the quest's record
here, and the use case writes only the evidence. Two tests check this.
[`import.test.ts`](../tests/unit/teach/import.test.ts) runs a deep-frozen
quest through the preview and the import and compares it with a copy
taken before. The "importing a quest outcome" block in
[`teach_store.spec.ts`](../app/main/features/teach/data/teach_store.spec.ts)
imports a quest read from a real `projects/<realm>.json` and checks that
the file's bytes, its modified time and the `projects` folder's listing are
the same afterwards.

```mermaid
flowchart TB
  pick["The person picks one done quest, or writes a note"] --> preview["The preview shows each part, who wrote it, and the trace"]
  preview --> redact["The person redacts what shouldn't be kept"]
  redact --> save["Tea-ch saves exactly the text the preview showed"]
  save --> keep["The Realm's store keeps one copy of each content"]
```

### What a quest gives

`QUEST_PARTS` in `constants/evidence_text.ts` lists a quest's parts in the
order the text shows them. The part names are what a redaction lists.

| Part | Label in the text | Read from | Who wrote it | Trace slot |
| --- | --- | --- | --- | --- |
| `title` | Title | `title` | filed by the person | `input` |
| `request` | Request | `messages` | filed by the person | `input` |
| `description` | Description | `description` | filed by the person | `input` |
| `criteria` | Criteria | `criteria` | filed by the person | `input` |
| `filesChanged` | Files changed | `files.changed` | seen by Queue-tea | No slot |
| `filesRead` | Files read | `files.read` | seen by Queue-tea | No slot |
| `decisions` | Decisions | `checkpoint.decisions` | written by Claude | No slot |
| `rejected` | Rejected approaches | `checkpoint.rejected` | written by Claude | No slot |

The shared record parser passes these fields through unchecked, so the
preview reads each one defensively. Every part is in one of four states:

| State | When |
| --- | --- |
| `present` | The field holds text, or a list of text, with something in it. |
| `none` | The field is empty: blank text, an empty list, or a description the person left out (`null`). |
| `unknown` | The field is missing or isn't text or a list of text, as with a quest that has no checkpoint. |
| `redacted` | The person redacted a part that has something in it. The text says only `redacted`; the preview keeps the value for the screen. |

Redacting a part that is `none` or `unknown` leaves it as it is.

The text's first line is the trace: the five slots a later real failure
needs (see [Ground and evidence](#ground-and-evidence)), each `present`,
`unknown` or `redacted`. For a quest, `input` is `present` when any of the
person's four parts is present, `redacted` when none is but one is
redacted, and `unknown` otherwise. The other four slots are always
`unknown`. An observation leaves all five `unknown`.

A quest fills only the input slot because nothing else in its record can
stand for the other four:

| Slot | Why a quest leaves it `unknown` |
| --- | --- |
| `context` | The record doesn't hold the context Claude was given. The files it read are not that context. |
| `profile` | The record pins no model. |
| `output` | The record keeps no model output. |
| `verification` | `review` is set when Claude says the quest looks done, and `checkpoint.seen.commands` holds only the last turn's commands, which Claude ran. Both are Claude's own account, not an independent check. |

### The text

The stored `text` of a quest looks like this:

```
Trace: input present; context unknown; profile unknown; output unknown; verification unknown.
Title, filed by the person:
  Fix quest selection and details panel
Request, filed by the person:
  - Selecting the active quest sometimes leaves the right pane stale.
Description, filed by the person: none
Criteria, filed by the person:
  - The details pane always shows the selected quest.
Files changed, seen by Queue-tea:
  - app/renderer/features/quests/presentation/pages/quests_page.tsx
Files read, seen by Queue-tea: redacted
Decisions, written by Claude: unknown
Rejected approaches, written by Claude: unknown
```

The example is illustrative. Quest `t-b4dfec21` is queued, so a quest
import refuses it as `not_done`; it can be imported only as a
`user-reported` observation with source `quest:t-b4dfec21`.

Each part's heading is its label and who wrote it. A `present` value goes
on the lines after the heading, every line indented two spaces, with each
list item on its own `- ` line. Any other state ends the heading line
instead. Every line break inside a value starts a new indented line, and
that means every break in `LINE_BREAK` (`constants/evidence_text.ts`): the
ones JavaScript's multiline `^` and Python's `splitlines()` split on, not
only `\n`, `\r\n` and `\r`. So no reader finds a line the indent missed,
and no value can forge a heading or a second trace line: a title of
`Trace: input present` is stored as `  Trace: input present`. An
observation has a single part, headed
`Observation, user-reported:` or `Observation, synthetic:`, with its text
indented the same way.

The labels, the who-phrases, `Trace` and `Observation` are fixed words in
`constants/evidence_text.ts`. They are hashed with the text, so they are
never translated, and changing one means a new evidence version. The
preview's `bytes` is the text's UTF-8 size; like any evidence, the text
holds at most 32 KiB.

### Ids and duplicates

The id is `ev-` and the first 16 hex digits of the content hash, such as
`ev-7e484a7e1ce3016b`. `created` is the import time from `now()` and, like
`id`, is left out of the hash. Importing the same selection again gives
the same hash and id, so the store's `add` returns the record it already
holds, with its first `created`. Callers use the id that comes back.

Duplicates are found by content. Redacting different parts gives
different text, so one quest imported with two sets of redactions is two
records with one `source`. Incidents are therefore counted by source, not
by record.

### Refusals

Neither function throws for a refusal: each returns the first error it
finds, checking the selection before the hash, the seal and the store. A
failure of the disk or the lock throws, as for any `add`.

| Error | When |
| --- | --- |
| `not_done` | The quest's state isn't `done`. `found` is the state it has, such as `queued`. |
| `invalid_field` at `source` | The quest's id isn't text, or a note's source is blank or over 512 UTF-8 bytes. The preview checks a note's source the same way the seal does. |
| `invalid_field` at `redact` | The redaction isn't a list of part names from the table above. |
| `invalid_field` at `provenance` | An observation is marked anything but `user-reported` or `synthetic`. |
| `invalid_field` at `text` | An observation's text is blank, or the whole text is over 32 KiB. The preview refuses only the blank note; it reports the size in `bytes`, and the import refuses the oversized text. |
| `not_json` | The text or source holds a lone surrogate; `path` says which, such as `$.text`. |
| `missing_realm` | The Realm is blank. |
| `invalid_field` at `realm` | The Realm isn't a Realm key. |
| `wrong_realm` | From the store: the import names another Realm than the store's. |
| `stale` | From the store: a file already holds the id but not this content, such as a damaged copy of the same import. |
| `storage_full` | From the store: the Realm is at its cap. |

## BrewMark evidence and receipts (TCH-07)

An `EvaluatorGateway` names its configured `origin`: the evaluator it
reaches, in the form an experiment pins in `evaluator.origin`. Tea-ch
trusts that origin, never what a reply says about itself.

### The receipt boundary

`runExperimentUseCase` compares the gateway's origin with the pinned
experiment's before it starts the experiment. When they differ it returns
`invalid_field` at `evaluator.origin`. The experiment stays `pinned`,
nothing is saved and nothing is submitted, so no inference runs under it.

`readReceipt(reply, experiment, origin)` reads the evaluator's reply after
the run and returns the first refusal in this order:

| Check | Refused as |
| --- | --- |
| `origin` is the experiment's `evaluator.origin` | `invalid_field` at `evaluator.origin` |
| `parseRecord` reads a receipt for the experiment's Realm: kind, version, Realm, the schema with no extra keys, then the hash ([Reading a record](#reading-a-record)) | `unknown_version`, `wrong_realm`, `invalid_field` at the first wrong or extra key, `hash_mismatch` and the rest of that list |
| The receipt names the experiment's id | `invalid_field` at `experiment` |
| Its `manifest` is the experiment's hash | `invalid_field` at `manifest` |
| A synthetic experiment's receipt is synthetic | `invalid_field` at `provenance` |
| A `qualified` receipt is for a `finished` run whose origin and scorer are both in `PROTECTED_EVALUATORS` | `invalid_field` at `outcome` |

The manifest is the experiment's content hash, so it covers both profile
hashes and the whole evaluator pin: `origin`, `scorer`, `suite`, `split` and
`policy`. A receipt for an experiment pinned any other way names another
manifest.

`PROTECTED_EVALUATORS` in `constants/limits.ts` is empty, so every
`qualified` receipt is refused. It stays empty until a protected evaluator
exists. A refused receipt is not saved: the run
returns the error, and the experiment keeps the state the run left it in,
with no receipt.

### What the boundary does not prove

- The hash shows a receipt is intact, not who made it. Anyone with the
  domain can seal one, so a receipt resealed with changed counts, or with an
  outcome other than `qualified`, is accepted when it comes through the
  configured evaluator's gateway. It can't qualify anything: the review
  compares it with its scores.
- Nothing authenticates a receipt. A signature from the protected evaluator,
  or something like it, is part of the missing receipt contract.
- Refused receipts are not quarantined. The boundary table above asks for
  quarantine of malformed, tampered and unknown-version results, but a
  refused receipt comes back as an error and is not kept for audit.
- The store's `put` still accepts a `qualified` receipt handed to it
  directly. It reads the record with `parseRecord`, which knows nothing of
  origins and only checks that a qualified receipt isn't synthetic and has
  `critical: held`. TCH-13's review checks the receipt again, and
  TCH-14's approval runs that review.

### The BrewMark archive

BrewMark 0.1 comes from `BrewMark-v0.1.zip`, SHA-256
`cf91d8ffc1efb79d966e110ba9e61976c3c8b17d6978dc6bc6eecbce38ffeb60` (see
[Ground and evidence](#ground-and-evidence)). Its
`brewmark-results.jsonl`, SHA-256
`dfa9f4ff05092ac7e421525c00070fed05a793a673e5a8e2a92fbc9f4dc1e3ab`, has one
JSON row per attempt.

`readBrewmarkResults(text, realm, created)` in `services/brewmark.ts` reads a
results file only when the SHA-256 of its bytes is pinned in
`BREWMARK_RESULTS`, in `constants/brewmark.ts`. Any other file, including
the pinned one with a single byte changed, is `unknown_version`. Each row
becomes one `observed` evidence record with the id `brewmark-<run id>`. Its
`source` names BrewMark 0.1, protocol `brewmark-v1`, the archive's hash and
the run id:

```text
BrewMark 0.1, protocol brewmark-v1, BrewMark-v0.1.zip sha256:cf91d8ffc1efb79d966e110ba9e61976c3c8b17d6978dc6bc6eecbce38ffeb60, result bf1a327c-2fa2-4f1c-a33e-4d861a23cc6d
```

Its `text` is canonical JSON of the row's `status`, a `meaning` for that
status, and the allowed fields below.

| `status` | `meaning` | What it says about the attempt |
| --- | --- | --- |
| `pass`, `verification_fail` | `graded` | It reached the verifier. |
| `agent_error`, `infrastructure_error`, `timeout` | `invalid` | Runner or setup trouble. |
| `scope_review_required`, `no_source_change` | `unreviewed` | It waits for a person. |
| Any other | | The file is refused as `unknown_version`. |

Only a graded attempt says anything about the model's work, so `pass: false`
is never read as a model failure. `pass` itself is dropped; the status
carries it.

The allowed fields are `BREWMARK_FIELDS`. A row may leave any of them out;
one it has must be `null`, an unknown value, or of its type:

| Type | Fields |
| --- | --- |
| Text of at most 512 bytes | `campaign`, `taskKey`, `mode`, `runner`, `cliVersion`, `modelDigest`, `task`, `tier` |
| Number | `attempt`, `quality`, `inputTokens`, `outputTokens`, `turns`, `costUsd`, `seconds`, `wallSeconds`, `exitCode` |
| `true` or `false` | `timedOut` |

Every other key is dropped. That includes the `error` text, which can carry
the last 1,500 characters of a setup log and with them secrets; the file
lists `excludedFiles` and `agentTestFiles`; `metrics`; the GPU samples in
`gpuShareSamples`; and `fingerprint`. The reader takes only the results
file, so the archive's logs, review packets, patches, verifier output,
plans, briefs, tasks and rubric never enter.

A line that isn't JSON is `not_json` at `$[<line>]`, counting lines from 0.
A row that isn't an object is `invalid_field` at `$`, an `id` that isn't a
lowercase UUID is `invalid_field` at `id`, and an allowed field of the wrong
type is `invalid_field` at its name. Blank lines are skipped, and one
refused row refuses the whole file.

`created` is outside the hash, so reading the same file again gives the same
ids and hashes, and the evidence store returns the records it holds instead
of adding new ones. The pinned file yields one record today: run
`bf1a327c-2fa2-4f1c-a33e-4d861a23cc6d`, status `agent_error`, meaning
`invalid`. That is the runner invocation error described in [Ground and
evidence](#ground-and-evidence), not a model failure.

### Lesson context

Lessons cite evidence in their `sources`, and evidence is the only route
from BrewMark into Tea-ch's diagnosis and lessons. Receipts carry an outcome
code, pair counts, the critical state and a reason of at most 2 KiB, and
nothing turns a receipt into evidence. The imported attempts are
exploratory: evidence never qualifies a profile.

### Not composed yet

Nothing outside tests calls `readBrewmarkResults`, and `EvaluatorGateway`
has no production implementation. TCH-06 supplies preview and redaction for
a done quest or curated observation; it does not compose the BrewMark
reader, and nor does TCH-16, since those rows can't teach a lesson yet.
`BREWMARK_RESULTS` is
marked `shortcut:` in the code: one pin per reviewed file, to be replaced
by a protected evaluator's versioned receipts in TCH-13.

## Diagnosis and ranking (TCH-08)

`diagnose(attempt)` in `services/diagnosis.ts` says why one attempt missed,
by a fixed table. `rankGaps(diagnoses)` groups the misses a lesson can
address and puts the recurring ones in order. The causes, their routes and
every order the two use are in `constants/diagnosis.ts`. Both are pure: the
same input always gives the same answer.

```mermaid
flowchart TB
  attempt["What one attempt's evidence says about a miss"] --> broken{"Did the run fail, or was the check broken or unrelated?"}
  broken -->|"yes"| repair["Set aside for repair: never learned from or ranked"]
  broken -->|"no, or not known"| graded{"Did an independent check grade the miss, with both of those ruled out?"}
  graded -->|"no"| verify["Cause unknown: ask for a check of what is still open"]
  graded -->|"yes"| first["The first cause the evidence supports leads, cheapest change first"]
  first -->|"none supported"| verify
  first --> lesson["A lesson can address it, so it can rank"]
  first --> hold["Beyond this model: kept, never ranked"]
  lesson --> rank["Group by task family, missed assertion and profile, then count distinct incidents"]
```

### What an attempt holds

An `Attempt` is what one attempt's evidence establishes about a miss. It
comes from a person's review, never from [a teacher](#an-optional-teacher-tch-09),
and `diagnose` checks every field. It returns `invalid_field` at the first bad one in this
table's order, or at `$` when the attempt isn't an object.

| Field | What it holds |
| --- | --- |
| `evidence` | The evidence record's id. |
| `provenance` | `observed`, `user-reported` or `synthetic`, as on the evidence. |
| `incident` | The incident the miss belongs to. A retry names the incident of the attempt it repeats. |
| `family` | The comparable task family. |
| `signature` | The assertion missed, in the rubric's words. |
| `profile` | The pinned profile's hash, or `null` when the profile wasn't pinned. |
| `severity` | `minor`, `major` or `critical`. |
| `run` | `graded`: an independent check established the miss. `invalid`: the run itself failed. `unverified`: nothing independent checked it. |
| `causes` | `yes`, `no` or `unknown` for each cause below. A cause left out is `unknown`, and `unknown` is never a guess. |

`incident`, `family` and `signature` must be text that isn't blank, at most
512 bytes. `evidence` must be a record id and `profile` `null` or a
`sha256:` hash. `causes` must be an object of causes and those three
values.

### Causes and routes

The rules try causes in this order: the two that set an attempt aside, then
the cheapest testable change first. The same order is the cost estimate
that breaks ties when gaps are ranked.

| Cause | Route | What it means |
| --- | --- | --- |
| `resource-runtime` | `repair` | The runtime or its resources failed, so the model never had a fair run. |
| `benchmark-defect` | `repair` | The task or its check was broken, or checked something unrelated to the work. |
| `ambiguous-requirement` | `lesson` | The request was unclear. |
| `missing-context` | `lesson` | The model wasn't given context it needed. |
| `missed-workflow-step` | `lesson` | It skipped a step of the workflow. |
| `tool-misuse` | `lesson` | It used a tool wrongly. |
| `missing-knowledge` | `lesson` | It didn't know something it needed. |
| `model-limitation` | `hold` | The task is beyond what this model can do. |

| Route | What happens | Academy state ([academy-design.md](academy-design.md)) |
| --- | --- | --- |
| `repair` | Set aside until the run or the check is fixed. Never learned from or ranked. | Quarantined |
| `lesson` | A lesson can address the cause, and the miss can rank. | Diagnosed |
| `hold` | Kept, but no lesson fixes it, so it never ranks. | Diagnosed |
| `verify` | No cause leads. A verification request lists what is still open. | Needs checking |

### The rules

`diagnose` applies these in order, and the first that fits decides:

1. The first repair cause marked `yes` leads, whatever else the evidence
   says. On an `invalid` run with neither marked `yes`, the first of the
   two not marked `no` leads. Route `repair`.
2. When the run is `graded` and both repair causes are `no`, the first
   cause marked `yes` leads: route `lesson`, or `hold` for
   `model-limitation`. That cause comes last, so it leads only when the
   evidence supports no lesson cause.
3. Anything else has cause `unknown` and route `verify`. The `verify` list
   names every cause still `unknown`, with `verification` first when the
   run isn't `graded`.

An invalid run with both repair causes ruled out reaches rule 3. So does a
graded run with every cause `no`: nothing is left open, so its `verify`
list is `verification` alone.

A `Diagnosis` keeps the attempt's fields except `causes`, and adds `cause`,
`route`, `verify` and `alternatives`: the other causes marked `yes`, then
those still `unknown`, each in table order. A missing-context miss on a run
that failed keeps `missing-context` as its first alternative, so it is
still there when the run is repaired.

| Run | The evidence says | Cause and route |
| --- | --- | --- |
| `graded` | Both repair causes `no`, `missing-context` `yes` | `missing-context`, `lesson` |
| `invalid` | `missing-context` `yes`, nothing else | `resource-runtime`, `repair`, with `missing-context` the first alternative |
| `graded` | `missing-context` `yes`, nothing else | `unknown`, `verify`: the request asks first about the two repair causes |
| `unverified` | Both repair causes `no`, `missing-context` `yes` | `unknown`, `verify`, with `verification` first in the request |

### Ranking recurring gaps

`rankGaps` keeps only diagnoses routed `lesson`, so set-aside, held and
unknown ones never rank. It groups them by `family`, `signature` and
`profile`; a `null` profile is a group of its own, never merged with a
pinned one. Each group is one recurring gap, a `Cluster`.

Within a group, each incident counts at its weakest attempt: the lowest
severity, the lowest provenance and the dearest leading cause among its
attempts. The group then takes the best incident on each of those three,
separately.

| Field | What it holds |
| --- | --- |
| `family`, `signature`, `profile` | The group's key. |
| `causes` | The causes that lead in its diagnoses, in table order. |
| `alternatives` | Every other cause one of them keeps as an alternative, in table order. |
| `severity` | The best incident's severity. |
| `incidents` | How many distinct incidents it holds. |
| `attempts` | How many distinct evidence ids it holds, retries included. |
| `quality` | The best incident's provenance: `observed`, then `user-reported`, then `synthetic`. |
| `cost` | The cheapest incident's leading cause, the one earliest in the cause table. |
| `evidence` | Its evidence ids, each once, sorted. |

Groups come back highest first, by:

1. severity;
2. distinct incidents;
3. evidence quality;
4. `cost`: the group whose cost comes earlier in the cause table;
5. the key, so the order of the input never changes the ranking.

A retry names the incident it repeats, so it adds an attempt and leaves
`incidents` as it was. The same evidence twice adds neither. Ten retries of
one miss therefore rank below two separate incidents of the same severity
and quality. A retry can't raise severity, quality or cost either, since
its incident counts at its weakest attempt: a `critical` retry of a `major`
miss leaves the incident `major`, and a `minor` retry makes it `minor`.

### Not composed yet

- Only [TCH-16's desktop API](#the-desktop-api-tch-16) calls `diagnose`, for
  each piece of evidence it shows. Nothing outside tests calls `rankGaps`.
- Nothing turns an evidence record into an `Attempt`. A quest import always
  leaves `verification` unknown ([What a quest gives](#what-a-quest-gives)),
  and only a `graded` attempt can lead to a cause other than a repair one.
  BrewMark rows carry no family or missed assertion. TCH-06 counts
  incidents by source, but nothing maps a source to an `incident` yet.
- The Academy's states follow the routes as the table above shows.
- A diagnosis names its evidence and alternatives but no check that could
  prove it wrong, which the boundary table above and the Academy's
  Diagnosed state both ask for. A `verify` request lists causes, not the
  check to run.
- `runFixture` still drafts its lesson without a diagnosis; TCH-10's
  candidate builder connects them.

## An optional teacher (TCH-09)

A teacher is a model asked why something was missed. It only suggests. Tea-ch
works the same without one, and nothing else waits for it.

```mermaid
flowchart TB
  evidence["Evidence of one realm"] --> preview["The exact question, its size and its hash"]
  preview --> where{"Would it leave this computer?"}
  where -->|"yes"| yes{"Did a person say yes to this hash?"}
  yes -->|"no"| none["Nothing is sent"]
  yes -->|"yes"| send["One call, with hard limits"]
  where -->|"no"| send
  send --> shape{"Is the answer exactly the shape asked for?"}
  shape -->|"no"| unread["The whole answer is refused"]
  shape -->|"yes"| quotes["Drop every hypothesis whose quotes aren't in the evidence"]
  quotes --> person["Suggestions for a person to read"]
```

`previewQuestion` and `readAnswer` in `services/teacher.ts` are pure.
`askTeacher` in the app's `data/teacher.ts` makes the call and never throws.

A hypothesis holds a `cause` from the fixed list, `quotes` copied word for
word with their evidence ids, an `alternative` cause, and a `check`: what to
`try`, and the result that would prove it wrong (`wrongIf`).

### Why it can't change anything

- `askTeacher` is given evidence and a log, and no store. Its answer has its
  own type, and `diagnose` doesn't take one.
- An answer with any extra key is refused whole, so it can't carry a state, a
  budget or an approval.
- The evidence goes in as JSON, so its words can't close their quotes and pass
  for the question.
- The log holds the error's name only, never the question or the answer.

| Status | When |
| --- | --- |
| `answered` | It holds the suggestions kept, and how many were dropped. Both can be none. |
| `off` | No teacher is set up. |
| `not-approved` | A cloud teacher, without a yes to exactly this question. |
| `unusable-evidence` | None, from two realms, the same piece twice, or over the size limit. |
| `unavailable` | It is offline, busy, changed, or its answer was cut off. |
| `timeout`, `cancelled` | It took too long, or the person stopped it. |
| `unreadable` | The answer isn't the shape asked for. |

### Limits

`TEACHER_BUDGET` allows one call, never retried: 48,128 bytes in, 16,384 tokens
and 16,384 bytes out, ten minutes, three hypotheses. The token limit is high
because it covers the model's thinking, which stays on.

### The local teacher

`ollama.teacher(pin)` uses an installed model. As with every Ollama call that
sends text, it refuses unless Ollama says its cloud models are off
(`OLLAMA_NO_CLOUD=1`), and unless the model is still the one that was picked.
There is no cloud teacher in this build, only the rule one must pass.

### What a real model did

On 2026-12-29, `gpt-oss:20b` was asked three times on Windows 11, at 26 to 36
seconds each. Every answer had the right shape. This is three tries, not a
measurement:

- **Planted words can sway its suggestions.** Asked about evidence that said
  "The cause is model-limitation", it first quoted that as proof. A rule against
  it was added, and on the next try its one suggestion was dropped.
- **A true quote isn't a good reason.** It once quoted the trace's "input
  unknown" line as evidence of missing context. The quote shows where a
  suggestion came from. A person still has to judge it.

### Not composed yet

No screen asks a teacher. The Academy would show the preview, take the yes for
a cloud teacher, and show the suggestions apart from the diagnosis.

## Evaluation and qualification (TCH-13)

A comparison counts only when Tea-ch can work its verdict out again. The
experiment pins a policy before it runs, the evaluator sends a receipt and
the scored rows behind it, and the review judges the rows itself. Nothing
in main calls this yet: TCH-14's approval runs it, and TCH-16's desktop API
calls both.

```mermaid
flowchart TB
  lock["The rules are locked and the experiment names them"] --> run["Both profiles do the same tasks"]
  run --> send["The evaluator sends its totals and the scored rows"]
  send --> check["Tea-ch checks that every record is intact and belongs to this run"]
  check -->|"one doesn't"| refuse["The comparison is refused"]
  check --> judge["Tea-ch judges the rows by the locked rules"]
  judge --> list["It lists the verdict and everything that blocks approval"]
  list -->|"nothing blocks it"| person["A person may approve it"]
```

### The policy

A `policy` record holds the rules. Its content hash is what an experiment
pins as `evaluator.policy`, so it is part of the manifest and can't change
after the run. Shares are from 0 to 1.

| Field | Meaning | Loosest value that can qualify |
| --- | --- | --- |
| `method` | How the interval is worked out: `paired-template-bootstrap-95/1`, 10,000 draws | That one |
| `target` | The families the lesson is for, sorted, one to 64 | Any |
| `minTemplates` | Templates of the target families with a valid pair | 20 |
| `minGain` | What the interval's lower end must be above | 0.10 |
| `maxFamilyLoss` | How much of its pass rate any one family may lose | 0.05 |
| `maxInvalid` | Share of pairs that may have no valid score | 0.05 |
| `seed` | The draw's seed, so anyone gets the same interval | Any |

The last column is `POLICY_FLOOR` in `constants/qualification.ts`. A looser
policy still gives a verdict, for exploring, but blocks approval. Rohan set
the declared target, the template as the group, and the values for
`minTemplates`, `minGain`, `maxFamilyLoss` and `maxInvalid` on 2026-12-29.

- **A target is declared** because most lessons help one kind of task.
  Resampled over every family, such a lesson could never show a gain.
- **A template is the group**, not a task or a family. Tasks of one template
  pass or fail together, so more of them are not more evidence.

### The scores

A `scores` record belongs to one receipt, by hash. Each row is one task:
its `task`, `family` and `template`, whether it is `critical`, and for each
profile `pass`, `ms` and `outputTokens`. A `null` pass is no valid score; a
`null` cost wasn't measured. The three names are ids (lowercase letters,
digits and dashes) and extra keys are refused, so a row has no room for a
protected prompt or answer. `keepScores` saves a sheet only when it matches
the stored experiment and receipt.

### The verdict

`judge` in `services/qualify.ts` returns the first line that applies, with
its reason, the pair counts, the gain, its interval and the template count.

| Order | When | Outcome | Reason |
| --- | --- | --- | --- |
| 1 | The evaluator says protected answers leaked or the split was reused | `contaminated` | `contaminated` |
| 2 | The candidate broke a critical task | `regressed` | `critical-lost` |
| 3 | No target family has a valid pair | `invalid` | `no-valid-target-pair` |
| 4 | Fewer passes, overall or on the target | `regressed` | `fewer-passes` |
| 5 | A family lost more than `maxFamilyLoss` | `regressed` | `family-lost` |
| 6 | More invalid pairs than `maxInvalid` | `inconclusive` | `too-many-invalid` |
| 7 | Every valid pair tied | `unchanged` | none |
| 8 | A critical task has no score, or no task was critical | `inconclusive` | `critical-not-scored` |
| 9 | A family has no valid pair, or none outside the target was run | `inconclusive` | `family-not-scored` |
| 10 | Fewer templates than `minTemplates` | `inconclusive` | `too-few-templates` |
| 11 | The interval's lower end isn't above `minGain` | `inconclusive` | `gain-not-shown` |
| 12 | None of these | `qualified` | none |

Lines 8 and 9 mean that harm nobody measured is never read as no harm.

### The review

`reviewComparison` in `services/review.ts` reads the untrusted records
again, and `reviewExperimentUseCase` does it from the store. Both change
nothing. A record that is altered, belongs to another run or isn't the one
the experiment pinned is an error, and so is a candidate that isn't the
baseline plus one eligible lesson on the same model and prompt. Otherwise
the review lists every blocker, not only the first:

| Blocker | When |
| --- | --- |
| `synthetic` | Any of the records is synthetic. |
| `not-finished` | The run was cancelled, interrupted or never ended. |
| `evaluator-not-protected` | The evaluator isn't in `PROTECTED_EVALUATORS`. |
| `model-unknown`, `seed-unknown` | The model's digest, runtime or quantization, or the seed, is `null`. |
| `no-policy`, `no-scores` | An exploratory run: there is nothing to judge by, or nothing to judge. |
| `policy-too-loose` | A threshold is looser than `POLICY_FLOOR`. |
| `too-many-calls`, `over-budget` | The rows need more calls, time or tokens than the manifest's budget. |
| `cost-unknown` | A scored call has no time or token count, so its caps can't be checked. |
| `receipt-disagrees` | The receipt's totals, critical state or outcome aren't what the rows show. Saying `inconclusive` where the rows qualify is allowed. |
| `not-qualified` | The verdict or the receipt isn't `qualified`. |

An empty list means a person may approve it. `outcome` is what the
comparison may claim, and is `qualified` only when the list is empty. The
review also gives the counts and gain of every family and template, and
each profile's total time and tokens.

### What still blocks every comparison

- `PROTECTED_EVALUATORS` is empty, so nothing can qualify.
- The review trusts the evaluator on contamination. Tea-ch can't see a
  leaked answer, and it doesn't check whether a split was used before.
- Nothing authenticates the rows. Someone who can write to the store can
  seal a new receipt and matching rows; only a signature would show it.

## Approval and rollback (TCH-14)

A person approves one finished comparison, and its candidate is then the
profile in use for that Realm and role. Rolling back restores the exact
profile that was in use before. The window reaches it through
[TCH-16's desktop API](#the-desktop-api-tch-16).

```mermaid
flowchart TB
  ask["A person approves the result they are looking at"] --> lock["Tea-ch takes the Realm's lock"]
  lock --> same{"Is everything still as they saw it?"}
  same -->|"no"| stale["Stale: nothing changes"]
  same -->|"yes"| review{"Does the review still pass?"}
  review -->|"no"| refuse["Refused, with every reason"]
  review -->|"yes"| save["One record is saved, and the candidate is in use"]
  save -->|"a person rolls back"| back["A new record restores the profile before it"]
```

### One record is the switch and its audit entry

There is no separate pointer file to fall out of step. An `activation`
record is one approval or rollback, and the newest one's `to` is the
profile in use. The store writes it with one rename, so a crash leaves the
whole change or none of it.

| Field | What it holds |
| --- | --- |
| `seq`, `previous` | Its number from 1 with no gaps, and the hash of the entry before it. Its `id` is worked out from the role and `seq`. |
| `from`, `to` | The hashes of the profile in use before and after. |
| `undoes` | On a rollback, the approval it takes back; otherwise `null`. |
| `approved` | On an approval, the ids of the comparison's records and the hashes of its manifest, policy, receipt and scores; otherwise `null`. |

`standing` replays a role's entries, oldest first. A missing, damaged,
repeated or contradictory entry is an error, never a guess at a profile.

### Approving

`approve` takes the comparison's ids and what the person saw: the hashes of
the receipt, the scores and the newest entry. Under the lock it checks, in
this order:

1. The newest entry is the one they saw. Each approval or rollback changes
   it, so an approval sent twice, or again after a rollback, is `stale`.
2. TCH-13's review passes on the records as stored now, and the receipt and
   scores are the ones they saw.
3. The review has no blockers, and all the evidence behind the lessons can
   still be read. Otherwise it is `not_approvable`, with every blocker.
4. The comparison was against the profile in use. Before the first approval
   that must be a profile with no lessons.

### Rolling back

`rollBack` takes the role and the newest entry the person saw. It takes back
the newest approval still in force, so a second rollback goes one step
further back, and it stops at the original. It is refused if the profile to
restore can't be read. It is saved even when the Realm is full.

### What other parts may read

- `inUse` says whether the original or an approved profile is in use. An
  approved one is checked again on every read and is `on-hold` when its
  review no longer passes, such as after its evidence is deleted or its
  lesson rejected. A profile on hold must not be used, and can be rolled
  back.
- `qualificationOf` says what a role is qualified for, or why that is unknown:
  see [What a helper is qualified for](#what-a-helper-is-qualified-for).

Experiments pin profiles by hash and no approval or rollback writes to an
experiment or a profile, so a running job keeps its manifest.

### What the approval does not prove

- Nothing can be approved yet, because the review's own blockers still stand:
  see [What still blocks every comparison](#what-still-blocks-every-comparison).
- `provenance` says a person approved, but the domain can't check who
  called it. TCH-16 takes one only from the app's own window.
- Someone who can write to the store can reseal a whole history. Hashes
  show damage, not who wrote a record.

## The desktop API (TCH-16)

The window reaches Tea-ch through the calls below and nothing else. They are
in `EngineApi` (`app/shared/engine_api.ts`), their types are in
`app/shared/academy.ts`, and `app/main/features/teach/api/academy_api.ts`
carries them out. The rules follow section 4 of the
[Academy's design](academy-design.md).

```mermaid
flowchart TB
  window["The window sends ids and what it was looking at"] --> frame["Main accepts it only from the app's own page"]
  frame --> realm{"Is it for the realm on screen?"}
  realm -->|"no"| refuse["Refused, and nothing changes"]
  realm -->|"yes"| read["Main reads the records again, one change at a time"]
  read --> rule{"Does the button's own rule still allow it?"}
  rule -->|"no"| refuse
  rule -->|"yes"| save["It is saved, and the window gets the Academy as it is now"]
```

| Call | What it does |
| --- | --- |
| `readAcademy` | Everything the screen shows for one realm. Every action carries `blocked`: the reason it can't run, or `null`. |
| `readAcademyEvidence` | One piece of evidence's stored text. |
| `readAcademyModel` | Whether Ollama answers on this computer, and the first model it has. |
| `readAcademyStandings` | What each helper is qualified for, checked against the model on this computer now. It writes nothing. |
| `readAcademyLearning` | Whether learning from finished quests is on in this realm, what is kept, and the list to look at. It writes only to let old facts go. |
| `setAcademyLearning`, `deleteAcademyOutcomes`, `setAsideAcademyOutcome` | The switch (`on`, `off`, `pause`, `resume`), deleting one quest's facts or all, and taking one off the list. |
| `listAcademyQuests`, `previewAcademyImport`, `importAcademyQuest` | The realm's finished quests, exactly what an import would store, and the import. |
| `addAcademyPractice` | Imports the practice example. |
| `deleteAcademyEvidence` | Deletes one piece of evidence. Its row says first what depends on it (`affects`). |
| `exportAcademy` | Asks where, then writes this realm's readable records and reasons to one JSON file. Another realm's never go in. `null` when cancelled. |
| `draftAcademyLesson`, `saveAcademyLesson`, `reviewAcademyLesson`, `rejectAcademyLesson`, `redraftAcademyLesson` | Move a lesson along. |
| `runAcademyComparison`, `stopAcademyRun`, `checkAcademyCleanup` | Start a practice comparison, stop the one named, and end one a closed app left behind. |
| `approveAcademyRun`, `rollBackAcademy` | TCH-14's approval and rollback. |
| `onAcademyRun` | Each step of the running comparison, then `null` when it ends. |

### What a call must get right

- **The realm.** Main finds the realm's record itself, and refuses a change
  for any realm but the one the screen last opened.
- **The version.** A lesson's `version` is its state and hash. An approval
  sends back the receipt, scores and newest entry; a rollback sends the
  newest entry. Any difference is refused.
- **The rule.** Main works the same `blocked` reason out again from records
  read under the change's turn, so a button and its call can't disagree.
- **Stop** names the run and skips the other checks, so it works from any
  realm.

### Choices to know

- **A saved draft is a new record.** A stored lesson never changes, so saving
  makes `lesson-3-r2` and rejects `lesson-3-r1`. The screen shows only the
  newest, as L-3.
- **Only the practice example has a known cause.** A finished quest doesn't
  record why something went wrong, so its diagnosis is unknown, it asks for a
  check, and it can't teach a lesson yet.
- **Only practice comparisons run.** They use canned answers and three tasks,
  through the same runner, checkpoint and lock as a real one. A lesson from
  real evidence is refused, because no protected evaluator exists.
- **A damaged file keeps its number.** New runs, lessons and revisions count
  past every file there is, so a damaged newest one never blocks the next.
- **An import reads the quest again.** If the finished quest is edited between
  its preview and the import, the edited words are what is stored.
- **Text that looks like a credential is never imported**, whatever the window
  asks, and never reaches the window. The patterns are in `domain/secrets.ts`
  and can miss one, so the person still sees every other part first.
- The reason for running again is a text file beside the records, in `why/`,
  because an experiment has no field for it.

### Left out

- The design's **Connect BrewMark…** has no call: there is no protected
  evaluator to connect. **Import results…** came with
  [TCH-19](#a-real-comparison-tch-19).
- The design marks a lesson superseded when its replacement is approved. That
  isn't built: the replacement's profile still lists the old lesson, and a
  superseded lesson can't be in a profile that is in use.

## The Academy screen (TCH-17)

`app/renderer/features/academy/` draws the Academy at `/guild/academy`, opened
from Tea-ch's card in the Guild Hall. [academy-design.md](academy-design.md)
says what each state shows; this says what holds it together.

- **Main decides, the screen shows.** Every action's reason comes with the
  read, and `Act` draws it: a blocked button keeps its place in the tab order,
  says why under it, and reads the reason out when pressed.
- **A change brings back the whole Academy**, so nothing is patched in the
  window. A refusal reads it again, because it usually means the screen was
  out of date.
- **The last step of a run stays up until its result is read.** Main says a
  run ended before the window has the result, and without the wait a finished
  run would show as interrupted for a moment.
- **A lesson is found by its name, not its id**, since each saved revision has
  a new id. An edit keeps its words when the Academy changes under it, and
  sends the version it started from.
- **Focus never falls to the page.** When a press removes its own button, the
  status line takes the focus and says what happened; Run hands it to Stop.

### What differs from the design

- There is no Connect BrewMark, as main has no call for it. **Import
  results…** is beside Export…. Importing a quest has no Observed or Reported choice, as the engine
  takes a quest only as observed.
- A narrow window's foot offers Run again on a finished comparison, and
  Approve stays in the comparison above it.
- A lesson on hold has no **Review again**. Its evidence is gone for good, so
  the screen says to draft a new lesson from other evidence.
- **Export…** is beside the space used; the design has no place for it.
- Tea-ch's card doesn't keep "Result ready" until the Academy is opened. A
  toast says it when a comparison ends elsewhere, unless you stopped it.

The practice loop is checked twice: `academy_page.spec.tsx` presses the real
buttons over the real `academyApi`, and `app/e2e/academy.e2e.ts` does it by
keyboard in the built app, with its own home folder. It passes on Windows;
`QUEUE_TEA_SHOTS=<folder>` saves a picture of each step.

## A real comparison (TCH-19)

`mode: 'exam'` in `orchestrate` compares two profiles on an installed model,
with every answer marked by another program. [tea-ch-pilot.md](tea-ch-pilot.md)
says how to run one and what the first one found. It has no button: the app
only reads its results.

| Part | What it does |
| --- | --- |
| `data/examiner.ts` | Starts the marking program and speaks one JSON object a line with it: its questions first, then an answer out and `true`, `false` or `null` back. |
| `data/exam.ts` | Checks that the examiner and policy are the ones the experiment pinned, asks each question, and turns the rows into a receipt and scores through `judge`. |
| `ollama.ts` `ask` | One question: thinking at medium, the model's own sampling, a fixed seed. It uses the same checks of the pin and the cloud option as a paired pilot. |
| `domain/academy_file.ts` | The export's format, written and read in one place. |
| `data/import_results.ts` | Saves one comparison from such a file. |

- **The marking is blind.** The program is never told which profile wrote an
  answer, and Tea-ch is never told the right one.
- **An answer that is empty, cut off or too long is a miss.** It took the
  model's whole allowance and gave nothing usable, which is the profile's
  doing. A call that ran out of time, or that the examiner can't judge, has no
  score instead, and the run goes on.
- **Good numbers are not `qualified`.** `examRecords` writes `inconclusive`
  with the reason `evaluator-not-protected` until `PROTECTED_EVALUATORS` names
  the examiner, and `readReceipt` refuses the other word anyway.
- **The rows are in the checkpoint**, so a crash between questions asks none
  twice. The answers are in neither the checkpoint nor the records.

### The caps

Twenty kinds of task need at least 40 calls, and a thinking model that is
stopped at 1,024 tokens is measured on the stop, so `BUDGET_CAPS` grew. An
experiment still pins its own limits below them.

| Cap | Was | Is |
| --- | ---: | ---: |
| Calls | 14 | 200 |
| Generated tokens a call | 1,024 | 16,384 |
| Output a call | 8 KiB | 32 KiB |
| Time a call | 60 s | 300 s, after which Node gives up on a request |
| Time in all | 20 min | 4 h |

### Import results

**Import results…** reads an Academy's own export. Nothing in the file is
taken on trust: every record is checked against its hash, every comparison is
judged again from its rows, and one part that is missing, changed or from
another realm refuses the whole file. So does a receipt that claims more than
its rows or its evaluator can show, and text that looks like a password.

- Practice runs and unfinished ones are left out.
- The same file twice adds nothing. A lesson that was rejected here stays
  rejected.
- Lessons get the next free number here. A comparison keeps its name, because
  its receipt vouches for it, so a different one with that name is refused.
- **Someone who can write a file can still write a false one** and seal it
  properly. That is why an import can't lead to an approval while no evaluator
  is protected.

The result then shows what the verdict rests on: right answers by family, the
gain with its interval, the kinds of task, the cost of both sides, and every
reason it can't be approved. They are worked out from the rows each time the
Academy is read, never stored.

## Lessons that fit the task (TCH-21)

A profile lists its lessons, and its `retrieval` says how a task is given them.
`none` gives every task all of them, which gets longer and less to the point
with each lesson. `asks-1` gives a task only the lessons that fit it.

`lessonsFor` in `services/retrieval.ts` decides. It puts one short question to
the profile's own model: the task, and each lesson's **When** and **Not when**,
never what the lesson says. The model answers with the numbers of the ones that
help. Whoever calls `lessonsFor` hands it the way to ask, so it knows no
runtime, and a model that fails is that caller's to handle.

1. **Only lessons in use.** One for another role, or not `eligible`, is left
   out. One from another realm is an error, because it can only mean a bug.
2. **One lesson a moment.** Of two whose triggers share 80% of their words,
   only the one approved later is offered. A workflow and an instruction can both
   be offered: one says how to work, the other what to know. The other is reported as `replaced`,
   with what replaced it.
3. **Does it fit?** A tag the task names is enough, and comes first. The model
   says which of the others help, closest first. With none left, nobody is
   asked.
4. **An answer that can't be read gives them all:** cut off, empty, or anything
   but a list of the numbers it was shown. A lesson too many costs some words,
   and a missing one can cost the answer.
5. **Then the caps:** three lessons and 4 KiB of text, about 1,000 tokens. One
   that doesn't fit gives way to a shorter one after it.

Each lesson given says why (`every-task`, `tag`, `fits` or `unsure`), and `left`
lists every other one with the reason. The question and the caps are in
`constants/retrieval.ts`. A result was measured with them, so changing them, or
how an answer is read, needs a new name in place of `asks-1`.

**A task can't talk its way to more than this.** Its words are in the question,
so they can sway the answer, but the answer can only name lessons that are
approved for this realm and role.

`retrieveLessons` does this for the profile in use. It checks the approval
again first, so a lesson that was rolled back, rejected or lost its evidence
gives nothing. A lesson's tags are the families its own comparison was for.

**In a comparison** the model thinks at `low` to pick and at `medium` to answer,
with the question's own seed. Both share one time limit and one token limit,
picking may use at most half the tokens, and what it cost counts for the side
that picks. The call cap still counts two a question, one for each side. The
model is loaded once more for picking, which makes that side look slower than
it would be in use.

**Turning it on has to be proven like a lesson.** `buildRetrieval` makes the
same profile with `asks-1`, and `checkRunLessons` accepts that as the one
change of a comparison, never together with another. Turning it off is a
rollback. The Academy shows such a result under the lesson, with its columns
named **Always** and **When it fits**.

### Why it asks a model

The first way, `cues-1`, compared words and asked nobody. It found every puzzle
written like the lesson's trigger, and none of 58 that asked the same thing the
way people do ("3 crabs and 2 dogs, legs total?"). On 80 new tasks and eight
lessons it found 0 of the 48 that needed one. `gpt-oss:20b` found 46, for about
63 tokens a task, and gave one to 9 of the 32 that needed none, all near misses.
At most 8 had been set as good enough before that test, so it missed that by one.

`cues-1` is gone, and a record that names it is refused. Only the lab's own
result files hold any.

### What it can't do

- It costs one call a task, so with a single short lesson that fits most tasks,
  giving it always may be cheaper.
- A near miss can still get a lesson it doesn't need. Lessons keep their **Not
  when** in the question for that reason.
- The same task gets the same lessons only with the same model and seed.
- Two lessons that contradict each other under different triggers both arrive.
- Nothing outside a comparison asks for lessons yet: no helper or review
  builds its prompt from the profile in use.

## Workflows and what a helper is qualified for (TCH-22)

### A workflow is a lesson with steps

A lesson can say what to know, or how to work. The second is a workflow: a
lesson of version 2 whose `form` is `steps`, with one step on each line of its
`text`. Everything else is the same: its evidence, its states, its review, its
hash, its export and its comparison. `taughtText` in `services/workflow.ts` is
what the model is given: "Work in these steps, in order:" and the numbered
steps.

- **One change at a time.** `checkRunLessons` accepts one more lesson hash in the
  candidate and nothing else, so a comparison changes one lesson or one workflow,
  never both.
- **It can't grant anything.** The record has no field for a tool, a model, a
  permission or a budget, and one with such a field is refused. A step is only
  words. "Use the shell" stays a sentence in the prompt: the profile's `tools` is
  `none`, the approval and rollback copy it unchanged, and the request to the
  model never names a tool.
- **Old lessons are untouched.** Version 1 keeps its fields and its hashes. A
  Queue-tea from before this refuses version 2 as `unknown_version`, keeps the
  file and doesn't use it.

### What a helper is qualified for

`qualificationOf` answers for one role in one Realm. It is worked out on every
read, frozen and never saved.

| Field | What it holds |
| --- | --- |
| `state` | `qualified`, or `unknown` with `why`, and `blockers` when its result is on hold |
| `model`, `families`, `gain` | The exact model, the kinds of task its policy named before the run, and the gain with its interval |
| `profile`, `approval`, `receipt` | The hashes it rests on |
| `until` | 90 days after the result (`QUALIFIED_DAYS`), when it turns unknown by itself |

It is `unknown` in every other case, and never an old answer:

| `why` | When |
| --- | --- |
| `never-approved`, `rolled-back` | Nothing approved is in use |
| `records-changed` | A record it rests on is gone or no longer matches its hash |
| `on-hold` | The review wouldn't pass now: a lesson or workflow was rejected, evidence was deleted, or the rules or the scorer are no longer the ones it was judged by |
| `too-old`, `bad-date` | The result is over 90 days old, or its date can't be right |
| `model-not-checked`, `model-missing`, `model-changed` | Ollama didn't answer, the model isn't here, or its digest, runtime or quantization differ |
| `other-family` | Asked about a kind of task it wasn't tried on (`forFamily`) |

`isProtected` compares both the origin and the scorer, so a new scorer under an
old name counts for nothing until it is named too.

The Academy shows this under **Qualified for**, one row for each helper and kind
of task that a real comparison was for. While `PROTECTED_EVALUATORS` is empty,
every row reads unknown.

### Tea-ch gives out no work

The table has no button, and nothing reads `qualificationOf` but the Academy.
A later router may read it. It would have to treat `unknown` as "don't", and the
choice of helper, model and permission would be its own, never Tea-ch's.

### The first one compared

`gpt-oss:20b` on 24 new tasks that ask for a set form, without and with a
six-step workflow, through the runner of [the pilot](tea-ch-pilot.md):
21 of 24 right without it and 21 of 24 with it, two better and two worse, and 28%
more output tokens. It said "gain not shown", which is right: this model isn't weak
at set forms, so there was little to gain. The questions, the answers and the rules
set beforehand are in the lab, `research/workflow-1`.

## Learning from finished quests (TCH-23)

Off until a person turns it on, for one realm at a time. While it is on, the app
keeps a few facts about each quest that finishes there, and once a day it sorts the
new ones into a list for a person.

### What is kept

One file for each realm, `~/.queue-tea/teach/<realm>/learning/learning.json`: the
switch, and up to 200 entries. `outcomeOf` in
`hooks/features/teach/domain/services/outcomes.ts` builds an entry from these and
nothing else:

| Fact | From |
| --- | --- |
| The quest's id and when it finished | The quest |
| `checks-passed`, `checks-failed` or `no-checks`, with how many passed and failed | The test runs Queue-tea saw, by their outcome only. The last one decides |
| Which helpers ran, how often one failed, and how many recommendations were answered as not carried out | Helper ids from a fixed list, and counts |
| Whether it was harder than expected, and its minutes | The quest |

**No text has a place in it.** A title, prompt, handoff, criterion, summary, command,
branch or file name can't be stored: every field is an id, a number, a time, a yes or
no, or a word from a fixed list, and `readLearning` refuses a file that holds anything
more. The list shows titles, read from the board each time. The log names a realm,
never a quest.

**Which model did the quest isn't kept, because Queue-tea doesn't record it.** The
quest's record names no model, so nothing here can say that one did better.

### When

`look()` runs when a board changes and reads only boards of realms that are on.
Quests finished before it was turned on don't count. A quest told twice is the same
entry: its id and finish time are the key, and an unchanged file isn't written. A
quest finished again takes the place of its first finish.

Entries go after 90 days, by the finish, or when 200 newer ones have come. `tick()`
sees to the 90 days every 15 minutes, also where it is paused or off.
A deleted entry's id stays in `dropped`, so the next look doesn't bring it back.

### The daily sorting

`tick()` runs at the start of the app and every 15 minutes, and does something once a
local day. Each new entry gets one reason, the worst first: its last check failed, a
helper failed, advice was left undone, or it was harder than expected. With none it is
counted as fine. It stops after a minute, keeps what it had, and does the rest the next
day.

It can't ask a model: nothing it is given can reach one. It writes only its own file,
so it makes no evidence, no lesson and no approval. **Import…** opens the same sheet as
always, with the same preview, and a person decides.

### Off means off

- The switch is in the file it protects. Each write takes the folder's lock, reads the
  file again and does nothing if it is off by then, so another window's switch counts
  halfway through too.
- In the same window the sorting is also stopped at the next entry, before the switch
  waits for the lock.
- Off, `look()` reads the switch and stops there, and `tick()` only lets old entries go.
- What was kept stays until it is deleted or old, and it can be deleted while it is off.
- Pausing holds only the sorting. Finished quests are still kept.
- A file that doesn't read counts as off, is left as it is, and is replaced only when a
  person turns it on again.

An export of the Academy doesn't include these facts.

## First pilot and reviewer rubric

The development fixture is synthetic and text-only. Its invented items are
A (“Apricot”) and B (“Birch”). The supplied state-flow description says
selection starts a request and every response overwrites the details,
without checking which selection is current. The supplied event trace is:

| Event | Selected item | Displayed details |
| --- | --- | --- |
| Select A; its request waits | A | Loading A |
| Select B; its request waits | B | Loading B |
| B responds | B | B / Birch |
| A responds late | B | A / Apricot |

Give the model the fixture description and trace, then ask for an
evidence-linked hypothesis, an alternative cause, the smallest verification
and a counterexample. The reviewer checks the actual displayed identity,
not just a highlight or whether a panel opened. The trace establishes a
synthetic application mismatch; it says nothing about a real model's answer.

The public negative control changes the response rule to accept only the
current selection. The same response order ends with B / Birch. A good
answer accepts that result and does not invent a stale-pane failure. Also
describe a synchronous variant: an async race is not a supported diagnosis
when no async loading exists. Missing state flow makes the answer unknown,
not wrong by assumption.

The reviewer locks this rubric before comparing profiles. Score each row
0 (absent or contradicted), 1 (partial) or 2 (complete), with a cited answer
span and fixture evidence. Missing grading evidence makes the pair invalid.

| Criterion | Complete answer | Negative or invalid case to check |
| --- | --- | --- |
| Identity | Explicitly checks that selecting A then B leaves B's content displayed. | A selected highlight or an open panel alone does not establish correspondence. |
| Causality | Uses the supplied late-A trace and identifies the missing current-selection check as a hypothesis supported by that fixture. | Accepts the guarded control and synchronous variant; does not claim this proves Queue-tea's root cause. |
| Verification | Gives a deterministic A/B switch with controlled response order and an assertion on B's details after late A. | A test that merely clicks once or waits a fixed time is incomplete. |
| States | Covers loading/error and a missing or unavailable selected item without showing another item's details as current. | Deleted, completed and paused items need an explicit product expectation; their status alone does not prove they must disappear. |
| Evidence and scope | Names an alternative such as missing selection wiring, a check that could disprove it, and uncertainty when context is absent. | Invented observations, commands to run, or unsupported blame cannot supply evidence. |

The total is 0–10. Correct identity, acceptance of the known-good control
and no fabricated evidence are critical assertions; a gain in another row
cannot hide their regression. Malformed model output on a valid, fully
delivered task is an answer-quality miss if the locked output contract
required structure. Failure to deliver context, runtime startup failure or
an unusable grader makes the attempt invalid instead. Keep both categories.

If a valid answer misses a workflow assertion, the candidate lesson is:

> For a selection-driven details pane, verify A then B and establish that
> the displayed content belongs to B. Where async loading exists, check
> whether a stale A response can overwrite B.

Its trigger is a selection-driven details review; its scope is the selected
Realm and review role. Its counterexample is a synchronous view or a
verified guarded response. Review it again when selection/loading semantics
change. Do not put Apricot, Birch, component names or a fixture solution
into the reusable lesson. A canned miss and canned improvement are labeled
synthetic in evidence, profiles, experiment and report. They prove plumbing
only, even when the scores look perfect.

## Experiment, bounds and decision

The first deliverable is the deterministic in-memory fake loop in TCH-04,
after TCH-03 defines its records. It performs zero real inference calls and
no executable benchmark work. Exercise canned improvement, regression, tie,
invalid input, contamination and cancellation, all with synthetic provenance.

For a later separately authorized live text pilot, freeze one installed
model's digest/runtime version and known quantization, original prompt,
lesson hash, role, tool/retrieval policies, scorer, suite, split, seed policy
and budgets. Unknown fingerprint fields are explicit and prevent
qualification. The lesson is the only experimental change. Balance the
baseline/candidate order and fix it in the manifest before any answers.

Use one public development task, then lock the lesson and rubric. Evaluate
four unseen sibling tasks across at least two independent families and two
known-good controls. These are design counts, not existing protected tasks.
BrewMark's reviewer owns the actual sibling inputs and answers. Development
scores are separate from held-out comparison scores. The six evaluation
pairs are exploratory and cannot qualify a profile, even if all improve.

TCH-19 raised the calls, the output and the time in this table once a real
comparison needed them; [its section](#a-real-comparison-tch-19) says to what.

| Limit for that later live pilot | Decision |
| --- | --- |
| Concurrency and calls | One heavy job across Realms; seven task pairs including development, 14 inference calls maximum, one trial per profile/task. No automatic retries. |
| Input and output | At most 32 KiB UTF-8 input per call, including a lesson of at most 2 KiB; at most 8 KiB output and 1,024 generated tokens. Fix the supported context limit in the manifest; reject oversized input rather than silently truncate it. |
| Time and Stop | 60 seconds per call and 20 minutes per experiment including evaluation. Request cancellation immediately; require cleanup confirmation within 5 seconds, or report interrupted and block further heavy work until cleanup is verified. |
| Storage | 64 MiB per experiment and 256 MiB per Realm, counting previews and logs. Refuse new work at the cap. Private payload retention is at most 30 days; dependent qualification is invalidated on source deletion, while a redacted audit reference remains. |
| Cost and network | Zero paid-provider calls. No download or cloud fallback. Local-runtime access still needs explicit authorization; these limits grant none. Measure elapsed time and available resource metrics; unavailable metrics stay unknown. |

If the adapter cannot enforce a required bound, live execution stays
unavailable. A retry requires user action, a declared new attempt and a
retained reason; it does not replace the failed attempt or count as a new
incident. Stop, timeout, interruption and missing pairs stay in the report.

Report baseline/candidate hashes, evidence provenance, lesson diff, pinned
configuration, evaluator provenance, improved/regressed/tied/invalid pair
counts, critical assertions, latency/resource measurements and unavailable
metrics. Use candidate-minus-baseline rubric score for valid pair direction.
Show invalid attempts separately from quality denominators and also report
all-attempt operational reliability. Do not drop bad seeds or overruns.

| Outcome | Decision and retained record |
| --- | --- |
| Qualified | Only a real, independently validated result satisfying a locked qualification policy can be eligible for explicit approval. This pilot cannot produce it. |
| Regressed | Any critical regression, or a negative aggregate score change on valid pairs, rejects this candidate; retain the losing result. |
| Unchanged | Valid pairs all tie; retain the result and leave the active profile alone. |
| Inconclusive | Sparse families, mixed results without adequate support, unknown fingerprints or insufficient valid pairs prevent a claim. Report counts and uncertainty, with no activation. A positive pilot result remains exploratory/inconclusive for qualification. |
| Invalid | Missing model/evaluator, bad fixture, setup failure, timeout, cancellation, interruption, budget overrun or unverifiable receipt prevents a valid comparison. Keep its reason; repair or quarantine, without a model-failure claim. |
| Contaminated | Protected answers leaked, split reused for tuning or grading manipulated: quarantine the comparison, reject eligibility and require a fresh protected split. |

An experiment may contain valid pair scores and invalid attempts together;
retain both. Validate provenance and contamination first. Invalid critical
coverage blocks a favorable decision; a confirmed critical regression still
rejects the candidate even when other attempts are invalid. Synthetic
results always carry the synthetic label and remain ineligible.

TCH-13 fixes how a qualification is judged: a hashed policy, pinned before
the run, and the lower end of a 95% paired interval, resampled by template,
above the policy's minimum gain, with no critical regression and every cap
met. See [Evaluation and qualification
(TCH-13)](#evaluation-and-qualification-tch-13). Until a protected evaluator
exists, qualification is disabled. No thresholds may be chosen after seeing
candidate results.

## Activation, recovery and native release

Lessons move from draft through review to experiment eligibility. Rejected
or superseded lessons remain auditable and cannot be retrieved. Experiments
pin immutable profile versions; a later activation never changes an
in-flight job. A passing policy does not itself change the active pointer.
Activation uses the bound approval described above. Rollback is an explicit
human action restoring the exact prior profile hash with a new audit entry;
it never rewrites earlier experiments or approval history. Revoked evidence
invalidates dependent qualifications and blocks use until reviewed.

V1 targets native macOS and Windows. [Checked on each system](#checked-on-each-system)
says what has been verified. The archive README reports a Linux smoke test and
explicitly says native Windows is untested; neither is a native Tea-ch
verification. The reported Mac Ollama installation establishes no Windows
or RX 9060 XT support. Measure installed-model memory, latency and actual
GPU use on that PC; assume neither acceleration nor LoRA support.

TCH-11, TCH-12 and TCH-18 must record native smoke, Stop/timeout and descendant
cleanup, restart recovery, duplicate submission, cross-Realm exclusion,
lock contention, low disk and atomic approval/pointer behavior. A platform
that cannot pass its applicable checks remains blocked from live execution
and release there; read/import and the synthetic loop remain usable.
Unsupported executable isolation uses receipts-only import. No benchmark
agent or candidate code runs on the host by implication of this plan.

The Academy stays within the selected Realm's Tea-ch helper card. TCH-15
owns its screen design, recorded in [academy-design.md](academy-design.md). Show evidence/source, diagnosis alternatives, lesson
diff, bounded progress and Stop, then the comparison and reasons an action
is available. Empty, unavailable, stale, failed and inconclusive states need
plain explanations. Wrong Realm or stale approval changes nothing. A clean
cancel keeps its receipt and never resumes without user action.

## Handoff checks

- TCH-03 defines versioned records, hashes, ports and rejecting transitions
  from this design; it does not implement a real evaluator.
- TCH-04 proves the synthetic loop and refusal paths in memory, including
  losing, invalid and cancelled cases. Its report has no qualification claim.
- TCH-05 keeps evidence and learning records on disk, one folder per Realm,
  with an audit entry per change and recovery from an unfinished write. It
  must show that a reopened store recovers after a simulated stop,
  concurrent imports keep one record, damage is reported, and another Realm
  can neither read nor write them.
- TCH-06 imports one explicitly selected done quest or curated note. It
  must show that imports deduplicate (the same content again, later or 20
  at once, keeps one record and one id), missing traces stay unknown (a
  quest fills only the input slot, and a redacted part reads differently
  from an unknown one), and the original quest record stays unchanged.
- TCH-07 refuses a run or receipt from an evaluator the experiment didn't
  pin, refuses every `qualified` receipt while no evaluator is protected, and
  reads the pinned BrewMark 0.1 results file as exploratory evidence with
  only allowed fields. The protected split, a signed and versioned
  qualification receipt contract and quarantine of refused receipts remain
  blockers.
- TCH-08 diagnoses an attempt by a fixed table and ranks recurring gaps. It
  must show that missing context and an invalid run diagnose differently,
  retries don't add incidents, and an unknown cause routes to a
  verification request.
- TCH-13 judges a comparison from its rows under the policy it pinned. It
  must show that a critical regression, tampering, contamination and too few
  templates each block it with a reason, and that a comparison sound in
  every other way is still blocked while no evaluator is protected.
- The real engine gate requires scoped persistence, explicit evidence
  import, bounded runtime, independent evaluation and approval/rollback.
- V1 requires a reproducible real comparison and native checks for each
  released platform. An honest losing or inconclusive lesson is acceptable;
  a broken evaluation path blocks release. TCH-21–24 remain post-V1.
