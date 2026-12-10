import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { toastManager } from '@/components/ui/toast'
import { useAuth } from '@/features/auth/AuthProvider'
import { api } from '@/lib/api'
import { uploadIssuePhoto } from './photo'
import { ReportPage } from './ReportPage'

vi.mock('@/lib/api', () => ({ api: vi.fn() }))
vi.mock('@/features/auth/AuthProvider', () => ({ useAuth: vi.fn() }))
vi.mock('./photo', () => ({ uploadIssuePhoto: vi.fn() }))
vi.mock('@/components/ui/toast', () => ({ toastManager: { add: vi.fn() } }))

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

let similar
function renderReport() {
  const router = createMemoryRouter(
    [{ path: '/report', element: <ReportPage /> }, { path: '/', element: <p>Feed page</p> }],
    { initialEntries: ['/report'] },
  )
  render(<RouterProvider router={router} />)
}

async function pickLocation(user) {
  await user.selectOptions(await screen.findByRole('combobox', { name: 'Building' }), 'Main Building')
  await user.selectOptions(screen.getByRole('combobox', { name: 'Floor' }), 'Floor 2')
  await user.selectOptions(screen.getByRole('combobox', { name: 'Spot' }), 'Boys washroom')
  await screen.findByRole('option', { name: 'Water & Plumbing' }) // categories loaded
}

describe('ReportPage', () => {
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

  test('floors and spots follow the chosen building', async () => {
    const user = userEvent.setup()
    renderReport()
    expect(screen.getByRole('combobox', { name: 'Floor' })).toBeDisabled()
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Building' }), 'Main Building')
    const floor = screen.getByRole('combobox', { name: 'Floor' })
    expect(within(floor).getAllByRole('option').map((o) => o.textContent)).toEqual(['Floor', 'Ground floor', 'Floor 2'])
    await user.selectOptions(floor, 'Floor 2')
    expect(within(screen.getByRole('combobox', { name: 'Spot' })).getAllByRole('option').map((o) => o.textContent)).toEqual([
      'Spot',
      'Boys washroom',
      'Lab',
    ])
  })

  test('posting an empty form shows what is missing and sends nothing', async () => {
    const user = userEvent.setup()
    renderReport()
    await user.click(screen.getByRole('button', { name: 'Post issue' }))
    expect(screen.getByText('Pick the building, floor and spot.')).toBeInTheDocument()
    expect(screen.getByText('Pick what kind of problem it is.')).toBeInTheDocument()
    expect(screen.getByText('Give it a short title, at least 3 characters.')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Building' })).toHaveFocus()
    expect(api).not.toHaveBeenCalledWith('/issues', expect.anything())
  })

  test('a title error appears on blur and clears while typing', async () => {
    const user = userEvent.setup()
    renderReport()
    const title = screen.getByRole('textbox', { name: 'Title' })
    await user.click(title)
    await user.tab()
    expect(screen.getByText('Give it a short title, at least 3 characters.')).toBeInTheDocument()
    await user.type(title, 'Ta')
    expect(screen.queryByText('Give it a short title, at least 3 characters.')).not.toBeInTheDocument()
  })

  test('posts the issue, confirms it, and opens the newest feed', async () => {
    const user = userEvent.setup()
    renderReport()
    await pickLocation(user)
    await user.selectOptions(screen.getByRole('combobox', { name: 'What kind of problem?' }), '2') // Water & Plumbing (matched by value: '&' is '&amp;' in HTML)
    await user.type(screen.getByRole('textbox', { name: 'Title' }), 'Tap leaking in the washroom')
    await user.type(screen.getByRole('textbox', { name: /Landmark/ }), 'near the sinks')
    await user.click(screen.getByRole('switch', { name: 'Post anonymously' }))
    await user.click(screen.getByRole('button', { name: 'Post issue' }))

    expect(await screen.findByText('Feed page')).toBeInTheDocument()
    const [, opts] = api.mock.calls.find(([path, o]) => path === '/issues' && o?.method === 'POST')
    expect(JSON.parse(opts.body)).toEqual({
      title: 'Tap leaking in the washroom',
      description: '',
      landmark: 'near the sinks',
      categoryId: 2,
      spotId: 11,
      isAnonymous: true,
    })
    expect(toastManager.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Posted CC-0154' }))
    expect(JSON.parse(localStorage.getItem('campuscare:report-draft'))).toMatchObject({ title: '', buildingId: '1' })
  })

  test('uploads the photo first and sends its storage path', async () => {
    const user = userEvent.setup()
    uploadIssuePhoto.mockResolvedValue('user-1/abc.webp')
    renderReport()
    await user.upload(screen.getByLabelText(/Photo/), new File(['x'], 'tap.jpg', { type: 'image/jpeg' }))
    expect(screen.getByRole('img', { name: 'Selected photo of the issue' })).toBeInTheDocument()
    await pickLocation(user)
    await user.selectOptions(screen.getByRole('combobox', { name: 'What kind of problem?' }), 'Electrical')
    await user.type(screen.getByRole('textbox', { name: 'Title' }), 'Loose wire')
    await user.click(screen.getByRole('button', { name: 'Post issue' }))
    await screen.findByText('Feed page')
    expect(uploadIssuePhoto).toHaveBeenCalledWith(expect.any(File), 'user-1')
    const [, opts] = api.mock.calls.find(([path, o]) => path === '/issues' && o?.method === 'POST')
    expect(JSON.parse(opts.body).photoPath).toBe('user-1/abc.webp')
  })

  test('rejects a file that is not a photo', async () => {
    const user = userEvent.setup({ applyAccept: false })
    renderReport()
    await user.upload(screen.getByLabelText(/Photo/), new File(['x'], 'notes.pdf', { type: 'application/pdf' }))
    expect(screen.getByText(/Choose a photo/)).toBeInTheDocument()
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
    await pickLocation(user)
    await user.selectOptions(screen.getByRole('combobox', { name: 'What kind of problem?' }), 'Electrical')
    await user.type(screen.getByRole('textbox', { name: 'Title' }), 'Loose wire')
    await user.click(screen.getByRole('button', { name: 'Post issue' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('daily limit')
  })

  test('suggests issues already reported at that spot; "Me too" votes for one', async () => {
    const user = userEvent.setup()
    similar = [{ id: 7, code: 'CC-0007', title: 'Tap leak near sinks', created_at: new Date().toISOString(), upvotes: 5, voted: false, mine: false }]
    renderReport()
    await pickLocation(user)
    await user.selectOptions(screen.getByRole('combobox', { name: 'What kind of problem?' }), '2') // Water & Plumbing (matched by value: '&' is '&amp;' in HTML)
    const region = await screen.findByRole('region', { name: 'Already reported here' })
    expect(api).toHaveBeenCalledWith('/issues/similar?spot=11&category=2')
    await user.click(within(region).getByRole('button', { name: 'Me too' }))
    expect(api).toHaveBeenCalledWith('/issues/7/upvote', { method: 'POST' })
    await waitFor(() => expect(within(region).getByRole('button', { name: 'Voted' })).toBeInTheDocument())
  })

  test('restores an unfinished draft', async () => {
    localStorage.setItem('campuscare:report-draft', JSON.stringify({ title: 'Half-written report', buildingId: '2' }))
    renderReport()
    expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue('Half-written report')
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Building' })).toHaveValue('2'))
  })
})
