// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/preact'
import type { ComponentChild } from 'preact'
import { afterEach, describe, expect, it } from 'vitest'

import type { Audit } from '../../../../../shared/teacide'
import { t } from '../../../../l10n/en'
import { OutcomeStage, ReadyStage, RunningStage } from './audit_stage'

const AUDIT: Audit = { id: 'a-1', mode: 'quick', area: '', perspectives: [], evidence: [], started: '2026-12-01T12:00:00Z', finished: '2026-12-01T12:05:00Z', outcome: 'done', error: null, summary: '', findings: [], held: 0, dropped: 0 }
const after = (outcome: Audit['outcome']) => <OutcomeStage audit={{ ...AUDIT, outcome }} isRunning={false} onRetry={() => {}} />

afterEach(cleanup)

describe('Tea-cide on its own page', () => {
  it.each<[mood: string, title: string, stage: ComponentChild]>([
    ['idle', t.teacide.readyTitle('quick'), <ReadyStage mode="quick" shots={[]} eyes={[]} area="" realm="alpha" />],
    ['working', t.teacide.runningTitle(2), <RunningStage shots={2} progress={null} />],
    ['done', t.teacide.nothingFound, after('done')],
    ['failed', t.teacide.failedTitle, after('failed')],
    ['stopped', t.teacide.stoppedTitle, after('stopped')],
  ])('looks %s when its title says so', (mood, title, stage) => {
    render(<>{stage}</>)
    const bot = screen.getByRole('region', { name: title }).querySelector('svg.bot')!

    expect(bot.getAttribute('class')).toBe(`bot ${mood}`)
    expect(bot.getAttribute('aria-hidden')).toBe('true')
  })
})
