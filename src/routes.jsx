import { Navigate, createBrowserRouter } from 'react-router'
import { LoginPage } from '@/features/auth/LoginPage'
import { RequireAuth } from '@/features/auth/RequireAuth'
import { AppShell } from '@/features/shell/AppShell'
import { FeedPage } from '@/features/feed/FeedPage'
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
            element: <ComingSoon title="Report an issue" description="Photo, building, floor and spot, in under a minute. Coming in Step 2." />,
          },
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
                element: <ComingSoon title="Priority queue" description="Issues ranked by votes, age and severity, ready to assign. Coming in Step 4." />,
              },
            ],
          },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
])
