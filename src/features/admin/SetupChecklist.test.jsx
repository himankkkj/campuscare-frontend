import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { api } from '@/lib/api'
import { SetupChecklist, markSetup } from './SetupChecklist'

vi.mock('@/lib/api', () => ({ api: vi.fn() }))

const people = (admins, invites = []) => ({ people: Array.from({ length: admins }, (_, i) => ({ id: `a${i}`, role: 'admin' })), invites })
const show = (data) => {
  api.mockResolvedValue(data)
  return render(
    <MemoryRouter>
      <SetupChecklist />
    </MemoryRouter>,
  )
}
const steps = () => within(screen.getByRole('list')).getAllByRole('listitem').map((li) => li.textContent)

describe('SetupChecklist', () => {
  beforeEach(() => localStorage.clear())

  test('a brand-new admin sees three steps, each with a way to do it', async () => {
    show(people(1))
    expect(await screen.findByRole('heading', { name: 'Get CampusCare ready' })).toBeInTheDocument()
    expect(screen.getByText("0 of 3 done. Each step ticks itself off once it's done.")).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Invite admins' })).toHaveAttribute('href', '/admin/people')
  })

  test('steps tick themselves: places opened, a colleague invited, stickers printed', async () => {
    markSetup('places')
    show(people(1, [{ email: 'warden@gmail.com' }]))
    await screen.findByText(/2 of 3 done/)
    expect(steps()[0]).toContain('(done)')
    expect(steps()[1]).toContain('(done)')
    expect(steps()[2]).toContain('(to do)')
  })

  test('gone once everything is done', async () => {
    markSetup('places')
    markSetup('stickers')
    const { container } = show(people(2))
    await vi.waitFor(() => expect(api).toHaveBeenCalled())
    await new Promise((r) => setTimeout(r, 0))
    expect(container).toBeEmptyDOMElement()
  })

  test('can be hidden for good', async () => {
    show(people(1))
    await userEvent.click(await screen.findByRole('button', { name: 'Hide the setup checklist' }))
    expect(screen.queryByRole('heading', { name: 'Get CampusCare ready' })).not.toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('cc:setup')).hidden).toBe(true)
  })
})
