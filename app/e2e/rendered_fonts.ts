import type { Page } from '@playwright/test'

// Which faces Chromium actually drew an element's text with, counted in
// glyphs. A computed font-family only lists what was asked for; this says
// whether the figures in a title came from Nunito Sans or from Marcellus,
// which draws 1 as I and 0 as O.
export const drawnFaces = async (page: Page, selector: string): Promise<{ body: number; title: number; figures: number }> => {
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  const text = await page.locator(selector).first().evaluate(el => (el instanceof HTMLInputElement ? el.value : (el.textContent ?? '')))
  const cdp = await page.context().newCDPSession(page)
  try {
    await cdp.send('DOM.enable')
    await cdp.send('CSS.enable')
    const { root } = await cdp.send('DOM.getDocument', { depth: -1, pierce: true })
    const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector })
    const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId })
    const count = (family: RegExp) => fonts.filter(font => family.test(font.familyName)).reduce((sum, font) => sum + font.glyphCount, 0)

    return { body: count(/Nunito Sans/), title: count(/Marcellus/), figures: (text.match(/[0-9%]/g) ?? []).length }
  } finally {
    await cdp.detach()
  }
}
