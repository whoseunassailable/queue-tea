import { randomUUID } from 'node:crypto'
import type { MergeOperation } from '../../../../shared/branches'
import { LockBusy, withFolderLock } from '../../../core/folder_lock'
import { Refusal } from '../../../core/reply'
import type { TasksDeps } from '../../tasks/api/scope'
import { BRANCH_TEXT, operationsFolder } from '../domain/constants'
import { isBranch, isOid } from '../domain/git_rules'

const validId = (id: unknown): id is string => typeof id === 'string' && /^[a-f0-9-]{36}$/.test(id)
export const operationPath = (d: TasksDeps, key: string, id: string) => `${operationsFolder(d.home, key)}/${id}`
export const saveOperation = async (d: TasksDeps, op: MergeOperation) => {
  const file = `${operationPath(d, op.key, op.id)}.json`; const temp = `${file}.${randomUUID()}.tmp`
  await d.host.write(temp, JSON.stringify(op, null, 2))
  const moved = await d.host.move(temp, file)
  if (moved.exitCode) throw new Error(`saving merge operation: ${moved.stderr}`)
}
export const loadOperation = async (d: TasksDeps, key: string, id: unknown): Promise<MergeOperation> => {
  if (!validId(id)) throw new Refusal(BRANCH_TEXT.invalid)
  const op = JSON.parse(await d.host.read(`${operationPath(d, key, id)}.json`)) as MergeOperation
  if (op.version !== 1 || op.key !== key || op.id !== id || !isBranch(op.source) || !isBranch(op.target) || !isOid(op.sourceHead) || !isOid(op.targetHead)) throw new Refusal(BRANCH_TEXT.invalid)
  return op
}
export const operationsOf = async (d: TasksDeps, key: string) => {
  const names = (await d.host.list(operationsFolder(d.home, key))).filter(n => validId(n.replace(/\.json$/, '')) && n.endsWith('.json'))
  const ops = await Promise.all(names.map(n => loadOperation(d, key, n.slice(0, -5))))
  return ops.sort((a, b) => b.created - a.created)
}
// Refuses at once while another window or process runs a branch operation.
export const withBranchLock = async <T>(d: TasksDeps, key: string, work: () => Promise<T>): Promise<T> => {
  try {
    return await withFolderLock(d, operationsFolder(d.home, key), 0, () => work())
  } catch (err) {
    if (err instanceof LockBusy) throw new Refusal(BRANCH_TEXT.busy)
    throw err
  }
}
