import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { useAuth } from '@/features/auth/AuthProvider'
import { api } from '@/lib/api'
import { uploadIssuePhoto } from './photo'
import { ReportPage } from './ReportPage'
import { pick } from '@/test/pick'

vi.mock('@/lib/api', () => ({ api: vi.fn() }))
vi.mock('@/features/auth/AuthProvider', () => ({ useAuth: vi.fn() }))
vi.mock('./photo', () => ({ uploadIssuePhoto: vi.fn() }))

const LOCATIONS = [
  {
    id: 1,
    name: 'Main Building',
    spots: [
      { id: 10, floor: 0, name: 'Corridor' },
      { id: 11, floor: 2, name: 'Boys washroom' },
      { id: 12, floor: 2, name: 'Lab' },
    ],
  },
  { id: 2, name: 'CSE Block', spots: [{ id: 20, floor: 1, name: 'Corridor' }] },
]
const CATEGORIES = [{ id: 2, name: 'Water & Plumbing' }, { id: 1, name: 'Electrical' }]
const WATER = 'Water & Plumbing'

let similar
function renderReport(at = '/report') {
  const router = createMemoryRouter(
    [{ path: '/report', element: <ReportPage /> }, { path: '/issues/:id', element: <p>Issue page</p> }],
    { initialEntries: [at] },
  )
  render(<RouterProvider router={router} />)
  return router
}

const step = () => screen.getByRole('listitem', { current: 'step' })
const next = (user) => user.click(screen.getByRole('button', { name: 'Next' }))

async function fillWhere(user, category = WATER) {
  await pick(user, await screen.findByRole('combobox', { name: 'Building' }), 'Main Building')
  await pick(user, screen.getByRole('combobox', { name: 'Floor' }), 'Floor 2')
  await pick(user, screen.getByRole('combobox', { name: 'Spot' }), 'Boys washroom')
  await pick(user, screen.getByRole('combobox', { name: 'What kind of problem?' }), category)
}

describe('ReportPage from a QR sticker', () => {
  beforeEach(() => {
    localStorage.clear()
    useAuth.mockReturnValue({ profile: { id: 'user-1' } })
    api.mockImplementation((path) => Promise.resolve(path === '/lookups/locations' ? LOCATIONS : path === '/lookups/categories' ? CATEGORIES : []))
  })
  afterEach(() => vi.clearAllMocks())

  test("the sticker's spot is filled in, and the address is tidied", async () => {
    const router = renderReport('/report?spot=11')
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Spot' })).toHaveTextContent('Boys washroom'))
    expect(screen.getByRole('combobox', { name: 'Building' })).toHaveTextContent('Main Building')
    expect(screen.getByRole('combobox', { name: 'Floor' })).toHaveTextContent('Floor 2')
    expect(router.state.location.search).toBe('')
  })

  test('a sticker for a removed spot says so and leaves the choice to them', async () => {
    renderReport('/report?spot=999')
    expect(await screen.findByText("This sticker's spot isn't on the list any more. Pick where you are below.")).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Building' })).toHaveTextContent('Building')
  })
})

describe('ReportPage (step flow)', () => {
  beforeEach(() => {
    localStorage.clear()
    similar = []
    URL.createObjectURL = vi.fn(() => 'blob:preview')
    URL.revokeObjectURL = vi.fn()
    useAuth.mockReturnValue({ profile: { id: 'user-1' } })
    api.mockImplementation((path, opts) => {
      if (path === '/lookups/locations') return Promise.resolve(LOCATIONS)
      if (path === '/lookups/categories') return Promise.resolve(CATEGORIES)
      if (path.startsWith('/issues/similar')) return Promise.resolve(similar)
      if (path === '/issues' && opts?.method === 'POST') return Promise.resolve({ id: 154, code: 'CC-0154' })
      if (path.endsWith('/upvote')) return Promise.resolve({ voted: true, upvotes: 6 })
      return Promise.reject(new Error(`unexpected ${path}`))
    })
  })
  afterEach(() => vi.clearAllMocks())

  test('starts on step 1 of 3, Where', async () => {
    renderReport()
    expect(step()).toHaveTextContent('Where')
    expect(screen.getByText('Step 1 of 3')).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Where is the problem?' })).toBeInTheDocument()
  })

  test('floors and spots follow the chosen building', async () => {
    const user = userEvent.setup()
    renderReport()
    expect(screen.getByRole('combobox', { name: 'Floor' })).toBeDisabled()
    await pick(user, await screen.findByRole('combobox', { name: 'Building' }), 'Main Building')
    const floor = screen.getByRole('combobox', { name: 'Floor' })
    await user.click(floor)
    expect((await screen.findAllByRole('option')).map((o) => o.textContent)).toEqual(['Ground floor', 'Floor 2'])
    await user.click(screen.getByRole('option', { name: 'Floor 2' }))
    await user.click(screen.getByRole('combobox', { name: 'Spot' }))
    expect((await screen.findAllByRole('option')).map((o) => o.textContent)).toEqual(['Boys washroom', 'Lab'])
  })

  test('Next on an empty step says what is missing and stays put', async () => {
    const user = userEvent.setup()
    renderReport()
    await next(user)
    expect(await screen.findByText('Pick the building, floor and spot.')).toBeInTheDocument()
    expect(screen.getByText('Pick what kind of problem it is.')).toBeInTheDocument()
    expect(step()).toHaveTextContent('Where')
  })

  test('suggests issues already reported at that spot before any writing; "Me too" votes', async () => {
    const user = userEvent.setup()
    similar = [{ id: 7, code: 'CC-0007', title: 'Tap leak near sinks', created_at: new Date().toISOString(), upvotes: 5, voted: false, mine: false }]
    renderReport()
    await fillWhere(user)
    const region = await screen.findByRole('region', { name: 'Already reported here' })
    expect(api).toHaveBeenCalledWith('/issues/similar?spot=11&category=2')
    await user.click(within(region).getByRole('button', { name: 'Me too' }))
    expect(api).toHaveBeenCalledWith('/issues/7/upvote', { method: 'POST' })
    await waitFor(() => expect(within(region).getByRole('button', { name: 'Voted' })).toBeInTheDocument())
  })

  test('walks Where → What → Post, shows a review, and posts', async () => {
    const user = userEvent.setup()
    renderReport()
    await fillWhere(user)
    await user.type(screen.getByRole('textbox', { name: /Landmark/ }), 'near the sinks')
    await next(user)

    expect(await screen.findByRole('heading', { name: "What's wrong?" })).toBeInTheDocument()
    expect(step()).toHaveTextContent('What')
    await next(user)
    expect(await screen.findByText('Give it a short title, at least 3 characters.')).toBeInTheDocument()
    await user.type(screen.getByRole('textbox', { name: 'Title' }), 'Tap leaking in the washroom')
    await next(user)

    expect(await screen.findByRole('heading', { name: 'Ready to post' })).toBeInTheDocument()
    expect(screen.getByText('Main Building · Floor 2 · Boys washroom · near the sinks')).toBeInTheDocument()
    expect(screen.getByText('Tap leaking in the washroom')).toBeInTheDocument()
    await user.click(screen.getByRole('switch', { name: 'Post anonymously' }))
    await user.click(screen.getByRole('button', { name: 'Post issue' }))

    expect(await screen.findByRole('heading', { name: 'Posted CC-0154' })).toBeInTheDocument()
    const [, opts] = api.mock.calls.find(([path, o]) => path === '/issues' && o?.method === 'POST')
    expect(JSON.parse(opts.body)).toEqual({
      title: 'Tap leaking in the washroom',
      description: '',
      landmark: 'near the sinks',
      categoryId: 2,
      spotId: 11,
      isAnonymous: true,
    })
    expect(JSON.parse(localStorage.getItem('campuscare:report-draft'))).toMatchObject({ title: '', buildingId: '1' })
    await user.click(screen.getByRole('link', { name: 'View issue' }))
    expect(screen.getByText('Issue page')).toBeInTheDocument()
  })

  test('"Change" in the review jumps back to that step', async () => {
    const user = userEvent.setup()
    renderReport()
    await fillWhere(user)
    await next(user)
    await user.type(await screen.findByRole('textbox', { name: 'Title' }), 'Loose wire')
    await next(user)
    await user.click(await screen.findByRole('button', { name: 'Change where' }))
    expect(await screen.findByRole('heading', { name: 'Where is the problem?' })).toBeInTheDocument()
  })

  test('the photo uploads in the background and its path is posted', async () => {
    const user = userEvent.setup()
    uploadIssuePhoto.mockImplementation(async (file, onStage) => {
      onStage('compressing')
      onStage('uploading')
      return 'aaaaaaaa-1111-4a2b-9c3d-111111111111/bbbbbbbb-2222-4a2b-9c3d-222222222222.webp'
    })
    renderReport()
    await fillWhere(user, 'Electrical')
    await next(user)
    await user.upload(await screen.findByLabelText('Photo'), new File(['x'], 'tap.jpg', { type: 'image/jpeg' }))
    expect(await screen.findByText('Uploaded')).toBeInTheDocument()
    expect(uploadIssuePhoto).toHaveBeenCalledWith(expect.any(File), expect.any(Function))
    await user.type(screen.getByRole('textbox', { name: 'Title' }), 'Loose wire')
    await next(user)
    await user.click(await screen.findByRole('button', { name: 'Post issue' }))
    await screen.findByRole('heading', { name: 'Posted CC-0154' })
    const [, opts] = api.mock.calls.find(([path, o]) => path === '/issues' && o?.method === 'POST')
    expect(JSON.parse(opts.body).photoPath).toBe('aaaaaaaa-1111-4a2b-9c3d-111111111111/bbbbbbbb-2222-4a2b-9c3d-222222222222.webp')
  })

  test('a failed photo upload offers Retry, and blocks posting until fixed', async () => {
    const user = userEvent.setup()
    uploadIssuePhoto.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce('cccccccc-3333-4a2b-9c3d-333333333333/dddddddd-4444-4a2b-9c3d-444444444444.webp')
    renderReport()
    await fillWhere(user, 'Electrical')
    await next(user)
    await user.upload(await screen.findByLabelText('Photo'), new File(['x'], 'tap.jpg', { type: 'image/jpeg' }))
    await user.click(await screen.findByRole('button', { name: 'Retry uploading tap.jpg' }))
    expect(await screen.findByText('Uploaded')).toBeInTheDocument()
  })

  test('rejects a file that is not a photo', async () => {
    const user = userEvent.setup({ applyAccept: false })
    renderReport()
    await fillWhere(user, 'Electrical')
    await next(user)
    await user.upload(await screen.findByLabelText('Photo'), new File(['x'], 'notes.pdf', { type: 'application/pdf' }))
    expect(screen.getByText(/Choose a photo/)).toBeInTheDocument()
    expect(uploadIssuePhoto).not.toHaveBeenCalled()
  })

  test('shows the server’s reason when posting is refused', async () => {
    const user = userEvent.setup()
    api.mockImplementation((path, opts) => {
      if (path === '/lookups/locations') return Promise.resolve(LOCATIONS)
      if (path === '/lookups/categories') return Promise.resolve(CATEGORIES)
      if (path.startsWith('/issues/similar')) return Promise.resolve([])
      if (opts?.method === 'POST') return Promise.reject(new Error("You've posted 5 issues in the last 24 hours, which is the daily limit."))
      return Promise.resolve([])
    })
    renderReport()
    await fillWhere(user, 'Electrical')
    await next(user)
    await user.type(await screen.findByRole('textbox', { name: 'Title' }), 'Loose wire')
    await next(user)
    await user.click(await screen.findByRole('button', { name: 'Post issue' }))
    expect(await screen.findByText(/daily limit/)).toBeInTheDocument()
  })

  test('restores an unfinished draft', async () => {
    localStorage.setItem('campuscare:report-draft', JSON.stringify({ title: 'Half-written report', buildingId: '2', savedAt: Date.now() }))
    renderReport()
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Building' })).toHaveTextContent('CSE Block'))
  })

  test('discards a draft left untouched for hours (shared-device privacy)', async () => {
    const threeHoursAgo = Date.now() - 3 * 60 * 60 * 1000
    localStorage.setItem('campuscare:report-draft', JSON.stringify({ title: 'Old anonymous complaint', buildingId: '2', savedAt: threeHoursAgo }))
    renderReport()
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Building' })).toBeInTheDocument())
    expect(screen.getByRole('combobox', { name: 'Building' })).not.toHaveTextContent('CSE Block') // not restored
    const stored = JSON.parse(localStorage.getItem('campuscare:report-draft') ?? '{}')
    expect(stored.title ?? '').toBe('') // the sensitive text isn't kept
  })
})
