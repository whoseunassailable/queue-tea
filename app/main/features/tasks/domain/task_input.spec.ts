import { describe, expect, it } from 'vitest'

import { MESSAGES } from '../../../core/messages'
import { logPathIn, logPathOf } from './task_input'

describe('the task log path', () => {
  it('refuses a folder written with a backslash, as with a slash', () => {
    expect(() => logPathOf('docs\\')).toThrow(MESSAGES.logPathBad)
  })

  it('takes the default path in a realm on a Windows drive, and keeps it as written', () => {
    expect(logPathIn('docs/task_log.md', 'D:\\p\\mine')).toBe('docs/task_log.md')
  })

  it('refuses a Windows path into a parent folder', () => {
    expect(() => logPathIn('..\\other\\log.md', 'D:\\p\\mine')).toThrow(MESSAGES.logPathOutside)
  })

  it('refuses a drive-relative path', () => {
    expect(() => logPathIn('D:x.md', 'D:\\p\\mine')).toThrow(MESSAGES.logPathOutside)
  })

  it('takes the default path in a POSIX realm', () => {
    expect(logPathIn('docs/task_log.md', '/p/mine')).toBe('docs/task_log.md')
  })
})
