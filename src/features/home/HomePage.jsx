import { Link } from 'react-router'
import { ThemeToggle } from '@/components/theme-toggle'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardPanel, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/features/auth/AuthProvider'

// Placeholder until the issue feed (Step 3). Shows that sign-in and roles work.
export function HomePage() {
  const { profile, signOut } = useAuth()

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col gap-6 px-4 py-10">
      <header className="flex items-center justify-between gap-4">
        <span className="font-semibold">CampusCare</span>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button variant="ghost" size="sm" onClick={signOut}>Sign out</Button>
        </div>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Welcome, {profile.name}</CardTitle>
          <CardDescription>{profile.email}</CardDescription>
        </CardHeader>
        <CardPanel className="flex flex-wrap gap-2">
          <Badge variant={profile.role === 'admin' ? 'default' : 'outline'}>
            {profile.role === 'admin' ? 'Admin' : 'Student'}
          </Badge>
          {profile.student && <Badge variant="outline">{profile.student.branch}</Badge>}
          {profile.student && <Badge variant="outline">Batch {profile.student.batch}</Badge>}
        </CardPanel>
      </Card>

      {profile.role === 'admin' && (
        <Button render={<Link to="/admin" />} variant="outline">Open admin dashboard</Button>
      )}
    </main>
  )
}
