import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js'
import { z } from 'zod'

import { QUEUE_TEA_COMMANDS } from '../../../../../hooks/core/session/commands'
import { DONE_TOOL } from '../../../../../hooks/features/tasks/presentation/constants/tasks_text'
import { HELPER_IDS } from '../../../../../hooks/shared/records/domain/services/helpers'
import { TEST_PROFILE_IDS } from '../../../../../hooks/shared/records/domain/services/test_profile'
import type { Logger } from '../../../core/logger'
import { CODEX_LIMITS, CODEX_TEXT } from '../domain/constants'
import { CodexRefusal, codexOperations } from '../domain/operations'
import type { CodexContext } from '../domain/operations'
import { helperInstructions } from './definitions'

export const createCodexServer = (context: CodexContext, log: Logger) => {
  const server = new McpServer({ name: 'queue-tea', version: '1.0.0' }, { instructions: CODEX_TEXT.instructions })
  const ops = codexOperations(context)
  const run = async (work: () => Promise<unknown> | unknown): Promise<CallToolResult> => {
    try {
      return { content: [{ type: 'text', text: JSON.stringify(await work()) }] }
    } catch (err) {
      log.error('Queue-tea Codex tool failed', err)

      return { isError: true, content: [{ type: 'text', text: err instanceof CodexRefusal ? err.message : CODEX_TEXT.failure }] }
    }
  }
  const description = (name: string) => QUEUE_TEA_COMMANDS.find(c => c.name === name)!.description
  const annotations = (readOnlyHint: boolean) => ({ readOnlyHint, destructiveHint: false, openWorldHint: false })
  const message = z.string().trim().min(1).max(CODEX_LIMITS.message)
  const taskId = z.string().trim().min(1).max(200)
  const helper = z.enum(HELPER_IDS as ['commit-chai-n', 'mocha-mockup', 'chai-pter', 'tea-dd', 'tea-concile', 'tea-cide'])
  // Empty evidence passes the schema, so the review's refusal names what is missing instead of a schema error.
  const criterion = z.object({ met: z.boolean().describe(DONE_TOOL.met), evidence: z.string().trim().max(CODEX_LIMITS.checked).describe(DONE_TOOL.evidence) }).strict()
  const verdict = z.object({ implemented: z.boolean().describe(DONE_TOOL.implemented), evidence: z.string().trim().max(CODEX_LIMITS.checked).describe(DONE_TOOL.verdict) }).strict()
  const reviewInput = z.object({ taskId, checked: z.string().trim().max(CODEX_LIMITS.checked).default(''), criteria: z.array(criterion).max(CODEX_LIMITS.criteria).default([]).describe(CODEX_TEXT.criteria), recommendations: z.array(verdict).max(CODEX_LIMITS.criteria).default([]).describe(CODEX_TEXT.recommendations) }).strict()

  server.registerTool('queue_tea', { description: 'Read Queue-tea’s current task, feature and priority queue in this folder. Use the desktop app for the interactive menu.', inputSchema: z.object({}).strict(), annotations: annotations(true) }, () => run(ops.queue))
  for (const name of ['brew', 'instant', 'tea'] as const) {
    server.registerTool(name, { description: description(name), inputSchema: z.object({ request: message }).strict(), annotations: annotations(true) }, ({ request }) => run(() => ops.errand(name === 'tea' ? 'tea' : 'brew', request)))
  }
  server.registerTool('steep', { description: description('steep'), inputSchema: z.object({ message, title: z.string().trim().min(1).max(CODEX_LIMITS.title).optional(), parentId: taskId.optional() }).strict(), annotations: annotations(false) }, input => run(() => ops.steep(input.message, input.title, input.parentId)))
  server.registerTool('feature', { description: description('feature'), inputSchema: z.object({ args: z.string().trim().max(CODEX_LIMITS.title).default('') }).strict(), annotations: annotations(false) }, ({ args }) => run(() => ops.feature(args)))
  for (const name of ['done', 'task_looks_done']) {
    server.registerTool(name, { description: `${description('done')}. Supply the taskId from queue_tea. Does not finish it. ${CODEX_TEXT.criteria}`, inputSchema: reviewInput, annotations: annotations(false) }, ({ taskId, checked, criteria, recommendations }) => run(() => ops.review(taskId, checked, criteria, recommendations)))
  }
  server.registerTool('helper_instructions', { description: 'Read the shared instructions and companion skill names for a Queue-tea helper. Does not launch a model or mark the helper as run.', inputSchema: z.object({ helper }).strict(), annotations: annotations(true) }, ({ helper }) => run(() => ({ instructions: helperInstructions(helper) })))
  server.registerTool('helper_finished', { description: 'Record a helper after its work has actually completed on the supplied current task. Never call for brew/instant/tea errands.', inputSchema: z.object({ taskId, helper, report: z.string().max(CODEX_LIMITS.report).optional().describe(CODEX_TEXT.report) }).strict(), annotations: annotations(false) }, ({ taskId, helper, report }) => run(() => ops.helperFinished(taskId, helper, report)))
  server.registerTool('set_test_profile', { description: 'Record the test profile Tea-DD picked for the supplied current task, with the reason, before running its checks. Call again to move up. If Rohan chose the profile, it stands and nothing changes.', inputSchema: z.object({ taskId, profile: z.enum(TEST_PROFILE_IDS as ['quick', 'standard', 'deep', 'critical', 'release']), reason: z.string().trim().min(1).max(CODEX_LIMITS.reason) }).strict(), annotations: annotations(false) }, ({ taskId, profile, reason }) => run(() => ops.testProfile(taskId, { id: profile, reason })))

  return server
}
