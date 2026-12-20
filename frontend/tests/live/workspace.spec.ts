import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'

test('register, onboard, invite and manage an employee using PostgreSQL', async ({ page, browser }) => {
  const tag = randomUUID().slice(0, 8)
  const email = 'owner-' + tag + '@example.test'
  const employeeEmail = 'riya-' + tag + '@example.test'
  const password = 'LiveTestPass123!'

  await page.goto('/register?plan=Growth')
  await expect(page.getByText('Selected plan · Growth')).toBeVisible()
  await page.getByLabel('Full name').fill('Demo Owner')
  await page.getByLabel('Business name').fill('Live Studio ' + tag)
  await page.getByLabel('Work email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByLabel('Company size').selectOption('1–15 employees')
  await page.getByLabel('Industry').selectOption('Retail')
  await page.getByRole('button', { name: 'Continue to setup' }).click()
  await expect(page.getByRole('heading', { name: 'Business profile' })).toBeVisible()
  await expect(page.getByLabel('Industry')).toHaveValue('Retail')
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.getByLabel('Primary city').fill('Pune')
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.getByLabel('Department name').fill('Operations')
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.getByLabel('Work email').fill('first-' + tag + '@example.test')
  const onboardingResponse = page.waitForResponse(
    (response) => response.url().endsWith('/onboarding') && response.request().method() === 'POST',
  )
  await page.getByRole('button', { name: 'Finish setup' }).click()
  const onboarding = await onboardingResponse
  expect(onboarding.status()).toBe(201)
  const { invitation: firstInvitation } = await onboarding.json()
  expect(firstInvitation?.delivery).toBe('manual')
  await expect(page.getByLabel('Invitation link', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Open workspace' }).click()
  await expect(page).toHaveURL(/\/workspace\/[^/]+\/dashboard$/)
  await expect(page.getByRole('heading', { name: 'Workforce overview', exact: true })).toBeVisible()
  const dashboard = page.url()

  await page.reload()
  await page.getByRole('link', { name: 'Add employee' }).click()
  await page.getByLabel('Full name').fill('Riya Sethi')
  await page.getByLabel('Work email').fill(employeeEmail)
  await expect(page.getByText('Tavernum assigns an employee ID', { exact: false })).toBeVisible()
  await page.getByLabel('Designation').fill('Associate')
  await page.getByLabel('Department', { exact: true }).selectOption({ label: 'Operations' })
  await page.getByRole('button', { name: 'Create employee' }).click()
  await expect(page.getByRole('heading', { name: 'Riya Sethi' })).toBeVisible()
  const profile = page.url()
  await expect(page.getByText('Associate · EMP-002')).toBeVisible()

  await page.getByRole('button', { name: 'Send invitation', exact: true }).click()
  const inviteLink = page.getByLabel('Invitation link', { exact: true })
  await expect(inviteLink).toBeVisible()
  const invite = await browser.newContext({ baseURL: new URL(profile).origin })
  try {
    const employeePage = await invite.newPage()
    await employeePage.goto(await inviteLink.inputValue())
    await expect(employeePage.getByText(employeeEmail, { exact: true })).toBeVisible()
    await employeePage.getByLabel('Create a password').fill(password)
    await employeePage.getByRole('button', { name: 'Accept invitation' }).click()
    await expect(employeePage).toHaveURL(/\/employee\/dashboard\?organization=/)
    await expect(employeePage.getByRole('heading', { name: 'Welcome, Riya' })).toBeVisible()
    await expect(employeePage.getByText('EMP-002', { exact: true })).toBeVisible()
    await employeePage.getByRole('button', { name: 'Check in', exact: true }).click()
    await expect(employeePage.getByText('Check-in recorded.')).toBeVisible()
    await page
      .getByRole('navigation', { name: 'Workspace navigation' })
      .getByRole('link', { name: 'Attendance' })
      .click()
    const ownerRecord = page.getByRole('row', { name: /Riya Sethi/ })
    await expect(ownerRecord.getByText('Present', { exact: true })).toBeVisible()
    await expect(ownerRecord.getByRole('cell').nth(2)).not.toHaveText('—')
    await expect(ownerRecord.getByRole('cell').nth(3)).toHaveText('—')

    await employeePage.reload()
    await employeePage.getByRole('button', { name: 'Check out', exact: true }).click()
    await expect(employeePage.getByText('Check-out recorded.')).toBeVisible()
    await employeePage
      .getByRole('navigation', { name: 'Workspace navigation' })
      .getByRole('link', { name: 'Attendance' })
      .click()
    await employeePage.getByRole('link', { name: 'Attendance history' }).click()
    await expect(
      employeePage.getByRole('region', { name: 'My attendance history' }).getByText('Present'),
    ).toBeVisible()
    await page.reload()
    await expect(ownerRecord.getByRole('cell').nth(3)).not.toHaveText('—')
    await page.getByRole('link', { name: 'Monthly calendar' }).click()
    await expect(page.getByRole('button', { name: /1 present/ })).toBeVisible()

    const organizationId = new URL(dashboard).pathname.split('/')[2]
    const summary = await page.request.get(`/api/v1/organizations/${organizationId}/summary`)
    expect(summary.ok()).toBeTruthy()
    const { date } = await summary.json()
    await page
      .getByRole('navigation', { name: 'Workspace navigation' })
      .getByRole('link', { name: 'Shifts' })
      .click()
    await page.getByRole('link', { name: 'Templates', exact: true }).click()
    await page.getByRole('button', { name: 'Add template' }).click()
    const template = page.getByRole('dialog', { name: 'Add shift template' })
    await template.getByLabel('Template name').fill('Opening shift')
    await template.getByLabel('Start time').fill('09:00')
    await template.getByLabel('End time').fill('13:00')
    await template.getByRole('button', { name: 'Save changes' }).click()
    await expect(
      page.getByRole('region', { name: 'Shift templates' }).getByText('Opening shift'),
    ).toBeVisible()
    await page.getByRole('link', { name: 'Create shift' }).click()
    await page.getByLabel('Start from a template').selectOption({ label: 'Opening shift' })
    await page.getByLabel('Employee', { exact: true }).selectOption({ label: 'Riya Sethi' })
    await page.getByLabel('Shift date').fill(date)
    await page.getByRole('button', { name: 'Save shift' }).click()
    await expect(
      page
        .getByRole('region', { name: 'Weekly shift grid' })
        .getByRole('button', { name: /Opening shift.*Draft/ }),
    ).toBeVisible()
    await employeePage
      .getByRole('navigation', { name: 'Workspace navigation' })
      .getByRole('link', { name: 'Shifts' })
      .click()
    await expect(employeePage.getByText('No upcoming shifts')).toBeVisible()
    await page.getByRole('button', { name: 'Publish schedule' }).click()
    await page.getByRole('button', { name: 'Confirm publish' }).click()
    await expect(page.getByText('Weekly schedule published.')).toBeVisible()
    await employeePage.reload()
    await expect(employeePage.getByRole('heading', { name: 'My shifts' })).toBeVisible()
    await expect(employeePage.getByText('Opening shift', { exact: true })).toBeVisible()
    await expect(employeePage.getByText('09:00–13:00', { exact: true })).toBeVisible()
  } finally {
    await invite.close()
  }
  await page.goto(profile)
  await expect(page.getByText(`This employee can sign in using ${employeeEmail}.`)).toBeVisible()

  await page.getByRole('link', { name: 'Edit employee' }).click()
  await page.getByLabel('Designation').fill('Team lead')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Team lead · EMP-002')).toBeVisible()
  await page.getByRole('button', { name: 'Archive employee' }).click()
  await page.getByRole('button', { name: 'Confirm change' }).click()
  await expect(page.getByRole('button', { name: 'Restore employee' })).toBeVisible()

  await page.locator('summary[aria-label="Account menu"]').click()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('heading', { name: 'Welcome back.' })).toBeVisible()
  await page.goto(profile)
  await expect(page).toHaveURL(/\/login$/)
  await page.getByLabel('Work email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Log in', exact: true }).click()
  await expect(page).toHaveURL(dashboard)
  await page
    .getByRole('navigation', { name: 'Workspace navigation' })
    .getByRole('link', { name: 'Employees' })
    .click()
  await page.getByRole('link', { name: 'Archived' }).click()
  await expect(page.getByRole('row', { name: /Riya Sethi.*Team lead.*Archived/ })).toBeVisible()
})
