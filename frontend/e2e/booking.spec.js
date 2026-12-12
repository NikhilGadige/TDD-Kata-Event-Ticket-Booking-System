import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'

async function signIn(page, email, password) {
  await page.goto('/')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

async function register(page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Create an account' }).click()
  await submitRegistration(page)
}

async function submitRegistration(page) {
  await page.getByLabel('Email').fill(`attendee-${randomUUID()}@example.com`)
  await page.getByLabel('Password', { exact: true }).fill('e2e-attendee-password')
  await page.getByRole('button', { name: 'Create account', exact: true }).click()
}

async function seedEvents(request) {
  const login = await request.post('/api/auth/login', {
    data: { email: 'organizer@example.com', password: 'e2e-organizer-password' },
  })
  expect(login.ok()).toBeTruthy()
  const { access_token } = await login.json()
  const events = [
    ['Midnight Jazz Society', 'The Lantern Room', 'concert', 32, 34],
    ['Studio North Design Forum', 'Foundry Hall', 'conference', 68, 72],
    ['City Lights Basketball', 'Cedar Arena', 'sports', 24, 0],
  ]
  for (const [index, [name, venue, category, price, seats]] of events.entries()) {
    const startsAt = new Date()
    startsAt.setDate(startsAt.getDate() + 12 + 3 * index)
    startsAt.setHours(19, 30, 0, 0)
    const result = await request.post('/api/events', {
      headers: { Authorization: `Bearer ${access_token}` },
      data: {
        code: `DEMO-${index}`, name, venue, category, ticket_price: price,
        seats_available: seats, starts_at: startsAt.toISOString(),
      },
    })
    expect(result.status()).toBe(201)
  }
}

async function capture(page, file, fullPage = true) {
  if (process.env.CAPTURE_SCREENSHOTS === '1') {
    await page.screenshot({ path: `../docs/screenshots/${file}.png`, fullPage, animations: 'disabled' })
  }
}

test('attendee registers, searches, books, and cancels from the SPA', async ({ page, request }) => {
  await seedEvents(request)
  await register(page)
  await expect(page.getByRole('heading', { name: 'Upcoming events', exact: true })).toBeVisible()
  const jazz = page.getByRole('article').filter({ hasText: 'Midnight Jazz Society' })
  await expect(jazz).toBeVisible()
  await expect(page.getByRole('button', { name: 'Sold out' })).toBeDisabled()
  await capture(page, 'events')
  await page.getByRole('button', { name: 'Sports', exact: true }).click()
  await expect(page.getByRole('article')).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Sold out' })).toBeVisible()
  await page.getByRole('button', { name: 'All categories' }).click()
  await expect(page.getByRole('article')).toHaveCount(3)
  await page.getByLabel('Event name').fill('Midnight')
  await page.getByRole('button', { name: 'Search events' }).click()
  await expect(page.getByRole('article')).toHaveCount(1)
  await jazz.getByRole('button', { name: 'Book' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Tickets').fill('2')
  await expect(dialog.getByText('$64.00')).toBeVisible()
  await capture(page, 'booking-form', false)
  await dialog.getByRole('button', { name: 'Confirm booking' }).click()
  await expect(jazz.getByText('32 seats available')).toBeVisible()
  await page.getByRole('button', { name: 'My bookings' }).click()
  const booking = page.getByRole('article').filter({ hasText: 'Midnight Jazz Society' })
  await expect(booking.getByText('Confirmed')).toBeVisible()
  await capture(page, 'my-bookings')
  await booking.getByRole('button', { name: 'Cancel booking' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel booking' }).click()
  await expect(booking.getByText('Cancelled')).toBeVisible()
  await page.getByRole('button', { name: 'Explore events' }).click()
  await expect(jazz.getByText('34 seats available')).toBeVisible()
})

test('admin creates, edits, adds capacity, and deletes an event', async ({ page }) => {
  await signIn(page, 'organizer@example.com', 'e2e-organizer-password')
  await page.getByRole('button', { name: 'Manage events' }).click()
  await page.getByRole('button', { name: 'New event' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Event code').fill('E2E-ART-001')
  await dialog.getByLabel('Event name').fill('Contemporary Print Fair')
  await dialog.getByLabel('Venue').fill('West Gallery')
  await dialog.getByLabel('Category').fill('theatre')
  const nextYear = new Date().getFullYear() + 1
  await dialog.getByLabel('Starts at').fill(`${nextYear}-10-10T19:00`)
  await dialog.getByLabel('Ticket price').fill('19.95')
  await dialog.getByLabel('Initial seats').fill('4')
  await dialog.getByRole('button', { name: 'Create event' }).click()
  const event = page.getByRole('article').filter({ hasText: 'Contemporary Print Fair' })
  await expect(event).toBeVisible()
  await capture(page, 'admin')
  await event.getByRole('button', { name: 'Edit' }).click()
  await dialog.getByLabel('Venue').fill('East Gallery')
  await dialog.getByRole('button', { name: 'Save changes' }).click()
  await expect(event.getByText('East Gallery')).toBeVisible()
  await event.getByRole('button', { name: 'Add seats' }).click()
  await dialog.getByLabel('Seats to add').fill('6')
  await dialog.getByRole('button', { name: 'Add seats' }).click()
  await expect(event.getByText('10 seats available')).toBeVisible()
  await event.getByRole('button', { name: 'Delete' }).click()
  await dialog.getByRole('button', { name: 'Delete event' }).click()
  await expect(event).toHaveCount(0)
})

test('mobile registration and navigation fit the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Good nights start here.' })).toBeVisible()
  const intro = page.locator('.landing-intro')
  await expect(intro).not.toHaveCSS('animation-name', 'none')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(intro).toHaveCSS('animation-name', 'none')
  await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'auto')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.getByRole('link', { name: 'How it works' }).click()
  await expect(page.getByRole('heading', { name: 'A seat in three steps' })).toBeVisible()
  await capture(page, 'landing-mobile')
  await register(page)
  await expect(page.getByRole('heading', { name: 'Upcoming events', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'My bookings' }).click()
  await expect(page.getByRole('heading', { name: 'My bookings' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})

test('public landing leads to account creation and explains cancellation', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Good nights start here.' })).toBeVisible()
  await capture(page, 'landing')
  await page.getByText('When can I cancel a booking?', { exact: true }).click()
  await expect(page.getByText('You can cancel a confirmed booking before its event starts.')).toBeVisible()
  await page.getByRole('link', { name: 'Create your account' }).click()
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible()
  await expect(page.getByLabel('Email')).toBeInViewport()
})

test('category sign-up opens filtered events and empty views offer a next step', async ({ page }) => {
  await page.route(/\/api\/events(?:\/search\?.*)?$/, (route) => route.fulfill({ json: [] }))
  await page.goto('/')
  await page.getByRole('link', { name: 'Explore theatre' }).click()
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible()
  const filtered = page.waitForRequest((request) => new URL(request.url()).searchParams.get('category') === 'theatre')
  await submitRegistration(page)
  await filtered
  await expect(page.getByRole('button', { name: 'Theatre', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await expect(page.getByRole('heading', { name: 'No upcoming events yet' })).toBeVisible()
  await capture(page, 'events-empty')
  await page.getByRole('button', { name: 'My bookings' }).click()
  await page.getByRole('button', { name: 'Find an event' }).click()
  await expect(page.getByRole('heading', { name: 'Upcoming events', exact: true })).toBeVisible()
})

test('password visibility works on sign-in and registration while links scroll smoothly', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('navigation', { name: 'Site navigation' }).getByRole('link', { name: 'Sign in' }).click()
  const password = page.getByLabel('Password', { exact: true })
  await password.fill('visibility-test-password')
  await expect(password).toHaveAttribute('type', 'password')
  await page.getByRole('button', { name: 'Show password' }).press('Space')
  await expect(password).toHaveAttribute('type', 'text')
  await expect(password).toHaveValue('visibility-test-password')
  await page.getByRole('button', { name: 'Hide password' }).click()
  await expect(password).toHaveAttribute('type', 'password')

  await page.getByRole('button', { name: 'Create an account' }).click()
  await expect(password).toHaveAttribute('type', 'password')
  await password.fill('registration-test-password')
  await page.getByRole('button', { name: 'Show password' }).click()
  await expect(password).toHaveAttribute('type', 'text')
  await expect(password).toHaveValue('registration-test-password')
  await page.getByRole('button', { name: 'Hide password' }).click()
  await expect(password).toHaveAttribute('type', 'password')
  await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'smooth')
})
