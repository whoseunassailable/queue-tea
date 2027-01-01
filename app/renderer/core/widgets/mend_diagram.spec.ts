// @vitest-environment jsdom
import mermaid from 'mermaid'
import { describe, expect, it } from 'vitest'

import { isDiagram } from './draw_diagram'
import { mendDiagram } from './mend_diagram'

// Both as a local model wrote them.
const BRACKETS = `graph TD
    A[User types a message] --> B[Queue-tea UI receives input]
    B --> C[BrewQuest (plugin) gets the text]
    C --> D{Is it (still) "this" quest?}
    D --> |"new work"| F(Ask [how] urgent it is)
    F --> C`
const NAMES = `flowchart TD
    "User" --> "Chat UI"
    "Chat UI" -->|sends| "Model Engine (Claude)"
    "Model Engine (Claude)" --> "User"`

describe('a flowchart a model wrote nearly right', () => {
  it.each([['brackets in its labels', BRACKETS], ['names for its boxes', NAMES]])('with %s can be drawn once it is mended', async (_, text) => {
    await expect(mermaid.parse(text)).rejects.toBeDefined()
    await expect(mermaid.parse(mendDiagram(text))).resolves.toBeTruthy()
  })

  it('keeps one box for one name, and every word', () => {
    expect(mendDiagram(NAMES)).toBe('flowchart TD\n    box1["User"] --> box2["Chat UI"]\n    box2["Chat UI"] -->|sends| box3["Model Engine (Claude)"]\n    box3["Model Engine (Claude)"] --> box1["User"]')
    expect(mendDiagram(BRACKETS)).toContain('C["BrewQuest (plugin) gets the text"]')
  })

  it('leaves alone what is right, and every other kind', () => {
    for (const text of ['graph LR\n  A["One (1)"] --> B["Two"]', 'sequenceDiagram\n  A->>B: hi [there]', 'pie\n  "Tea" : 3']) expect(mendDiagram(text)).toBe(text)
  })
})

it('knows a diagram that doesn’t say it is one, and nothing else', () => {
  for (const text of ['flowchart TD\n  A --> B', 'graph LR;\nA-->B', 'sequenceDiagram\n  A->>B: hi']) expect(isDiagram(undefined, text), text).toBe(true)
  expect(isDiagram('ts', 'graph LR\nA-->B')).toBe(false)
  for (const text of ['graph = new Graph()', 'flowchart', 'graph theory is fun', 'const a = 1']) expect(isDiagram('', text), text).toBe(false)
})
