// White-box tests for the report form: a corrupt draft, "your report" in suggestions, voting on
// a suggestion, a photo over 15 MB, posting while the photo is still uploading or after it
// failed, removing it, going Back, and "Report another".
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { useAuth } from '@/features/auth/AuthProvider'
import { api } from '@/lib/api'
import { uploadIssuePhoto } from './photo'
import { ReportPage } from './ReportPage'

vi.mock('@/lib/api', () => ({ api: vi.fn() }))
vi.mock('@/features/auth/AuthProvider', () => ({ useAuth: vi.fn() }))
vi.mock('./photo', () => ({ uploadIssuePhoto: vi.fn() }))

const LOCATIONS = [{ id: 1, name: 'Main Building', spots: [{ id: 11, floor: 2, name: 'Boys washroom' }] }]
const CATEGORIES = [{ id: 2, name: 'Water & Plumbing' }]
let similar

function renderReport() {
  render(
    <RouterProvider
      router={createMemoryRouter([{ path: '/report', element: <ReportPage /> }, { path: '/issues/:id', element: <p>Issue page</p> }], {
        initialEntries: ['/report'],
      })}
    />,
  )
}
const next = (user) => user.click(screen.getByRole('button', { name: 'Next' }))
async function fillWhere(user) {
  await user.selectOptions(await screen.findByRole('combobox', { name: 'Building' }), 'Main Building')
  await user.selectOptions(screen.getByRole('combobox', { name: 'Floor' }), 'Floor 2')
  await user.selectOptions(screen.getByRole('combobox', { name: 'Spot' }), 'Boys washroom')
  await screen.findByRole('option', { name: 'Water & Plumbing' })
  await user.selectOptions(screen.getByRole('combobox', { name: 'What kind of problem?' }), '2')
}
async function toWhat(user, title = 'Tap leaking') {
  await fillWhere(user)
  await next(user)
  await user.type(await screen.findByRole('textbox', { name: 'Title' }), title)
}
const photo = ({ name = 'tap.jpg', ...over } = {}) => Object.assign(new File(['x'], name, { type: 'image/jpeg' }), over)

describe('ReportPage: white-box', () => {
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

  // loadDraft catch: a corrupt draft starts a clean form instead of crashing
  test('a corrupt saved draft is ignored', async () => {
    localStorage.setItem('campuscare:report-draft', '{not json')
    renderReport()
    expect(await screen.findByRole('combobox', { name: 'Building' })).toHaveValue('')
  })

  // SimilarIssues: your own report says so; voting on another updates it in place
  test('suggestions mark your own report and let you vote on others', async () => {
    const user = userEvent.setup()
    similar = [
      { id: 5, code: 'CC-0005', title: 'Tap dripping', created_at: new Date().toISOString(), upvotes: 5, voted: false, mine: false },
      { id: 6, code: 'CC-0006', title: 'Tap loose', created_at: new Date().toISOString(), upvotes: 1, voted: false, mine: true },
    ]
    renderReport()
    await fillWhere(user)
    const region = await screen.findByRole('region', { name: 'Already reported here' })
    expect(within(region).getByText('Tap loose').closest('li')).toHaveTextContent('Your report')
    await user.click(within(region).getByRole('button', { name: 'Me too' }))
    expect(await within(region).findByRole('button', { name: 'Voted' })).toHaveAttribute('aria-pressed', 'true')
    expect(region).toHaveTextContent('▲ 6')
  })

  // pickPhoto: over 15 MB is refused before any upload starts
  test('a photo over 15 MB is refused with a clear reason', async () => {
    const user = userEvent.setup()
    renderReport()
    await toWhat(user)
    const big = photo()
    Object.defineProperty(big, 'size', { value: 16 * 1024 ** 2 })
    await user.upload(screen.getByLabelText('Photo'), big)
    expect(await screen.findByText('That photo is over 15 MB. Choose a smaller one.')).toBeInTheDocument()
    expect(uploadIssuePhoto).not.toHaveBeenCalled()
  })

  // post(): `photo.path ?? await upload.current.promise` - posting while the upload is still running waits for it
  test('posting while the photo is still uploading waits for it, then posts its path', async () => {
    const user = userEvent.setup()
    let finish
    uploadIssuePhoto.mockReturnValue(new Promise((resolve) => (finish = resolve)))
    renderReport()
    await toWhat(user)
    await user.upload(screen.getByLabelText('Photo'), photo())
    await next(user)
    await user.click(await screen.findByRole('button', { name: 'Post issue' }))
    expect(api).not.toHaveBeenCalledWith('/issues', expect.anything()) // still waiting for the photo
    finish('user-1/tap.webp')
    await waitFor(() => expect(api).toHaveBeenCalledWith('/issues', expect.objectContaining({ method: 'POST' })))
    const body = JSON.parse(api.mock.calls.find(([p]) => p === '/issues')[1].body)
    expect(body.photoPath).toBe('user-1/tap.webp')
  })

  // post(): a failed upload stops posting with a way out; removing the photo lets you post without it
  test('a failed photo stops posting with a way out; removing it lets you post', async () => {
    const user = userEvent.setup()
    uploadIssuePhoto.mockRejectedValue(new Error('offline'))
    renderReport()
    await toWhat(user)
    await user.upload(screen.getByLabelText('Photo'), photo())
    await screen.findByText('Upload failed. Check your connection.')
    await next(user)
    expect(await screen.findByText('Upload failed')).toBeInTheDocument() // in the review
    await user.click(screen.getByRole('button', { name: 'Post issue' }))
    expect(await screen.findByText(/The photo did not upload\. Retry it in step 2, or remove it/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Back' }))
    await user.click(await screen.findByRole('button', { name: 'Remove tap.jpg' }))
    await next(user)
    await user.click(await screen.findByRole('button', { name: 'Post issue' }))
    await waitFor(() => expect(api).toHaveBeenCalledWith('/issues', expect.objectContaining({ method: 'POST' })))
    expect(JSON.parse(api.mock.calls.find(([p]) => p === '/issues')[1].body).photoPath).toBeUndefined()
  })

  // startUpload guards `p?.file === file`: if you replace the photo while the first one is still
  // uploading, the first upload's late result is ignored and the new photo is the one posted
  test('replacing a photo mid-upload posts the new photo, never the old one', async () => {
    const user = userEvent.setup()
    const pending = {}
    uploadIssuePhoto.mockImplementation(
      (file, userId, onStage) =>
        new Promise((resolve) => {
          pending[file.name] = { resolve, onStage }
        }),
    )
    renderReport()
    await toWhat(user)
    await user.upload(screen.getByLabelText('Photo'), photo({ name: 'old.jpg' }))
    await user.click(await screen.findByRole('button', { name: 'Remove old.jpg' }))
    const second = new File(['y'], 'new.jpg', { type: 'image/jpeg' })
    await user.upload(screen.getByLabelText('Photo'), second)
    await act(async () => {
      pending['old.jpg'].onStage('uploading') // late stage update from the old upload: ignored
      pending['old.jpg'].resolve('user-1/old.webp') // late result: ignored
    })
    expect(screen.queryByText('old.jpg')).not.toBeInTheDocument()
    await act(async () => pending['new.jpg'].resolve('user-1/new.webp'))
    expect(await screen.findByText('Uploaded')).toBeInTheDocument()
    await next(user)
    await user.click(await screen.findByRole('button', { name: 'Post issue' }))
    await waitFor(() => expect(api).toHaveBeenCalledWith('/issues', expect.objectContaining({ method: 'POST' })))
    expect(JSON.parse(api.mock.calls.find(([p]) => p === '/issues')[1].body).photoPath).toBe('user-1/new.webp')
  })

  // Details textarea, Back, and "Report another" (keeps the building, clears the rest)
  test('details show in the review; Back goes back; Report another starts over in the same building', async () => {
    const user = userEvent.setup()
    renderReport()
    await toWhat(user)
    await user.type(screen.getByRole('textbox', { name: /Details/ }), 'Since Monday')
    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(await screen.findByRole('heading', { name: 'Where is the problem?' })).toBeInTheDocument()
    await next(user)
    await next(user)
    expect(await screen.findByText('Since Monday')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Post issue' }))
    await user.click(await screen.findByRole('button', { name: 'Report another' }))
    expect(await screen.findByRole('heading', { name: 'Where is the problem?' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Building' })).toHaveValue('1')
    expect(screen.getByRole('combobox', { name: 'Spot' })).toHaveValue('')
  })
})
