// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact'
import { useState } from 'preact/hooks'
import { afterEach, describe, expect, it } from 'vitest'

import { TableView } from './other_views'

afterEach(cleanup)

const TEXT = 'name,town\r\nAda,"London"\r\n'
const table = (from = TEXT) => {
  let now = from
  const Host = () => {
    const [text, setText] = useState(from)
    now = text

    return <TableView path="people.csv" text={text} isReadOnly={false} onEdit={setText} />
  }
  render(<Host />)

  return () => now
}
const town = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Row 2, column 2' })
const type = (words: string) => fireEvent.input(town(), { target: { value: words } })

describe('typing in a cell', () => {
  it('is in the file’s text at every key, before the cell is left', async () => {
    const now = table()
    await type('P')
    expect(now()).toBe('name,town\r\nAda,P\r\n')
    await type('Paris, France')
    expect(now()).toBe('name,town\r\nAda,"Paris, France"\r\n')
    expect(town().value).toBe('Paris, France')
  })

  it('in the first row doesn’t change what the file is split at half-way through a word', async () => {
    const now = table('1;2\n3;4\n')
    const first = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Row 1, column 1' })
    for (const letter of ',5') await fireEvent.input(first(), { target: { value: first().value + letter } })
    expect(now()).toBe('1,5;2\n3;4\n')
  })

  it('and leaving it with Escape puts the text back as it was, to the character', async () => {
    const now = table()
    town().focus()
    await type('Par')
    await type('Paris')
    await fireEvent.keyDown(town(), { key: 'Escape' })
    expect(now()).toBe(TEXT)
    expect(town().value).toBe('London')
    expect(document.activeElement).not.toBe(town())
  })
})
