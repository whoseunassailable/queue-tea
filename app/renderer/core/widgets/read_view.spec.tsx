// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { EngineRead } from '../api/use_engine_read'
import { t } from '../../l10n/en'
import { ReadView } from './read_view'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const ready = (retry: () => void): EngineRead<string> => ({ load: { status: 'ready', data: 'tea' }, note: null, isRefreshing: false, retry, refresh: vi.fn(), adopt: vi.fn() })

describe('a page that throws while it draws', () => {
  it('shows the failed panel instead of going blank, and Try again reads and draws again', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    let isBroken = true
    const Page = ({ data }: { data: string }) => {
      if (isBroken) throw new TypeError('no options')
      return <p>{data} is ready</p>
    }
    const retry = vi.fn()

    render(<ReadView read={ready(retry)} line="Reading…">{data => <Page data={data} />}</ReadView>)

    expect(screen.getByRole('alert').textContent).toContain(t.failed.notShown)
    isBroken = false
    fireEvent.click(screen.getByRole('button', { name: t.failed.tryAgain }))
    expect(retry).toHaveBeenCalledOnce()
    expect(screen.getByText('tea is ready')).not.toBeNull()
  })
})
