// White-box tests for UI pieces: sidebar sections folding, the header count without overdue
// issues, the photo tray's drag-leave and MB sizes, a campus board character with no flap, and
// Liquid Segments' keyboard and controlled value.
import { act, createEvent, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { CampusBoard } from '@/components/campus-board'
import { useAuth } from '@/features/auth/AuthProvider'
import { PhotoTray } from '@/features/report/PhotoTray'
import { Sidebar } from '@/features/shell/Sidebar'
import { api } from '@/lib/api'

vi.mock('@/lib/api', () => ({ api: vi.fn() }))
vi.mock('@/features/auth/AuthProvider', () => ({ useAuth: vi.fn() }))

describe('Sidebar: white-box', () => {
  beforeEach(() => {
    useAuth.mockReturnValue({ profile: { name: 'Asha', email: 'a@kletech.ac.in', role: 'student', student: null }, signOut: vi.fn() })
    api.mockImplementation((path) =>
      Promise.resolve(
        path === '/lookups/locations'
          ? [{ id: 2, name: 'CSE Block', spots: [] }]
          : path === '/lookups/categories'
            ? [{ id: 1, name: 'Electrical' }]
            : { open: 4, overdue: 0, buildings: {}, categories: {} },
      ),
    )
  })
  afterEach(() => vi.clearAllMocks())

  // Section toggle (open -> closed -> open), and the header count when nothing is overdue
  test('a section folds and unfolds; with nothing overdue the count says only "open"', async () => {
    const user = userEvent.setup()
    render(<RouterProvider router={createMemoryRouter([{ path: '/', element: <Sidebar /> }])} />)
    expect(await screen.findByText('4 open')).toBeInTheDocument()
    const nav = screen.getByRole('navigation', { name: 'Campus' })
    await within(nav).findByRole('link', { name: /CSE Block/ })
    await user.click(screen.getByRole('button', { name: 'Buildings' }))
    expect(screen.getByRole('button', { name: 'Buildings' })).toHaveAttribute('aria-expanded', 'false')
    await vi.waitFor(() => expect(within(nav).queryByRole('link', { name: /CSE Block/ })).not.toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: 'Buildings' }))
    expect(await within(nav).findByRole('link', { name: /CSE Block/ })).toBeInTheDocument()
  })
})

describe('PhotoTray: white-box', () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:preview')
    URL.revokeObjectURL = vi.fn()
  })

  // onDrag 'over' keeps the highlight; 'leave' back to depth 0 clears it; nested enters count
  test('dragging out of the zone clears "Let go", even after entering a child element', () => {
    render(<PhotoTray photo={null} onPick={vi.fn()} onRetry={vi.fn()} onRemove={vi.fn()} />)
    const zone = screen.getByText(/Drop a photo here/).closest('label')
    fireEvent.dragEnter(zone)
    fireEvent.dragEnter(zone) // a child element
    fireEvent.dragOver(zone)
    expect(screen.getByText('Let go to add it')).toBeInTheDocument()
    fireEvent.dragLeave(zone)
    expect(screen.getByText('Let go to add it')).toBeInTheDocument() // still inside the zone
    fireEvent.dragLeave(zone)
    expect(screen.queryByText('Let go to add it')).not.toBeInTheDocument()
  })

  // drop with no file does nothing; sizes of a megabyte or more show in MB
  test('an empty drop is ignored, and big files show their size in MB', () => {
    const onPick = vi.fn()
    const { rerender } = render(<PhotoTray photo={null} onPick={onPick} onRetry={vi.fn()} onRemove={vi.fn()} />)
    const zone = screen.getByText(/Drop a photo here/).closest('label')
    const drop = createEvent.drop(zone)
    Object.defineProperty(drop, 'dataTransfer', { value: { files: [] } })
    fireEvent(zone, drop)
    expect(onPick).not.toHaveBeenCalled()

    const big = new File(['x'], 'big.jpg', { type: 'image/jpeg' })
    Object.defineProperty(big, 'size', { value: 3.5 * 1024 ** 2 })
    rerender(<PhotoTray photo={{ file: big, status: 'done' }} onPick={onPick} onRetry={vi.fn()} onRemove={vi.fn()} />)
    expect(screen.getByText(/3\.5 MB/)).toBeInTheDocument()
  })
})

describe('CampusBoard: white-box', () => {
  afterEach(() => vi.useRealTimers())

  // route(): a character that is not on the flap drum (e.g. "!") is shown at once, no flipping
  test('a character the flaps do not have appears straight away', () => {
    vi.useFakeTimers()
    const row = { id: 'tap', age: '00D', code: '0153', issue: 'Tap leak', spot: 'MAIN', status: 'open' }
    const { rerender } = render(<CampusBoard rows={[row]} />)
    rerender(<CampusBoard rows={[{ ...row, issue: 'Tap leak!' }]} />)
    act(() => vi.advanceTimersByTime(5000))
    expect(screen.getByRole('region', { name: 'Campus board' })).toHaveTextContent('!')
  })
})

describe('LiquidSegments', async () => {
  const { LiquidSegments } = await import('@/components/ui/liquid-segments')
  const opts = [{ value: 'a', label: 'Alpha', count: 3 }, { value: 'b', label: 'Beta', disabled: true }, { value: 'c', label: 'Gamma' }]

  test('a radiogroup: click selects, arrows skip disabled options and wrap, Home and End jump', async () => {
    const user = userEvent.setup()
    const seen = []
    render(<LiquidSegments aria-label="Pick" options={opts} onValueChange={(v) => seen.push(v)} />)
    const [alpha, beta, gamma] = screen.getAllByRole('radio')
    expect(screen.getByRole('radiogroup', { name: 'Pick' })).toBeInTheDocument()
    expect(alpha).toHaveAttribute('aria-checked', 'true')
    expect(alpha).toHaveAttribute('tabindex', '0')
    expect(beta).toBeDisabled()
    await user.click(gamma)
    expect(gamma).toHaveAttribute('aria-checked', 'true')
    await user.keyboard('{ArrowRight}') // wraps to Alpha
    expect(alpha).toHaveAttribute('aria-checked', 'true')
    expect(alpha).toHaveFocus()
    await user.keyboard('{ArrowRight}') // skips disabled Beta
    expect(gamma).toHaveAttribute('aria-checked', 'true')
    await user.keyboard('{Home}{End}{ArrowLeft}{Enter}')
    expect(seen).toEqual(['c', 'a', 'c', 'a', 'c', 'a', 'a']) // Enter clicks the focused one
  })

  test('controlled: follows the value prop', () => {
    const { rerender } = render(<LiquidSegments options={opts} value="c" />)
    expect(screen.getByRole('radio', { name: 'Gamma' })).toHaveAttribute('aria-checked', 'true')
    rerender(<LiquidSegments options={opts} value="a" />)
    expect(screen.getByRole('radio', { name: /Alpha/ })).toHaveAttribute('aria-checked', 'true')
  })
})
