import { Navigate, createBrowserRouter } from 'react-router'
import { Spinner } from '@/components/ui/spinner'
import { RequireAuth } from '@/features/auth/RequireAuth'
import { AppShell } from '@/features/shell/AppShell'

// Every page is its own chunk, downloaded the first time it is opened, so a student never
// downloads the admin pages and nobody downloads the login animation once signed in.
// The guard and the shell stay in the main bundle: every signed-in page needs them.
const page = (load, pick, props) => async () => {
  const Page = pick(await load())
  return { Component: props ? () => <Page {...props} /> : Page }
}

const Feed = () => import('@/features/feed/FeedPage')

export const router = createBrowserRouter([
  {
    // Shown only while the very first page's chunk downloads.
    hydrateFallbackElement: (
      <div className="grid min-h-dvh place-items-center" aria-busy="true">
        <Spinner className="size-6" />
      </div>
    ),
    children: [
      { path: '/login', lazy: page(() => import('@/features/auth/LoginPage'), (m) => m.LoginPage) },
      {
        element: <RequireAuth />,
        children: [
          {
            element: <AppShell />,
            children: [
              { path: '/', lazy: page(Feed, (m) => m.FeedPage) },
              { path: '/my-issues', lazy: page(Feed, (m) => m.FeedPage, { mine: true }) },
              { path: '/report', lazy: page(() => import('@/features/report/ReportPage'), (m) => m.ReportPage) },
              { path: '/issues/:id', lazy: page(() => import('@/features/issue/IssuePage'), (m) => m.IssuePage) },
              {
                path: '/dashboard',
                lazy: page(() => import('@/features/shell/ComingSoon'), (m) => m.ComingSoon, {
                  title: 'Campus dashboard',
                  description: "How fast each department fixes issues, and what's overdue.",
                }),
              },
              {
                element: <RequireAuth role="admin" />,
                children: [
                  { path: '/admin', lazy: page(() => import('@/features/admin/AdminQueuePage'), (m) => m.AdminQueuePage) },
                  { path: '/admin/people', lazy: page(() => import('@/features/admin/PeoplePage'), (m) => m.PeoplePage) },
                ],
              },
            ],
          },
        ],
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
])
