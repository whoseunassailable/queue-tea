// Another process writing to a Realm's store, for teach_store.spec.ts. Run with
// vite-node and a JSON plan as its one argument. It prints "ready", waits for a
// line on stdin so every child starts writing at once, then prints each answer
// as a JSON line. With hangAfter set, it prints "landed" once that file has been
// renamed into place and waits there to be killed.
import type { Host } from '../../../../../hooks/core/host/host'
import type { Evidence, LearningRecord } from '../../../../../hooks/features/teach/domain/entities/records'
import { activationUseCases, type ApproveRequest } from '../../../../../hooks/features/teach/domain/usecases/activation'
import { openReview } from '../../../../../tests/unit/teach/comparison'
import { LockBusy } from '../../../core/folder_lock'
import { createLogger } from '../../../core/logger'
import { nodeHost } from '../../../core/node_host'
import { openTeachStore } from './teach_store'

type Plan = { home: string; realm: string; op: 'add' | 'put' | 'approve' | 'remove'; records: unknown[]; expected: string | null; hangAfter: string | null }

const plan = JSON.parse(process.argv[2]!) as Plan
const log = createLogger('prod', line => process.stderr.write(line))
const real = nodeHost(log, async () => ({ exitCode: 0, stdout: '', stderr: '' }))
const host: Host = {
  ...real,
  move: async (from, to) => {
    const moved = await real.move(from, to)
    if (to === plan.hangAfter) {
      process.stdout.write('landed\n')
      await new Promise(() => setInterval(() => {}, 60_000))
    }

    return moved
  },
}
const store = openTeachStore({ host, home: plan.home, now: Date.now, log }, plan.realm)
const { approve } = activationUseCases(openReview)
const write = (record: unknown) => {
  if (plan.op === 'add') return store.evidence.add(record as Evidence)
  if (plan.op === 'put') return store.learning.put(record as LearningRecord, plan.expected)
  if (plan.op === 'remove') return store.removeEvidence(record as string)

  return approve({ store: store.learning, evidence: store.evidence, registry: store.profiles, now: Date.now }, plan.realm, record as ApproveRequest)
}

process.stdout.write('ready\n')
await new Promise(go => process.stdin.once('data', go))
for (const record of plan.records) {
  for (;;) {
    try {
      const answer = await write(record)
      process.stdout.write(`${JSON.stringify(answer)}\n`)
      break
    } catch (err) {
      // Another process held the store past the wait: ask again, as a person would.
      if (!(err instanceof LockBusy)) throw err
      process.stdout.write('busy\n')
    }
  }
}
process.exit(0)
