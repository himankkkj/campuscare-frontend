import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { PageNotFound, RouteError } from './RouteError'

function Boom() {
  throw new TypeError('issue.photos is undefined')
}
const show = (path) =>
  render(
    <RouterProvider
      router={createMemoryRouter(
        [{ errorElement: <RouteError />, children: [{ path: '/broken', element: <Boom /> }, { path: '*', element: <PageNotFound /> }] }],
        { initialEntries: [path] },
      )}
    />,
  )

describe('route errors', () => {
  afterEach(() => vi.restoreAllMocks())

  test('a crash shows the error page; Try again checks the server, failing then recovering', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({ ok: false }).mockResolvedValueOnce({ ok: true })
    const user = userEvent.setup()
    show('/broken')

    expect(await screen.findByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument()
    expect(screen.getByText(/^err_/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText(/Still can't reach CampusCare/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: 'You’re back' })).toBeInTheDocument()
    expect(fetch).toHaveBeenCalledWith('/api/health', { cache: 'no-store' })
  })

  test('Report this sends the error id, page and message, nothing else', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: true })
    const user = userEvent.setup()
    show('/broken')
    await user.click(await screen.findByRole('button', { name: 'Report this' }))
    expect(await screen.findByRole('status')).toHaveTextContent(/Reported/)
    const [url, init] = fetch.mock.calls[0]
    expect(url).toBe('/api/client-errors')
    const body = JSON.parse(init.body)
    expect(Object.keys(body).sort()).toEqual(['id', 'message', 'path', 'stack'])
    expect(body).toMatchObject({ path: '/broken', message: 'issue.photos is undefined' })
  })

  test('an unknown address shows the 404 page with a way back', async () => {
    show('/no/such/page')
    expect(await screen.findByRole('heading', { name: 'This page doesn’t exist' })).toBeInTheDocument()
    expect(screen.getByText('/no/such/page')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Report an issue' })).toHaveAttribute('href', '/report')
  })
})
