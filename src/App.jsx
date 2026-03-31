import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './hooks/useAuth'
import Sidebar from './components/Sidebar'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Alunos from './pages/Alunos'
import AlunoDetalhe from './pages/AlunoDetalhe'
import Treinos from './pages/Treinos'
import Desafios from './pages/Desafios'
import RiscoCancelamento from './pages/RiscoCancelamento'
import Gamificacao from './pages/Gamificacao'
import Equipe from './pages/Equipe'
import TrocarSenha from './pages/TrocarSenha'

function PortalLayout({ children }) {
  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden', background: 'var(--surface)' }}>
      <Sidebar />
      <main className="portal-main">
        <div className="portal-scroll">{children}</div>
      </main>
    </div>
  )
}

function RequirePasswordChange({ children }) {
  const { pathname } = useLocation()
  const { profile } = useAuth()
  const role = String(profile?.role ?? '')
  const mustChange = Boolean(profile?.must_change_password)
  if (pathname === '/trocar-senha') return children
  if (role === 'personal' && mustChange) return <Navigate to="/trocar-senha" replace />
  return children
}

function PrivateRoute({ children }) {
  const { user, loading } = useAuth()
  if (loading) return (
    <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--surface)' }}>
      <div className="spinner" />
    </div>
  )
  return user ? <RequirePasswordChange>{children}</RequirePasswordChange> : <Navigate to="/login" replace />
}

function RoleRoute({ children, role }) {
  const { user, profile, loading } = useAuth()
  if (loading) return (
    <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--surface)' }}>
      <div className="spinner" />
    </div>
  )
  if (!user) return <Navigate to="/login" replace />
  const currentRole = String(profile?.role ?? '')
  return currentRole === role ? <RequirePasswordChange>{children}</RequirePasswordChange> : <Navigate to="/dashboard" replace />
}

export default function App() {
  const { user, loading } = useAuth()
  if (loading) return null
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/dashboard" replace /> : <Login />} />
      <Route path="/trocar-senha" element={
        <PrivateRoute><PortalLayout><TrocarSenha /></PortalLayout></PrivateRoute>
      }/>
      <Route path="/dashboard" element={
        <PrivateRoute><PortalLayout><Dashboard /></PortalLayout></PrivateRoute>
      }/>
      <Route path="/equipe" element={
        <RoleRoute role="gestor"><PortalLayout><Equipe /></PortalLayout></RoleRoute>
      }/>
      <Route path="/alunos" element={
        <PrivateRoute><PortalLayout><Alunos /></PortalLayout></PrivateRoute>
      }/>
      <Route path="/alunos/:id" element={
        <PrivateRoute><PortalLayout><AlunoDetalhe /></PortalLayout></PrivateRoute>
      }/>
      <Route path="/treinos" element={
        <PrivateRoute><PortalLayout><Treinos /></PortalLayout></PrivateRoute>
      }/>
      <Route path="/desafios" element={
        <PrivateRoute><PortalLayout><Desafios /></PortalLayout></PrivateRoute>
      }/>
      <Route path="/risco-cancelamento" element={
        <PrivateRoute><PortalLayout><RiscoCancelamento /></PortalLayout></PrivateRoute>
      }/>
      <Route path="/gamificacao" element={
        <PrivateRoute><PortalLayout><Gamificacao /></PortalLayout></PrivateRoute>
      }/>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}
