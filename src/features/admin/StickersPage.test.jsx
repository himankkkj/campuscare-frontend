import { render, screen, within } from '@testing-library/react'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { describe, expect, test, vi } from 'vitest'
import { api } from '@/lib/api'
import { StickersPage, reportLink } from './StickersPage'

vi.mock('@/lib/api', () => ({ api: vi.fn() }))

const PLACES = {
  buildings: [
    {
      id: 1,
      name: 'Main Building',
      archived: false,
      spots: [
        { id: 12, floor: 1, name: 'Lab', archived: false },
        { id: 11, floor: 0, name: 'Corridor', archived: false },
        { id: 13, floor: 0, name: 'Old store', archived: true },
      ],
    },
    { id: 2, name: 'New Hostel', archived: false, spots: [] },
  ],
  categories: [],
}

const renderAt = (id) => {
  api.mockResolvedValue(PLACES)
  render(<RouterProvider router={createMemoryRouter([{ path: '/admin/stickers/:buildingId', element: <StickersPage /> }], { initialEntries: [`/admin/stickers/${id}`] })} />)
}

describe('StickersPage', () => {
  test('one sticker per spot that is still in use, in floor order, each with its QR code', async () => {
    renderAt(1)
    expect(await screen.findByRole('heading', { name: 'Stickers for Main Building' })).toBeInTheDocument()
    const stickers = screen.getAllByRole('article')
    expect(stickers.map((s) => s.getAttribute('aria-label'))).toEqual(['Corridor, Ground floor', 'Lab, Floor 1'])
    expect(stickers[0]).toHaveTextContent('Main Building · Ground floor')
    await within(stickers[0]).findByRole('presentation') // the QR image (decorative: the text says what it is)
    expect(screen.getByRole('button', { name: 'Print' })).toBeEnabled()
    expect(screen.getByRole('note')).toHaveTextContent('only works on this computer') // tests run on localhost
  })

  test('a building without spots says what to do', async () => {
    renderAt(2)
    expect(await screen.findByText('New Hostel has no spots yet. Add some on the Places page first.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Print' })).toBeDisabled()
  })

  test('the code opens the report form at that spot', () => {
    expect(reportLink(11, 'https://campuscare.example')).toBe('https://campuscare.example/report?spot=11')
  })
})
