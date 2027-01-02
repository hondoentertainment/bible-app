import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { mockBibleApi } from './mockApi'

const quoteUrl = (text: string) => `/?mode=quote&quote=${encodeURIComponent(btoa(text))}`

async function search(page: Page, term: string) {
  await page.locator('#subject-search').fill(term)
  await page.locator('#subject-search').press('Enter')
}

test.describe('reader journeys', () => {
  // The service worker would answer before the mocked API does.
  test.use({ serviceWorkers: 'block' })

  test.beforeEach(async ({ page }) => {
    await mockBibleApi(page)
    await page.addInitScript(() => localStorage.setItem('bible-app-onboarding-dismissed', 'true'))
  })

  test('a range is found, shown without markers, and read in its chapter', async ({ page }) => {
    await page.goto('/')
    await search(page, 'John 3:16')
    await expect(page.getByText('Text of JHN.3.16.', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: /Read passage/ }).click()
    await expect(page.locator('mark')).toContainText('Sixteenth verse')
  })

  test('Back returns to the previous search, then home', async ({ page }) => {
    await page.goto('/')
    await search(page, 'John 3:16')
    await expect(page.getByText('Text of JHN.3.16.', { exact: true })).toBeVisible()
    await search(page, 'Psalm 23')
    await expect(page.getByText(/Opening of PSA.23/)).toBeVisible()
    await page.goBack()
    await expect(page.getByText('Text of JHN.3.16.', { exact: true })).toBeVisible()
    await page.goBack()
    await expect(page.getByLabel('Browse subjects')).toBeVisible()
    await page.goForward()
    await expect(page.getByText('Text of JHN.3.16.', { exact: true })).toBeVisible()
  })

  test('Back closes a story and a theme trail opens another', async ({ page }) => {
    await page.goto('/?mode=stories&story=shawshank')
    const title = page.getByRole('heading', { level: 2 }).first()
    await expect(title).toContainText('Shawshank')
    await page.getByRole('region', { name: 'Continue exploring' }).getByRole('button', { name: /^Story/ }).first().click()
    await expect(title).not.toContainText('Shawshank')
    await page.goBack()
    await expect(title).toContainText('Shawshank')
  })

  test('a quote explains its match, and an unrelated one says there is none', async ({ page }) => {
    await page.goto(quoteUrl('Hope is a good thing, maybe the best of things.'))
    await expect(page.getByText(/Matched on “hope”/)).toBeVisible()
    await page.goto(quoteUrl('The quarterly invoice is due on Friday at noon.'))
    await expect(page.getByText(/No strong theme matches/)).toBeVisible()
  })

  test('an outage offers the references and a retry', async ({ page }) => {
    await page.route('**/api/bible/**', (route) => route.fulfill({ status: 500, body: 'boom' }))
    await page.goto('/?q=John%203:16')
    await expect(page.getByText('John 3:16', { exact: true }).last()).toBeVisible()
    await page.unroute('**/api/bible/**')
    await mockBibleApi(page)
    await page.getByRole('button', { name: 'Try again' }).click()
    await expect(page.getByText('Text of JHN.3.16.', { exact: true })).toBeVisible()
  })

  for (const colorScheme of ['light', 'dark'] as const) {
    for (const path of ['/', '/?q=love', '/?mode=stories', '/?mode=stories&story=shawshank', '/?mode=lyrics', '/?mode=lyrics&artist=A&track=B', '/?mode=quote', `${quoteUrl('Hope and mercy are good things.')}&quoteTitle=Letter`]) {
      test(`meets WCAG AA in ${colorScheme}: ${path}`, async ({ page }) => {
        await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
        await page.goto(path)
        // Views load on demand; checking too early would pass on an empty page.
        await expect(page.locator('main h2').first()).toBeVisible()
        await page.waitForLoadState('networkidle')
        await expect(page.locator('[aria-busy="true"]')).toHaveCount(0)
        if (path === '/?mode=stories') await page.getByRole('tab', { name: /Movies/ }).click()
        const { violations } = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze()
        const report = violations.flatMap((v) =>
          v.nodes.map((n) => `${v.id}: ${n.target} ${n.any[0]?.message ?? ''}`),
        )
        expect(report).toEqual([])
      })
    }
  }
})

test('the app opens without a connection', async ({ page, context }) => {
  await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await context.setOffline(true)
  await page.goto('/?mode=quote')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Quote')
})
