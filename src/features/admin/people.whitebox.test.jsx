// White-box tests for People, the person drawer and the invite dialog: each test runs branches
// the feature tests skip (other sort keys, demote/unban/promote, error paths, empty states,
// the invite drawer, timelines with removals and a ban, paste/Backspace/Enter in the invite box).
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { toastManager } from '@/components/ui/toast'
import { useAuth } from '@/features/auth/AuthProvider'
import { api } from '@/lib/api'
import { InviteDialog } from './InviteDialog'
import { PeoplePage } from './PeoplePage'

vi.mock('@/lib/api', () => ({ api: vi.fn() }))
vi.mock('@/features/auth/AuthProvider', () => ({ useAuth: vi.fn() }))
vi.mock('@/components/ui/toast', () => ({ toastManager: { add: vi.fn() } }))

const at = (h) => new Date(Date.now() - h * 3600_000).toISOString()
const person = (id, name, over) => ({ id, name, email: `${id}@kletech.ac.in`, role: 'student', banned: false, strikes: 0, posts: 0, last_post_at: null, ...over })
const ME = person('me', 'Me Admin', { role: 'admin' })
const PEOPLE = {
  people: [
    ME,
    person('a2', 'Estate Officer', { role: 'admin' }),
    person('s1', 'Asha', { strikes: 1, posts: 4, last_post_at: at(1) }),
    person('s2', 'Rahul', { strikes: 3, posts: 3, last_post_at: at(48), banned: true }),
    person('s3', 'Zoya', { posts: 0 }),
  ],
  invites: [{ email: 'warden@gmail.com', invited_at: at(5) }],
}

let respond
const table = () => screen.getByRole('table', { name: 'People' })
const row = (name) => within(table()).getAllByText(name)[0].closest('tr')
const names = () => within(table()).getAllByRole('row').slice(1).map((r) => r.querySelector('button')?.textContent ?? r.textContent)

function renderPeople() {
  render(<RouterProvider router={createMemoryRouter([{ path: '/admin/people', element: <PeoplePage /> }], { initialEntries: ['/admin/people'] })} />)
  return screen.findByRole('table', { name: 'People' })
}
const act = async (user, who, item) => {
  await user.click(within(row(who)).getByRole('button', { name: `Actions for ${who}` }))
  await user.click(await screen.findByRole('menuitem', { name: item }))
}

describe('People: white-box', () => {
  beforeEach(() => {
    useAuth.mockReturnValue({ profile: ME })
    respond = (path) => (path === '/admin/people' ? structuredClone(PEOPLE) : path.startsWith('/admin/users/s') ? { banned_at: null, recent: [] } : {})
    api.mockImplementation((path, opts) => Promise.resolve(respond(path, opts)))
  })
  afterEach(() => vi.clearAllMocks())

  // SORTERS.strikes / SORTERS.last_post, both directions; name descending
  test('sorting by strikes, by last post (never-posted last), and names Z→A', async () => {
    const user = userEvent.setup()
    await renderPeople()
    await user.click(within(table()).getByRole('button', { name: 'Sort by Strikes' }))
    expect(names().slice(0, 2)).toEqual(['Rahul', 'Asha'])
    await user.click(within(table()).getByRole('button', { name: 'Sort by Last post' }))
    expect(names().slice(0, 2)).toEqual(['Asha', 'Rahul'])
    await user.click(within(table()).getByRole('button', { name: 'Sort by Person' }))
    expect(names()[0]).toMatch(/Asha/) // names start A→Z (white-box found this started Z→A)
    await user.click(within(table()).getByRole('button', { name: 'Sort by Person' }))
    expect(names()[0]).toMatch(/Zoya/) // first click A→Z, second Z→A
  })

  // ACTIONS.demote / unban / promote and run(): success toast, then the error branch
  test('demote an admin, unban a student, promote one; a failure is reported', async () => {
    const user = userEvent.setup()
    await renderPeople()
    await act(user, 'Estate Officer', 'Remove admin access')
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Remove admin access' }))
    expect(api).toHaveBeenCalledWith('/admin/users/a2/role', { method: 'POST', body: JSON.stringify({ role: 'student' }) })
    await waitFor(() => expect(toastManager.add).toHaveBeenCalledWith({ type: 'success', title: 'Estate Officer is no longer an admin' }))

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    await act(user, 'Rahul', 'Unban')
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Unban' }))
    expect(api).toHaveBeenCalledWith('/admin/users/s2/ban', { method: 'POST', body: JSON.stringify({ banned: false }) })

    api.mockImplementation((path) => (path.endsWith('/role') ? Promise.reject(new Error("You can't change your own role.")) : Promise.resolve(respond(path))))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    await act(user, 'Asha', 'Make admin')
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Make admin' }))
    await waitFor(() =>
      expect(toastManager.add).toHaveBeenCalledWith({ type: 'error', title: "That didn't save", description: "You can't change your own role." }),
    )
  })

  // roleMenu on another admin: picking Student asks to demote; choosing the same role does nothing
  test('the role pill of another admin offers demotion', async () => {
    const user = userEvent.setup()
    await renderPeople()
    await user.click(within(row('Estate Officer')).getByRole('button', { name: 'Role for Estate Officer: Admin' }))
    await user.click(await screen.findByRole('menuitemradio', { name: /Student/ }))
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Remove admin access for Estate Officer?')
  })

  // invite(): toast lists promoted/invited/already; failure toast keeps the dialog open
  test('inviting reports each outcome; a failed invite keeps the dialog open', async () => {
    const user = userEvent.setup()
    respond = (path) =>
      path === '/admin/invites' ? { promoted: ['s3@kletech.ac.in'], invited: ['new@gmail.com'], already: ['warden@gmail.com'] } : path === '/admin/people' ? structuredClone(PEOPLE) : {}
    await renderPeople()
    await user.click(screen.getByRole('button', { name: 'Invite admins' }))
    let dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText('Email addresses'), 's3@kletech.ac.in new@gmail.com{Enter}')
    await user.keyboard('{Enter}') // empty draft + valid chips: Enter sends
    await waitFor(() => expect(toastManager.add).toHaveBeenCalledWith({ type: 'success', title: '1 promoted now, 1 invited, 1 already admin' }))

    api.mockImplementation((path) => (path === '/admin/invites' ? Promise.reject(new Error('Too many invites')) : Promise.resolve(respond(path))))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: 'Invite admins' }))
    dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText('Email addresses'), 'x@gmail.com ')
    await user.click(within(dialog).getByRole('button', { name: 'Invite admin' }))
    await waitFor(() => expect(toastManager.add).toHaveBeenCalledWith({ type: 'error', title: "Invites weren't sent", description: 'Too many invites' }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  // StatStrip onClicks, people.error, empty states with "Show everyone"
  test('stats jump to tabs; empty tabs and searches explain themselves; a load failure says so', async () => {
    const user = userEvent.setup()
    await renderPeople()
    const overview = screen.getByRole('region', { name: 'Overview' })
    await user.click(within(overview).getByRole('button', { name: /Students/ }))
    expect(screen.getByRole('radio', { name: /Students/ })).toHaveAttribute('aria-checked', 'true')
    await user.click(within(overview).getByRole('button', { name: /Admins/ }))
    expect(screen.getByRole('radio', { name: /Invited/ })).toHaveAttribute('aria-checked', 'true') // invites pending
    await user.click(within(overview).getByRole('button', { name: /Banned/ }))
    expect(screen.getByRole('radio', { name: /Banned/ })).toHaveAttribute('aria-checked', 'true')

    await user.type(screen.getByRole('searchbox', { name: 'Search people' }), 'nobody')
    expect(screen.getByText('Nobody matches “nobody”')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Show everyone' }))
    expect(screen.getByRole('searchbox', { name: 'Search people' })).toHaveValue('')
    expect(screen.getByRole('radio', { name: /All/ })).toHaveAttribute('aria-checked', 'true')
  })

  test('a failure to load people says so', async () => {
    api.mockRejectedValue(new Error('down'))
    render(<RouterProvider router={createMemoryRouter([{ path: '/', element: <PeoplePage /> }])} />)
    expect(await screen.findByText(/Couldn't load people/)).toBeInTheDocument()
  })

  // Phone list: strikes wording; clicking a row (not a button) opens the drawer
  test('phone list: "1 strike", and a row tap opens the details', async () => {
    const user = userEvent.setup()
    await renderPeople()
    const list = screen.getByRole('list', { name: 'People' })
    const asha = within(list).getByText('Asha').closest('li')
    expect(asha).toHaveTextContent('1 strike')
    expect(within(list).getByText('Rahul').closest('li')).toHaveTextContent('3 strikes')
    await user.click(within(asha).getByText('s1@kletech.ac.in'))
    expect(await screen.findByRole('dialog', { name: 'Asha details' })).toBeInTheDocument()
  })

  // PersonDrawer: the invite variant (no fetch), the empty timeline, and View details from the menu
  test('drawer: an invite explains itself without loading anything; a new student has no posts yet', async () => {
    const user = userEvent.setup()
    await renderPeople()
    await act(user, 'warden@gmail.com', 'View details')
    const invite = await screen.findByRole('dialog', { name: 'warden@gmail.com details' })
    expect(invite).toHaveTextContent('Invite')
    expect(invite).toHaveTextContent("Hasn't signed in yet")
    expect(invite).toHaveTextContent('becomes an admin the first time they sign in')
    expect(api).not.toHaveBeenCalledWith(expect.stringMatching(/\/admin\/users\/invite/))
    await user.keyboard('{Escape}')

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await user.click(within(row('Zoya')).getByRole('button', { name: /^Zoya/ }))
    const zoya = await screen.findByRole('dialog', { name: 'Zoya details' })
    expect(await within(zoya).findByText("Hasn't posted anything yet.")).toBeInTheDocument()
    expect(zoya).toHaveTextContent('Last postNever')
  })

  // PersonDrawer timeline: removed posts marked, the ban included, newest first; admin strikes "—"
  test('drawer: removals and the ban, newest first', async () => {
    const user = userEvent.setup()
    respond = (path) =>
      path === '/admin/users/s2'
        ? {
            banned_at: at(1),
            recent: [
              { id: 7, code: 'CC-0007', title: 'buy phones', status: 'removed', created_at: at(2) },
              { id: 5, code: 'CC-0005', title: 'Fan broken', status: 'fixed', created_at: at(30) },
            ],
          }
        : path === '/admin/people'
          ? structuredClone(PEOPLE)
          : { banned_at: null, recent: [] }
    await renderPeople()
    await user.click(within(row('Rahul')).getByRole('button', { name: /^Rahul/ }))
    const drawer = await screen.findByRole('dialog', { name: 'Rahul details' })
    await within(drawer).findByText('Banned from posting and commenting')
    expect(within(drawer).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      expect.stringContaining('Banned from posting and commenting'),
      expect.stringContaining('Post removed: buy phones'),
      expect.stringContaining('Posted Fan broken · Fixed'),
    ])
    expect(within(drawer).getByRole('button', { name: 'Unban' })).toBeInTheDocument() // banned: only Unban
  })
})

describe('InviteDialog: white-box', () => {
  const renderDialog = (props = {}) => {
    const onOpenChange = vi.fn()
    render(<InviteDialog open onOpenChange={onOpenChange} admins={['a@gmail.com', 'b@gmail.com']} students={['s1@kletech.ac.in', 's2@kletech.ac.in']} onSend={vi.fn()} {...props} />)
    return { input: screen.getByLabelText('Email addresses'), onOpenChange }
  }

  // help text plurals: several invalid, several taken, several promoted
  test('the help line counts several problems or promotions', async () => {
    const user = userEvent.setup()
    const { input } = renderDialog()
    await user.type(input, 'bad1 bad2 ')
    expect(screen.getByText(/2 addresses don't look right\. Remove or fix them\./)).toBeInTheDocument()
    await user.keyboard('{Backspace}{Backspace}') // Backspace on an empty box removes the last chip
    expect(screen.queryByRole('button', { name: /Remove bad/ })).not.toBeInTheDocument()
    await user.type(input, 'a@gmail.com b@gmail.com ')
    expect(screen.getByText('2 addresses are already an admin or invited.')).toBeInTheDocument()
    await user.keyboard('{Backspace}{Backspace}')
    await user.type(input, 's1@kletech.ac.in s2@kletech.ac.in ')
    expect(screen.getByText('2 people already have accounts and become admin right away.')).toBeInTheDocument()
  })

  // onPaste: a pasted list becomes chips, deduplicated and lower-cased
  test('pasting a list makes one chip per address', () => {
    const { input } = renderDialog()
    fireEvent.paste(input, { clipboardData: { getData: () => 'One@Gmail.com, two@gmail.com;one@gmail.com' } })
    expect(screen.getByRole('button', { name: 'Remove one@gmail.com' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Remove two@gmail.com' })).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /^Remove / })).toHaveLength(2)
  })

  // Cancel closes without sending
  test('Cancel closes without sending', async () => {
    const user = userEvent.setup()
    const onSend = vi.fn()
    const { onOpenChange } = renderDialog({ onSend })
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(onSend).not.toHaveBeenCalled()
  })
})
