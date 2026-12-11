import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { toastManager } from '@/components/ui/toast'
import { api } from '@/lib/api'
import { pick } from '@/test/pick'
import { PlacesPage } from './PlacesPage'

vi.mock('@/lib/api', () => ({ api: vi.fn() }))
vi.mock('@/components/ui/toast', () => ({ toastManager: { add: vi.fn() } }))

const PLACES = {
  buildings: [
    {
      id: 1,
      name: 'Main Building',
      archived: false,
      issues: 3,
      spots: [
        { id: 11, floor: 0, name: 'Corridor', archived: false, issues: 2 },
        { id: 12, floor: 1, name: 'Lab', archived: true, issues: 1 },
      ],
    },
    { id: 2, name: 'New Hostel', archived: false, issues: 0, spots: [] },
    { id: 3, name: 'Old Workshop', archived: true, issues: 2, spots: [] },
  ],
  categories: [{ id: 5, name: 'Electrical', severity: 8, department_id: 1, department: 'Electrical Maintenance', archived: false, issues: 4 }],
}
const DEPARTMENTS = [
  { id: 1, name: 'Electrical Maintenance' },
  { id: 2, name: 'Plumbing' },
]

const renderPlaces = () => render(<RouterProvider router={createMemoryRouter([{ path: '/', element: <PlacesPage /> }])} />)
const sent = (path) => api.mock.calls.filter(([p, o]) => p === path && o?.method).map(([, o]) => [o.method, JSON.parse(o.body)])

describe('PlacesPage', () => {
  beforeEach(() => {
    api.mockImplementation((path, options) => {
      if (options?.method) return Promise.resolve({})
      return Promise.resolve(path === '/admin/places' ? structuredClone(PLACES) : path === '/lookups/departments' ? DEPARTMENTS : [])
    })
  })
  afterEach(() => vi.clearAllMocks())

  test('lists buildings with counts; a removed one says so; an empty one asks for a spot', async () => {
    renderPlaces()
    const list = await screen.findByRole('list', { name: 'Buildings' })
    const items = within(list).getAllByRole('listitem')
    expect(items[0]).toHaveTextContent('Main Building1 spot · 3 issues')
    expect(items[1]).toHaveTextContent('Add a spot so students can pick this building.')
    expect(items[2]).toHaveTextContent('Old WorkshopRemoved')
    expect(screen.getByRole('radio', { name: /Buildings\s*2/ })).toHaveAttribute('aria-checked', 'true') // live ones only
  })

  test('add a building, then a spot on a floor', async () => {
    const user = userEvent.setup()
    renderPlaces()
    const add = await screen.findByRole('button', { name: 'Add building' })
    expect(add).toBeDisabled()
    await user.type(screen.getByRole('textbox', { name: 'New building name' }), ' Architecture Block {Enter}')
    expect(sent('/admin/buildings')).toEqual([['POST', { name: 'Architecture Block' }]])
    expect(toastManager.add).toHaveBeenCalledWith({ type: 'success', title: 'Architecture Block added. Now add its spots.' })
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'New building name' })).toHaveValue(''))

    await user.click(screen.getByRole('button', { name: 'Show spots in Main Building' }))
    expect(screen.getByRole('region', { name: 'Ground floor' })).toHaveTextContent('Corridor2 issues')
    await pick(user, screen.getByRole('combobox', { name: 'Floor for the new spot in Main Building' }), 'Floor 2')
    await user.type(screen.getByRole('textbox', { name: 'New spot in Main Building' }), 'Seminar hall')
    await user.click(screen.getByRole('button', { name: 'Add spot' }))
    expect(sent('/admin/buildings/1/spots')).toEqual([['POST', { floor: 2, name: 'Seminar hall' }]])
  })

  test('rename in place: Enter saves, Escape cancels, an unchanged name sends nothing', async () => {
    const user = userEvent.setup()
    renderPlaces()
    await user.click(await screen.findByRole('button', { name: 'Rename Main Building' }))
    const box = screen.getByRole('textbox', { name: 'New name for Main Building' })
    await user.clear(box)
    await user.type(box, 'Admin Block{Enter}')
    expect(sent('/admin/buildings/1')).toEqual([['PATCH', { name: 'Admin Block' }]])

    await user.click(screen.getByRole('button', { name: 'Rename New Hostel' }))
    await user.type(screen.getByRole('textbox', { name: 'New name for New Hostel' }), 'xyz{Escape}')
    await user.click(screen.getByRole('button', { name: 'Rename New Hostel' }))
    await user.keyboard('{Enter}')
    expect(sent('/admin/buildings/2')).toEqual([])
  })

  test('remove asks first and says what happens to old issues; restore brings it back', async () => {
    const user = userEvent.setup()
    renderPlaces()
    await user.click(await screen.findByRole('button', { name: 'Remove Main Building' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent("Students won't be able to pick this building when they report. The 3 issues already filed here keep it.")
    await user.click(within(dialog).getByRole('button', { name: 'Remove building' }))
    expect(sent('/admin/buildings/1')).toEqual([['PATCH', { archived: true }]])

    await user.click(within(screen.getAllByRole('listitem').find((li) => li.textContent.startsWith('Old Workshop'))).getByRole('button', { name: 'Restore' }))
    expect(sent('/admin/buildings/3')).toEqual([['PATCH', { archived: false }]])
  })

  test('a failed save says why', async () => {
    const user = userEvent.setup()
    api.mockImplementation((path, options) =>
      options?.method ? Promise.reject(new Error('There\'s already a building called "Library".')) : Promise.resolve(path === '/admin/places' ? structuredClone(PLACES) : DEPARTMENTS),
    )
    renderPlaces()
    await user.type(await screen.findByRole('textbox', { name: 'New building name' }), 'Library{Enter}')
    await waitFor(() =>
      expect(toastManager.add).toHaveBeenCalledWith({ type: 'error', title: "That didn't save", description: 'There\'s already a building called "Library".' }),
    )
    expect(screen.getByRole('textbox', { name: 'New building name' })).toHaveValue('Library') // kept, to fix and retry
  })

  test('categories: add needs a department; urgency and department change straight away', async () => {
    const user = userEvent.setup()
    renderPlaces()
    await user.click(await screen.findByRole('radio', { name: /Categories/ }))
    await user.type(screen.getByRole('textbox', { name: 'New category name' }), 'Pests')
    expect(screen.getByRole('button', { name: 'Add category' })).toBeDisabled()
    await pick(user, screen.getByRole('combobox', { name: 'Urgency of the new category' }), 'Urgency 6')
    await pick(user, screen.getByRole('combobox', { name: 'Department for the new category' }), 'Plumbing')
    await user.click(screen.getByRole('button', { name: 'Add category' }))
    expect(sent('/admin/categories')).toEqual([['POST', { name: 'Pests', severity: 6, departmentId: 2, color: 'amber' }]]) // first colour not in use

    await pick(user, screen.getByRole('combobox', { name: 'Urgency of Electrical' }), 'Urgency 9')
    await pick(user, screen.getByRole('combobox', { name: 'Department for Electrical' }), 'Plumbing')
    expect(sent('/admin/categories/5')).toEqual([
      ['PATCH', { severity: 9 }],
      ['PATCH', { departmentId: 2 }],
    ])
    expect(toastManager.add).toHaveBeenCalledWith({ type: 'success', title: 'Electrical now goes to Plumbing' })

    // Its dot colour: open the palette, pick one.
    await user.click(screen.getByRole('button', { name: 'Colour of Electrical: rose' }))
    await user.click(within(await screen.findByRole('radiogroup', { name: 'Colour of Electrical' })).getByRole('radio', { name: 'indigo' }))
    expect(sent('/admin/categories/5').at(-1)).toEqual(['PATCH', { color: 'indigo' }])
  })
})
