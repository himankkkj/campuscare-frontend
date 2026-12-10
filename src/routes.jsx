import { Navigate, createBrowserRouter } from 'react-router'
import { AdminQueuePage } from '@/features/admin/AdminQueuePage'
import { PeoplePage } from '@/features/admin/PeoplePage'
import { LoginPage } from '@/features/auth/LoginPage'
import { RequireAuth } from '@/features/auth/RequireAuth'
import { AppShell } from '@/features/shell/AppShell'
import { FeedPage } from '@/features/feed/FeedPage'
import { IssuePage } from '@/features/issue/IssuePage'
import { ReportPage } from '@/features/report/ReportPage'
import { ComingSoon } from '@/features/shell/ComingSoon'

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppShell />,
        children: [
          {
            path: '/',
            element: <FeedPage />,
          },
          {
            path: '/report',
            element: <ReportPage />,
          },
          { path: '/issues/:id', element: <IssuePage /> },
          {
            path: '/my-issues',
            element: <FeedPage mine />,
          },
          {
            path: '/dashboard',
            element: <ComingSoon title="Campus dashboard" description="How fast each department fixes issues, and what's overdue." />,
          },
          {
            element: <RequireAuth role="admin" />,
            children: [
              {
                path: '/admin',
                element: <AdminQueuePage />,
              },
              { path: '/admin/people', element: <PeoplePage /> },
            ],
          },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
])
