// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { t } from '../../../../l10n/en'
import { SkyDial } from './sky_dial'

afterEach(cleanup)

describe('the sky dial', () => {
  it('draws all five marks, so none depends on a font having the glyph', () => {
    render(<SkyDial sky="night" onPick={() => undefined} />)

    const buttons = screen.getAllByRole('button')
    expect(buttons).toHaveLength(5)
    for (const button of buttons) {
      expect(button.querySelectorAll('svg.dial-mark')).toHaveLength(1)
      expect(button.textContent).toBe('')
    }
  })

  it('names each sky and marks the one picked', () => {
    const onPick = vi.fn()
    render(<SkyDial sky="night" onPick={onPick} />)

    expect(screen.getByRole('button', { name: t.sky.choices.night }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: t.sky.choices.evening }))
    expect(onPick).toHaveBeenCalledWith('evening')
  })
})
