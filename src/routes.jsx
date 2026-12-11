import { createBrowserRouter } from 'react-router'
import { Spinner } from '@/components/ui/spinner'
import { RequireAuth } from '@/features/auth/RequireAuth'
import { AppShell } from '@/features/shell/AppShell'
import { OpenFrame } from '@/features/shell/PublicShell'
import { PageNotFound, RouteError } from '@/features/shell/RouteError'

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
    errorElement: <RouteError />, // last resort, if the app shell itself breaks
    // Shown only while the very first page's chunk downloads.
    hydrateFallbackElement: (
      <div className="grid min-h-dvh place-items-center" aria-busy="true">
        <Spinner className="size-6" />
      </div>
    ),
    children: [
      {
        path: '/login',
        lazy: page(
          () => import('@/features/auth/LoginPage'),
          (m) => m.LoginPage,
        ),
      },
      // Public: the campus dashboard opens for anyone, inside the app when signed in.
      {
        element: <OpenFrame />,
        children: [
          {
            path: '/dashboard',
            lazy: page(
              () => import('@/features/dashboard/DashboardPage'),
              (m) => m.DashboardPage,
            ),
          },
        ],
      },
      {
        element: <RequireAuth />,
        children: [
          {
            element: <AppShell />,
            children: [
              {
                // A broken page shows the error inside the shell, so the sidebar still works.
                errorElement: <RouteError />,
                children: [
                  { path: '/', lazy: page(Feed, (m) => m.FeedPage) },
                  { path: '/my-issues', lazy: page(Feed, (m) => m.FeedPage, { mine: true }) },
                  {
                    path: '/report',
                    lazy: page(
                      () => import('@/features/report/ReportPage'),
                      (m) => m.ReportPage,
                    ),
                  },
                  {
                    path: '/issues/:id',
                    lazy: page(
                      () => import('@/features/issue/IssuePage'),
                      (m) => m.IssuePage,
                    ),
                  },
                  {
                    element: <RequireAuth role="admin" />,
                    children: [
                      {
                        path: '/admin',
                        lazy: page(
                          () => import('@/features/admin/AdminQueuePage'),
                          (m) => m.AdminQueuePage,
                        ),
                      },
                      {
                        path: '/admin/people',
                        lazy: page(
                          () => import('@/features/admin/PeoplePage'),
                          (m) => m.PeoplePage,
                        ),
                      },
                      {
                        path: '/admin/places',
                        lazy: page(
                          () => import('@/features/admin/PlacesPage'),
                          (m) => m.PlacesPage,
                        ),
                      },
                    ],
                  },
                  { path: '*', element: <PageNotFound /> },
                ],
              },
            ],
          },
          // Sticker sheets print on their own, without the app around them.
          {
            element: <RequireAuth role="admin" />,
            children: [
              {
                path: '/admin/stickers/:buildingId',
                lazy: page(
                  () => import('@/features/admin/StickersPage'),
                  (m) => m.StickersPage,
                ),
              },
            ],
          },
        ],
      },
    ],
  },
])
