import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { mockBibleApi } from './mockApi'

// Runs the real model in the browser, so this is the check that it works as shipped.
test.describe('matching by meaning', () => {
  test.beforeEach(async ({ page }) => {
    await mockBibleApi(page)
  })

  const quoteUrl = (text: string) =>
    `/?mode=quote&quoteTitle=Letter&quote=${encodeURIComponent(Buffer.from(text).toString('base64'))}`

  test('turning it on re-reads the quote, and it is remembered offline', async ({ page, context }) => {
    test.slow()
    await page.goto(quoteUrl('Nobody at the party knew my name.'))
    await expect(page.getByText('No strong theme matches found')).toBeVisible()

    await page.getByRole('button', { name: 'Turn on' }).click()
    await expect(page.getByText('Close in meaning to this line.').first()).toBeVisible({ timeout: 45_000 })
    await expect(page.getByText('Matching by meaning is on')).toBeVisible()
    // Scan the settled page, not the fade-in.
    await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)))
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
    expect(violations).toEqual([])

    await page.evaluate(() => navigator.serviceWorker.ready)
    await page.reload()
    await expect(page.getByText('Close in meaning to this line.').first()).toBeVisible({ timeout: 20_000 })
    await context.setOffline(true)
    await page.reload()
    await expect(page.getByText('Close in meaning to this line.').first()).toBeVisible({ timeout: 20_000 })
  })

  test('a whole sentence can be searched', async ({ page }) => {
    test.slow()
    await page.goto('/?q=' + encodeURIComponent('there is nobody I can talk to'))
    await page.getByRole('button', { name: 'Turn on' }).click()
    await expect(
      page.getByRole('region', { name: 'Matched topics' }).getByText('Loneliness'),
    ).toBeVisible({ timeout: 45_000 })
  })

  test('a failed download falls back to matching by words', async ({ page }) => {
    await page.route('**/meaning/v1/**', (route) => route.abort())
    await page.goto(quoteUrl('I still hold on to hope today.'))
    await page.getByRole('button', { name: 'Turn on' }).click()
    await expect(page.getByText('It could not be loaded')).toBeVisible({ timeout: 20_000 })
    await expect(page.getByText('Matched on “hope”')).toBeVisible()
  })
})
