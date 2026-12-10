import { useEffect, useState } from 'react'
import { BrowserRouter, HashRouter, Navigate, NavLink, Outlet, Route, Routes } from 'react-router-dom'
import { RoleBar } from './components/RoleBar'
import { Loading } from './components/ui'
import type { Role } from './domain/types'
import { AdminAnalytics, AdminImport, AdminPeople, AdminSettings } from './features/admin/AdminPages'
import { ChallengesPage, ProfilePage, RankingsPage } from './features/challenges/Social'
import { GameRoute, GamesHub } from './features/games/Games'
import { BugBankPage } from './features/student/BugBank'
import { ExplanationsPage } from './features/teacher/Explanations'
import { ParentHome } from './features/parent/ParentHome'
import { DiagnosticPage } from './features/student/DiagnosticPage'
import { RosterUploadPage, SectionPage, TeacherHome, TeacherStudentPage } from './features/teacher/TeacherPages'
import { RetentionPage } from './features/student/RetentionPage'
import { SkillPage } from './features/student/SkillPage'
import { StudentDashboard } from './features/student/StudentDashboard'
import { ensureSeeded } from './services/demo'
import { useSession } from './state/session'

const NAV: Record<Role, { to: string; label: string }[]> = {
  student: [
    { to: '/student', label: 'Dashboard' },
    { to: '/student/bugs', label: 'Bug Bank' },
    { to: '/student/games', label: 'Games' },
    { to: '/student/rankings', label: 'Rankings' },
    { to: '/student/challenges', label: 'Challenges' },
    { to: '/student/diagnostic', label: 'Diagnostic' },
    { to: '/student/profile', label: 'My profile' },
  ],
  teacher: [
    { to: '/teacher', label: 'My classes' },
    { to: '/teacher/explanations', label: 'Explanations' },
    { to: '/teacher/roster', label: 'Upload roster' },
  ],
  admin: [
    { to: '/admin', label: 'Analytics' },
    { to: '/admin/import', label: 'Import CSV' },
    { to: '/admin/people', label: 'People & invites' },
    { to: '/admin/settings', label: 'Settings' },
  ],
  parent: [{ to: '/parent', label: 'My children' }],
}

function Shell() {
  const role = useSession((s) => s.role)
  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:p-2">
        Skip to content
      </a>
      <RoleBar />
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-4 py-3">
          <span className="text-xl font-extrabold text-blue-800">
            <span aria-hidden="true">∑ </span>MathFoundry
          </span>
          <nav aria-label="Main" className="flex flex-wrap gap-1">
            {NAV[role].map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end
                className={({ isActive }) => `tap inline-flex items-center rounded-lg px-3 font-semibold ${isActive ? 'bg-blue-100 text-blue-900' : 'text-slate-700 hover:bg-slate-100'}`}
              >
                {n.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-6xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}

function Home() {
  const role = useSession((s) => s.role)
  return <Navigate to={`/${role}`} replace />
}

/** Hash routing for static hosting under any subpath (e.g. the shared preview build). */
const Router = import.meta.env.VITE_HASH_ROUTER === '1' ? HashRouter : BrowserRouter

export default function App() {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    Promise.all([ensureSeeded(), useSession.persist.rehydrate()]).then(() => setReady(true))
  }, [])
  if (!ready) return <Loading />
  return (
    <Router>
      <Routes>
        <Route element={<Shell />}>
          <Route index element={<Home />} />
          <Route path="student" element={<StudentDashboard />} />
          <Route path="student/skill/:skillId" element={<SkillPage />} />
          <Route path="student/assignment/:skillId" element={<SkillPage context="assignment" />} />
          <Route path="student/retention/:skillId" element={<RetentionPage />} />
          <Route path="student/diagnostic" element={<DiagnosticPage />} />
          <Route path="student/bugs" element={<BugBankPage />} />
          <Route path="student/games" element={<GamesHub />} />
          <Route path="student/games/:game" element={<GameRoute />} />
          <Route path="student/rankings" element={<RankingsPage />} />
          <Route path="student/challenges" element={<ChallengesPage />} />
          <Route path="student/profile" element={<ProfilePage />} />
          <Route path="teacher" element={<TeacherHome />} />
          <Route path="teacher/section/:sectionId" element={<SectionPage />} />
          <Route path="teacher/student/:studentId" element={<TeacherStudentPage />} />
          <Route path="teacher/explanations" element={<ExplanationsPage />} />
          <Route path="teacher/roster" element={<RosterUploadPage />} />
          <Route path="admin" element={<AdminAnalytics />} />
          <Route path="admin/import" element={<AdminImport />} />
          <Route path="admin/people" element={<AdminPeople />} />
          <Route path="admin/settings" element={<AdminSettings />} />
          <Route path="parent" element={<ParentHome />} />
          <Route path="*" element={<Home />} />
        </Route>
      </Routes>
    </Router>
  )
}
