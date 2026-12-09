import { Navigate, createBrowserRouter } from 'react-router'
import { AdminPage } from '@/features/admin/AdminPage'
import { LoginPage } from '@/features/auth/LoginPage'
import { RequireAuth } from '@/features/auth/RequireAuth'
import { HomePage } from '@/features/home/HomePage'

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    element: <RequireAuth />,
    children: [
      { path: '/', element: <HomePage /> },
      {
        element: <RequireAuth role="admin" />,
        children: [{ path: '/admin', element: <AdminPage /> }],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
])
