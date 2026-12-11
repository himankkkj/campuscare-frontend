import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { useAuth } from '@/features/auth/AuthProvider'
import { api } from '@/lib/api'
import { PeoplePage } from './PeoplePage'

vi.mock('@/lib/api', () => ({ api: vi.fn() }))
vi.mock('@/features/auth/AuthProvider', () => ({ useAuth: vi.fn() }))
vi.mock('@/components/ui/toast', () => ({ toastManager: { add: vi.fn() } }))

const ME = { id: 'a1', email: 'admin@gmail.com', name: 'Admin', role: 'admin', banned: false, strikes: 0, posts: 0, last_post_at: null }
const PEOPLE = {
  people: [
    ME,
    { id: 's1', email: '01fe25bcs001@kletech.ac.in', name: 'Asha', role: 'student', banned: false, strikes: 0, posts: 4, last_post_at: new Date().toISOString() },
    { id: 's2', email: '01fe25bcs002@kletech.ac.in', name: 'Rahul', role: 'student', banned: true, strikes: 3, posts: 3, last_post_at: null },
  ],
  invites: [{ email: 'warden@gmail.com', invited_at: new Date().toISOString(), invited_by: 'Admin' }],
}

const table = () => screen.getByRole('table', { name: 'People' })
const row = (name) => within(table()).getAllByText(name)[0].closest('tr')

function renderPeople(path = '/admin/people') {
  const router = createMemoryRouter([{ path: '/admin/people', element: <PeoplePage /> }], { initialEntries: [path] })
  render(<RouterProvider router={router} />)
}

describe('PeoplePage', () => {
  beforeEach(() => {
    useAuth.mockReturnValue({ profile: ME })
    api.mockImplementation((path) => Promise.resolve(path === '/admin/people' ? PEOPLE : { promoted: [], invited: ['new@gmail.com'], already: [] }))
  })
  afterEach(() => vi.clearAllMocks())

  test('lists accounts and pending invites, with counts per tab', async () => {
    renderPeople()
    await screen.findByRole('table', { name: 'People' })
    expect(within(table()).getAllByRole('row')).toHaveLength(5) // header + 3 people + 1 invite
    expect(screen.getByRole('radio', { name: /Students\s*2/ })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Banned\s*1/ })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Invited\s*1/ })).toBeInTheDocument()
    expect(row('Rahul')).toHaveTextContent('Banned')
    expect(row('Rahul')).toHaveTextContent('3 of 3')
    expect(row('warden@gmail.com')).toHaveTextContent("Invited by Admin · hasn't signed in yet")
  })

  test('you get no actions menu for yourself', async () => {
    renderPeople()
    await screen.findByRole('table', { name: 'People' })
    expect(within(row('Admin')).queryByRole('button', { name: /Actions/ })).not.toBeInTheDocument()
    expect(within(row('Asha')).getByRole('button', { name: 'Actions for Asha' })).toBeInTheDocument()
  })

  test('a tab filters the table; search narrows it further', async () => {
    const user = userEvent.setup()
    renderPeople()
    await screen.findByRole('table', { name: 'People' })
    await user.click(screen.getByRole('radio', { name: /Banned/ }))
    expect(within(table()).getAllByRole('row')).toHaveLength(2)
    await user.click(screen.getByRole('radio', { name: /All/ }))
    await user.type(screen.getByRole('searchbox', { name: 'Search people' }), 'asha')
    expect(within(table()).getAllByRole('row')).toHaveLength(2)
  })

  test('banning asks first, naming the student, then calls the API', async () => {
    const user = userEvent.setup()
    renderPeople()
    await screen.findByRole('table', { name: 'People' })
    await user.click(within(row('Asha')).getByRole('button', { name: 'Actions for Asha' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Ban student' }))
    const confirm = await screen.findByRole('alertdialog')
    expect(confirm).toHaveTextContent('Ban Asha?')
    await user.click(within(confirm).getByRole('button', { name: 'Ban student' }))
    expect(api).toHaveBeenCalledWith('/admin/users/s1/ban', { method: 'POST', body: JSON.stringify({ banned: true }) })
  })

  test('clicking a person opens their details with their posts; acting from there asks first', async () => {
    const user = userEvent.setup()
    api.mockImplementation((path) =>
      Promise.resolve(
        path === '/admin/people'
          ? PEOPLE
          : path === '/admin/users/s1'
            ? { ...PEOPLE.people[1], banned_at: null, recent: [{ id: 9, code: 'CC-0009', title: 'Tap leaking', status: 'open', created_at: new Date().toISOString() }] }
            : {},
      ),
    )
    renderPeople()
    await screen.findByRole('table', { name: 'People' })
    await user.click(within(row('Asha')).getByRole('button', { name: /^Asha/ }))
    const drawer = await screen.findByRole('dialog', { name: 'Asha details' })
    expect(await within(drawer).findByRole('link', { name: 'Tap leaking' })).toHaveAttribute('href', '/issues/9')
    await user.click(within(drawer).getByRole('button', { name: 'Make admin' }))
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Make Asha an admin?')
  })

  test('the role pill is a menu; picking Admin asks to confirm', async () => {
    const user = userEvent.setup()
    renderPeople()
    await screen.findByRole('table', { name: 'People' })
    expect(within(row('Admin')).queryByRole('button', { name: /Role for/ })).not.toBeInTheDocument() // not for yourself
    await user.click(within(row('Asha')).getByRole('button', { name: 'Role for Asha: Student' }))
    await user.click(await screen.findByRole('menuitemradio', { name: /Admin/ }))
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Make Asha an admin?')
    expect(api).not.toHaveBeenCalledWith('/admin/users/s1/role', expect.anything())
  })

  test('a pending invite can be revoked', async () => {
    const user = userEvent.setup()
    renderPeople()
    await screen.findByRole('table', { name: 'People' })
    await user.click(within(row('warden@gmail.com')).getByRole('button', { name: /Actions/ }))
    await user.click(await screen.findByRole('menuitem', { name: 'Revoke invite' }))
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Revoke invite' }))
    expect(api).toHaveBeenCalledWith('/admin/invites/warden%40gmail.com', { method: 'DELETE' })
  })

  test('one address typed (or autofilled) without a comma is enough to invite; a half-typed one waits quietly', async () => {
    const user = userEvent.setup()
    renderPeople()
    await screen.findByRole('table', { name: 'People' })
    await user.click(screen.getByRole('button', { name: 'Invite admins' }))
    const dialog = await screen.findByRole('dialog')
    const input = within(dialog).getByLabelText('Email addresses')
    await user.type(input, 'new@gm')
    expect(within(dialog).getByRole('button', { name: 'Invite admin' })).toBeDisabled()
    expect(within(dialog).queryByText(/doesn't look like an email/)).not.toBeInTheDocument() // not judged mid-typing
    await user.type(input, 'ail.com')
    await user.click(within(dialog).getByRole('button', { name: 'Invite admin' }))
    expect(api).toHaveBeenCalledWith('/admin/invites', { method: 'POST', body: JSON.stringify({ emails: ['new@gmail.com'] }) })
  })

  test('the invite dialog turns emails into chips, flags bad ones, and sends the good ones', async () => {
    const user = userEvent.setup()
    renderPeople()
    await screen.findByRole('table', { name: 'People' })
    await user.click(screen.getByRole('button', { name: 'Invite admins' }))
    const dialog = await screen.findByRole('dialog')
    const input = within(dialog).getByLabelText('Email addresses')
    await user.type(input, 'not-an-email, ')
    expect(within(dialog).getByText(/doesn't look like an email/)).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Invite admin' })).toBeDisabled()
    await user.click(within(dialog).getByRole('button', { name: 'Remove not-an-email' }))
    await user.type(input, 'admin@gmail.com ')
    expect(within(dialog).getByText(/already an admin or invited/)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Remove admin@gmail.com' }))
    await user.type(input, '01FE25BCS001@kletech.ac.in, new@gmail.com ')
    expect(within(dialog).getByText(/already has an account and becomes admin/)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Invite 2 admins' }))
    expect(api).toHaveBeenCalledWith('/admin/invites', { method: 'POST', body: JSON.stringify({ emails: ['01fe25bcs001@kletech.ac.in', 'new@gmail.com'] }) })
    // The bird takes it from here; the dialog says what the server did.
    expect(await within(dialog).findByRole('status')).toHaveTextContent("Invites sent1 invited. CampusCare doesn't email them: send them this link, and they sign in with the address you invited.")
    await user.click(within(dialog).getByRole('button', { name: 'Copy invite link' }))
    expect(await navigator.clipboard.readText()).toBe(`${window.location.origin}/login?invite`)
    expect(within(dialog).getByRole('button', { name: 'Copied' })).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Done' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })
})
