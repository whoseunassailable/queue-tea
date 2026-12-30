# Bounded Tea-ch experiments

The desktop entry point is `orchestrate` in
`app/main/features/teach/data/orchestrate.ts`. Use it with a sealed pinned
experiment already in the Realm store. The runner has no UI or background
trigger.

- Pass a trusted synthetic text fixture for local tests. The fixture supplies
  unique task strings and returns a verdict, output and generated token count
  for each call. It owns worker teardown. Never load callbacks from a record.
- Use `mode: 'local-text'` only for an explicitly authorized development
  run on a disposable Ollama server. See the pilot contract below.
- For an executable benchmark without reviewed isolation, use `mode: 'import'`
  with the configured evaluator origin and receipt. The receipt must match
  the experiment, Realm, provenance rules and manifest. No worker runs.
- Use `mode: 'exam'` for a real comparison marked by another program.
  [tea-ch-pilot.md](tea-ch-pilot.md) covers it.
- Pass an AbortSignal in `options.signal` to stop the job. A worker must
  confirm cleanup within five seconds. Unconfirmed cleanup leaves the job
  interrupted and blocks new work across Realms sharing that home.

## Local text pilot contract

The trusted caller owns the server at 127.0.0.1 port 11435. It supplies
`approval` with the approved experiment ID in `id` and hash in `manifest`,
plus a `confirmIdle(signal)` function that verifies the server identity
and checks for remaining workers. An approval object binds the caller's
decision to one manifest. The runner cannot obtain consent on its own.
The callback must honor cancellation and return true only after native
verification. The runner also checks the loaded model list before and
after a generation. It never kills an existing server.

The default run uses `pilotEvaluator` in `local_pilot.ts`, a synthetic experiment,
a decimal seed of up to nine digits, four calls, a 2048-token context and
at most 128 output tokens. The suite fixes two public tasks, one uppercase
transformation and one addition. Order is baseline, candidate, candidate,
baseline. The scorer compares trimmed answers exactly and ignores any
self-reported verdict. These are plumbing checks with synthetic provenance.
They provide no held-out evidence and cannot qualify or activate a profile.

With a fresh `-PairedHome`, optional `-Batch a` or `-Batch b` selects
the corresponding fixed native-v2 suite suffix and requires ten calls.
Each batch alternates the starting arm across five pairs. A starts with
baseline and B starts with candidate. Both use the default scorer and caps
per call. Each requires its own approved manifest.

Each call verifies the full installed model pin before and after generation
and requires positive cloud disablement before sending the prompt.
The current suite, `local-text-native-v2`, sends `raw: false` and no template
override so Ollama uses the pinned model's template. Earlier `local-text-v1`
receipts used raw prompts and cannot authorize a native-template run.
Temperature is zero. Streaming is disabled and the request asks for
immediate unload. The adapter caps the HTTP body at 1,000,000 bytes and
rejects missing token counts, incomplete responses and output overruns.
The receipt reason contains JSON with the suite, failure reason if any,
and completed call measurements. Task indices start at zero. Elapsed
milliseconds include preflight and cleanup. Token counts are runtime
reports. No model output is interpreted as a command or saved to the receipt.

## Pairing and limits

The store checks both profile hashes and the eligible lesson delta while
holding the Realm lock. Each task runs once per profile with the same seed.
The baseline goes first on even zero-based task indices. The call cap allows
a hundred pairs. A failed trial ends the run and the unfinished pairs
count as invalid. An improved synthetic result stays inconclusive.

The manifest sets tighter limits within the caps in
`hooks/features/teach/domain/constants/limits.ts`. The fixture input includes
the prompt, lesson texts and task. The runner counts UTF-8 bytes and reserves
the output token allowance using one input token per byte as a conservative
fixture estimate. It checks returned bytes and token counts. This assumes
a cooperative fixture and does not establish live tokenizer or process limits.

The original start time survives recovery. Each call gets at most the
remaining time. Storage admission checks 32 KiB of Realm headroom. The
runner writes a bounded checkpoint and one receipt without saving raw
prompts or outputs. This does not meter external temporary files or logs.

## Recovering a run

An exclusive folder lock covers the run. The runner replaces
`~/.queue-tea/teach/active.json` by rename before and after each pair and
before settlement. The checksum detects accidental damage. It cannot
authenticate a writer with access to the home folder.

After a crash, explicitly supply the same original pinned record and task
list or import with `resume: true`. A mismatched checkpoint blocks recovery.
A running record moves through interrupted and the store rechecks the pins.
This recovery path is specific to the desktop runner. The generic transition
table still has no action out of interrupted.

- Between pairs, continue at the next pair.
- Inside a pair, request cleanup and invalidate the unfinished work. Never
  repeat an uncertain call.
- During settlement, reconcile the stored receipt by ID and hash before
  clearing the checkpoint. A clean cancellation has no resumable checkpoint.

## Windows verification

From `app`, leave `TEACH_PROBE` and `TEACH_SMOKE_MODEL` empty and run
`npm.cmd test -- --no-color main/features/teach`. Tests use disposable homes,
inject failures around file replacement and wait for Node child processes
to exit on Stop, timeout and early exit. They do not establish cleanup after
a real host crash with an orphaned model server. macOS remains unverified.

On 2026-12-21 a separate idle Windows check started Ollama 0.40.25 on
127.0.0.1 port 11435 with OLLAMA_NO_CLOUD=1. The status endpoint confirmed
cloud disablement. The loaded model list was empty before and after the
inventory request. The temporary process exited and the listener closed.
The minimal environment omitted the custom model directory, so this check
covered idle server shutdown only. No generation request was sent.

## Windows live smoke and cancellation on 2026-12-21

Two authorized requests ran on separate temporary Ollama 0.40.25 servers
at 127.0.0.1 port 11435. Both used the installed model directory and
confirmed cloud disablement through the status endpoint. Each started
with zero loaded models. The model was llama3.2:latest Q4_K_M with digest
`a80c4f17acd55265feec403c7aef86be0c25983ab279d83f3bcd3abbcb5b8b72`.
Both used the fixed smoke prompt, 2048-token context, 16-token output cap
and immediate unload request.

- The first request completed in 2358 ms with 30 prompt tokens, two output
  tokens and stop as the completion reason. The inventory showed zero
  loaded models, but the cleanup check counted one unidentified child and
  failed. The temporary process tree was then stopped. The child was gone
  on recheck. Independent worker exit before teardown remains unconfirmed.
- The second test aborted the client request 400 ms after dispatch. The
  server logged HTTP 499 after 459 ms. The pin still resolved. The first
  post-test check found zero loaded models and only the same Windows
  console host seen before dispatch. This covers cancellation during a
  cold request. It does not establish cancellation during token decoding.

Both temporary listeners closed. The original application and server PIDs
remained running. No independent network capture was made.

The cancellation case requires TEACH_CANCEL_SMOKE=1, TEACH_SMOKE_PORT=11435
and an explicit TEACH_SMOKE_MODEL. The test expects an externally managed
disposable server. Verify process cleanup separately. The smoke adapter
does not own the server and HTTP abort alone cannot confirm worker exit.
These tests exercise the adapter independently of the paired runner.

## Windows desktop regression baseline on 2026-12-21

The clean control at 81519d70fbaa63582c7c47a8b177c0b7ea8e81f7 and the
TCH-12 working tree ran sequentially with Node 26.15.0, npm 11.21.3 and
the same app lockfile. Live probes and generation were disabled. From
`app`, each run used `npm.cmd test -- --no-color --reporter=json` with
a separate output file. Repeating the control with the same ignored
plugin type definitions removed a config warning without changing totals.

| Windows suite | Passed | Failed | Skipped |
|---|---:|---:|---:|
| Clean control | 3173 | 136 | 62 |
| TCH-12 | 3196 | 136 | 63 |

All 3371 shared tests kept their status by relative file and full test
name. The 136 failures across 13 files had matching first error lines
after normalizing random temporary directory suffixes and path-derived
demo project IDs. Examples include an unavailable sh executable and
duplicated absolute Windows paths in backup operations. The comparison
establishes that these failures predate TCH-12. It does not diagnose
every cause. Of the 24 added tests, 23 passed and the opt-in live
cancellation case was skipped.

## Combined Windows verification on 2026-12-21

Applied the 25-file Windows repair patch to the TCH-12 working tree at
81519d7. Its SHA-256 was
`d5da7d8d3d41bc8764708aae06a15b29957adbcc94c2218d2d6d9c750b7373fb`.
The reverse patch check passed. The earlier 136 failures above describe
the state before integration.

| Suite | Passed | Failed | Skipped |
|---|---:|---:|---:|
| Repaired Windows baseline | 3311 | 0 | 62 |
| Combined desktop suite | 3334 | 0 | 63 |
| Tea-ch subset of combined desktop suite | 117 | 0 | 3 |
| Plugin | 936 | 0 | 0 |
| Free Space and Notes backup Electron tests | 3 | 0 | 0 |

Every test in the repaired baseline kept its status by file and full
test name. TCH-12 added 23 passes and one opt-in cancellation skip.
Inventory, generation and cancellation smoke tests were disabled.
Both TypeScript checks, the layer check and the Electron build passed.
The targeted window tests used the checksum-verified cached Electron
45.2.1 Windows x64 runtime and disposable homes. The full Playwright
suite and native macOS behavior remain unverified.

## Windows worker cleanup on 2026-12-21

All three live checks passed with Ollama 0.40.25 and the installed
llama3.2:latest digest from the previous smoke. Each used a fresh server
on 127.0.0.1 port 11435, confirmed cloud disablement, zero loaded models
and one existing conhost.exe child before dispatch. Each server logged
exactly one generation request. The prompt and limits came from smoke().

| Case | Client outcome | HTTP | Third clean reading by |
|---|---|---:|---:|
| Normal completion | stop after 2 generated tokens in 2347 ms | 200 | 1240 ms |
| Stop at 400 ms | AbortError | 499 | 747 ms |
| Caller deadline at 600 ms | TimeoutError | 499 | 574 ms |

The times start at client completion or signal delivery. Each clean
reading required an empty /api/ps model list and no direct server child
except the original console host. Three consecutive clean readings
preceded server teardown in every case. Observed ollama.exe and
llama-server.exe children had exited. All sampled child PIDs were gone
after teardown and port 11435 closed. The original Ollama processes
(20092 and 16916) and port 11434 remained.

The normal completion rerun resolves the earlier worker uncertainty
for this configuration. Polling can miss short-lived processes. The
two interruptions exercised cold requests and do not prove mid-token
cancellation, crash recovery, paired execution or macOS behavior.

To repeat with explicit live authorization, use PowerShell 7 from the
repository root. The script requires the installed model and refuses
an occupied test port or a changed pin.

```powershell
./app/tools/verify_ollama_cleanup.ps1 -Digest a80c4f17acd55265feec403c7aef86be0c25983ab279d83f3bcd3abbcb5b8b72
```

## Paired adapter verification on 2026-12-21

With live flags off, 3344 desktop tests passed, 63 were skipped and none
failed. All 3397 previous tests kept their status. The ten new tests use
mocked HTTP and disposable real stores. They cover call order, approval
and pin checks, scoring, cancellation, cleanup, checkpoint recovery and
limits. Both type checks, the layer check and all 936 plugin tests passed.
The paired adapter still needs its separate live pilot with a native
server owner. No generation request was sent in this verification.

## First Windows paired attempt on 2026-12-21

The server owner started Ollama 0.40.25 on 127.0.0.1 port 11435 with
cloud disabled. The pilot used the same llama3.2:latest Q4_K_M digest as
the smoke tests, seed 42, four calls maximum, 45 seconds per call and
180 seconds overall. Each arm had a 2048-token context, 128 output tokens,
1024 input bytes and 2048 output bytes. The candidate added one formatting
instruction to omit labels, punctuation and explanations.

Attempt `pilot-1` stopped before the candidate call. The baseline took
3518 ms including checks, used 18 prompt and 85 output tokens and failed
the first exact match. The native owner reported idle, idle, busy, idle.
The third reading blocked dispatch. The receipt's generic timeout or
worker exit reason obscures that busy reading. Both pairs are invalid.
The single matching receipt and the interrupted experiment remain under
`D:/Tea-ch-lab/results/tch-12-pilot-20261221/.queue-tea/teach/queue-tea-d6ac8b`.
The temporary listener closed and no checkpoint or lock remained.

A regression test reproduced the late busy reading. The runner now
requires three consecutive clean native and model-list checks before
and after each call, with a five-second deadline. A busy reading resets
the streak. A new attempt requires explicit authorization and a fresh
evidence directory. The supervisor uses `-PairedHome` for this mode.
Omitting that parameter selects the separate three-request smoke checks.

## Second Windows paired attempt on 2026-12-21

The separately authorized retry used the same manifest and a new experiment
ID, `pilot-fcd9e00d-5926-4a7f-8c9d-ef474680ae36`. The evidence directory is
`D:/Tea-ch-lab/results/tch-12-pilot-20261221-02`. The first attempt remains
unchanged. The temporary server confirmed cloud disablement and logged two
generation requests, both HTTP 200.

The first baseline again failed the exact match. It used 18 prompt tokens
and 85 output tokens in 5238 ms including native checks. Owner checks 4
and 5 observed a busy llama-server.exe. The runner waited for three clean
samples and checked again before dispatching the candidate.

The candidate response failed validation. The recorded reason was
`Invalid or changed local generation`. The original check grouped several
conditions together, and no raw answer was saved. The exact cause is unknown.
The run stopped without dispatching the second task. Both pairs count as
invalid. This attempt provides no evidence of a lesson improvement or
regression. Later code distinguishes completion, budget, token count and
model pin errors using fixed messages.

Checks 12 and 13 saw busy workers, followed by three clean readings.
The temporary process tree exited and port 11435 closed. The original
listener on 11434 remained. The store contained exactly one receipt bound
to the experiment and manifest, with no active checkpoint or lock.

## Diagnostic reproduction on 2026-12-21

Attempt `pilot-de663709-9c19-465d-abc1-d4dfb4f97d3c` used the same manifest
as the second attempt, including seed 42 and the 128-token output limit.
The new receipt includes sanitized completion and token counters for the
rejected call, separate from scored calls. It contains no answer text.

| First task | Prompt tokens | Output tokens | Result |
|---|---:|---:|---|
| Baseline | 18 | 85 | Failed exact match |
| Candidate | 32 | 128 | Ollama reported length at the generation limit |

Both HTTP requests returned 200. The runner rejected the truncated
candidate, skipped task two and marked both pairs invalid. The failed
completion assertion was a consequence of interruption. Three clean
readings preceded teardown, port 11435 closed and no temporary worker or
checkpoint remained. The matching receipt is under
`D:/Tea-ch-lab/results/tch-12-pilot-20261221-03/.queue-tea/teach/queue-tea-d6ac8b/receipt`.

This confirms truncation on the diagnostic attempt and makes it the
likely explanation for the prior failure. The earlier receipt cannot
establish its exact completion reason. Neither attempt establishes
lesson quality. Offline checks passed with 129 Tea-ch tests, three live
checks skipped and the desktop type check passing.

## Windows native-template pilot on 2026-12-21

Experiment `pilot-130b5efe-3454-48c0-8e6d-a08d1a5f8995` finished on
Ollama 0.40.25 with cloud disabled. Apart from attempt metadata and state,
the suite version was the only changed manifest input from the diagnostic
run. Both profile hashes, seed 42, scorer and budgets matched, including
the 128-output-token limit. The server logged exactly four HTTP 200
generation requests.

| Task | Arm | Prompt tokens | Output tokens | Elapsed ms | Exact match |
|---|---|---:|---:|---:|---|
| Uppercase | Baseline | 42 | 2 | 4938 | Yes |
| Uppercase | Candidate | 56 | 2 | 4919 | Yes |
| Addition | Candidate | 60 | 2 | 4796 | Yes |
| Addition | Baseline | 46 | 14 | 4955 | No |

The first candidate call previously reached 128 tokens. With the native
template it completed in two. There was no reason to raise the cap.
One pair improved and one tied, with no regressions or invalid pairs.
Two synthetic development tasks leave qualification inconclusive.

The store held one verified receipt under
`D:/Tea-ch-lab/results/tch-12-pilot-20261221-04/.queue-tea/teach/queue-tea-d6ac8b/receipt`.
Three final clean readings completed within 605 ms. The temporary server
tree exited, port 11435 closed, and the original listener remained on
11434. No checkpoint or lock remained. The desktop type check and 129
offline Tea-ch tests passed, with three opt-in smoke tests skipped.

## Windows development extension on 2026-12-21

Both batches reused the preceding native pilot's profile hashes, model,
seed and token limits. Each finished within 180 seconds with ten successful
HTTP requests, zero retries and zero invalid pairs. Exact answers after
trimming determined the scores.

| Batch and task | Expected | Baseline | Candidate |
| --- | --- | --- | --- |
| A lowercase | frost | Miss | Miss |
| A multiplication | 56 | Miss | Miss |
| A city | Lima | Miss | Pass |
| A alphabetical first | kiwi | Miss | Miss |
| A punctuation | Go! | Miss | Pass |
| B uppercase | MAPLE | Pass | Pass |
| B subtraction | 57 | Miss | Miss |
| B code | R04 | Miss | Miss |
| B second largest | 14 | Miss | Pass |
| B joining | red-fox | Pass | Pass |

The candidate passed 5/10 and baseline passed 2/10. Three pairs improved,
none regressed and seven tied, including five shared failures. Neither
receipt retains answers, so the exact causes of misses remain unknown.
Both verdicts are inconclusive. These public tasks cannot establish
activation eligibility.

Evidence under `D:/Tea-ch-lab/results/` includes one manifest-matched
receipt per directory.

- `tch-12-extension-20261221-a` — `pilot-2f68801c-f355-4c25-8dc8-93768090e496`
- `tch-12-extension-20261221-b` — `pilot-33e04a78-2ce8-4adf-9fad-9914c09c71ef`

Both temporary process trees exited and port 11435 closed. The original
listener remained on 11434. No checkpoint or shared lock remained.
Desktop type checking passed. Focused offline tests passed 131 with three
opt-in skips.
