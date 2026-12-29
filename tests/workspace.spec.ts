import { test, expect, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function explore(page: Page) {
  await page.goto('/')
  await button(page, 'Explore demo workspace').click()
  await expect(page.getByRole('heading', { name: /Hima/ })).toBeVisible()
}
test('task completion updates progress and survives reload', async ({ page }) => {
  await explore(page)
  await page.getByRole('checkbox', { name: 'Complete Finalize homepage mockups' }).click()
  await expect(page.getByRole('button', { name: /Tasks completed 28/ })).toBeVisible()
  await page.reload()
  await expect(
    page.getByRole('button', { name: /Website redesign Verdant Labs 88%/ }),
  ).toBeVisible()
  await button(page, 'Search').click()
  await page.getByRole('searchbox').fill('mobile banking')
  await expect(page.getByRole('button', { name: /Mobile banking app Project/ })).toBeVisible()
})
test('sign up, add client, plan a project, invite a client, approve work and record payment', async ({
  page,
  browser,
}) => {
  await page.goto('/')
  await button(page, 'Create workspace').click()
  await page.getByLabel('Full name').fill('Morgan Park')
  await page.getByLabel('Studio name').fill('Park Studio')
  await page.getByLabel('Email address').fill('studio@example.test')
  await page.getByLabel('Password', { exact: true }).fill(randomUUID())
  await button(page, 'Create workspace').click()
  await page.getByRole('link', { name: 'Clients' }).click()
  await button(page, 'New client').click()
  await page.getByLabel('Company').fill('Evergreen')
  await page.getByLabel('Contact name').fill('Alex Park')
  await page.getByLabel('Contact email').fill('alex@example.test')
  await button(page, 'Create client').click()
  await expect(page.getByRole('heading', { name: 'Evergreen' })).toBeVisible()
  await button(page, 'Add project').click()
  await page.getByLabel('Project name').fill('Storefront')
  await button(page, 'Create project').click()
  await page.getByRole('link', { name: 'Storefront' }).click()
  await button(page, 'Submit work').click()
  await page.getByLabel('Submission title').fill('Brand colors')
  await page.getByLabel('What should the client review?').fill('Check the green in the header.')
  await button(page, 'Submit for approval').click()
  await expect(page.getByText('Pending', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Team' }).click()
  await button(page, 'Invite someone').click()
  await page.getByLabel('Email address').fill('alex@example.test')
  await page.getByRole('combobox', { name: 'Role' }).selectOption('Client')
  await button(page, 'Create invitation').click()
  const invite = await page.getByLabel('Invitation link').inputValue()
  const other = await browser.newPage()
  try {
    await other.goto(invite)
    await other.getByLabel('Full name').fill('Alex Park')
    await other.getByLabel('Email address').fill('alex@example.test')
    await other.getByLabel('Password', { exact: true }).fill(randomUUID())
    await button(other, 'Accept invitation').click()
    await other.getByRole('button', { name: /Brand colors/ }).click()
    await button(other, 'Record decision').click()
    await button(other, 'Confirm').click()
    await expect(other.getByText('Approved', { exact: true })).toBeVisible()
    await button(page, 'Close').click()
    await page.getByRole('link', { name: 'Approvals' }).click()
    await expect(page.getByText('Approved', { exact: true })).toBeVisible()
    await page.getByRole('link', { name: 'Invoices' }).click()
    await button(page, 'New invoice').click()
    await page.getByLabel('Description').fill('Design deposit')
    await page.getByLabel('Amount (USD)').fill('450.50')
    await button(page, 'Issue invoice').click()
    await page.getByRole('button', { name: /Design deposit/ }).click()
    await button(page, 'Record payment').click()
    await button(page, 'Confirm').click()
    await expect(
      page.getByRole('button', { name: /Design deposit/ }).getByText('Paid', { exact: true }),
    ).toBeVisible()
  } finally {
    await other.close()
  }
})
test('mobile navigation, invoice modal and narrow dashboard', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await explore(page)
  await expect(page.getByRole('heading', { name: 'My tasks' })).toBeAttached()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await button(page, 'Open navigation').click()
  await page.getByRole('link', { name: 'Invoices' }).click()
  await page.getByRole('button', { name: /INV-1042/ }).click()
  await expect(button(page, 'Print or save PDF')).toBeVisible()
  await button(page, 'Close').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('the board accepts a drag and keyboard editing, and theme survives refresh', async ({
  page,
}) => {
  await explore(page)
  await button(page, 'Dark mode').click()
  await page.getByRole('link', { name: 'Tasks' }).click()
  const first = page.getByRole('button', { name: /Finalize homepage mockups/ })
  const review = page
    .locator('.column')
    .filter({ has: page.getByRole('heading', { name: /In review/ }) })
  await first.dragTo(review)
  await expect(review.getByText('Finalize homepage mockups')).toBeVisible()
  await page.reload()
  await expect(button(page, 'Light mode')).toBeVisible()
  await first.press('Enter')
  await page.getByRole('combobox', { name: 'Status', exact: true }).selectOption('Done')
  await button(page, 'Save changes').click()
  await expect(
    page
      .locator('.column')
      .filter({ has: page.getByRole('heading', { name: /Done/ }) })
      .getByText('Finalize homepage mockups'),
  ).toBeVisible()
})
