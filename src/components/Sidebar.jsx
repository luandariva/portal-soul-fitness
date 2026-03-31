import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { BRAND_INITIAL, BRAND_LOGO_URL, BRAND_NAME, BRAND_TAGLINE } from '../branding'
import { useState } from 'react'

const NAV = [
  { path: '/dashboard', label: 'Dashboard', icon: IconGrid },
  { path: '/equipe',    label: 'Equipe',    icon: IconTeam, onlyRole: 'gestor' },
  { path: '/alunos',    label: 'Alunos',    icon: IconUsers },
  { path: '/treinos',   label: 'Treinos',   icon: IconDumbbell },
  { path: '/desafios',  label: 'Desafios',  icon: IconTrophy },
  { path: '/gamificacao', label: 'Gamificação', icon: IconBadge },
  { path: '/risco-cancelamento', label: 'Risco cancelamento', icon: IconAlertTriangle },
]

function IconGrid() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" rx="1.2"/><rect x="14" y="3" width="7" height="7" rx="1.2"/>
      <rect x="3" y="14" width="7" height="7" rx="1.2"/><rect x="14" y="14" width="7" height="7" rx="1.2"/>
    </svg>
  )
}
function IconUsers() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
      <circle cx="9" cy="7" r="4"/>
      <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
      <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
    </svg>
  )
}
function IconTeam() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 20v-1a3 3 0 0 0-3-3H6a3 3 0 0 0-3 3v1"/>
      <circle cx="10" cy="8" r="3"/>
      <path d="M22 20v-1a3 3 0 0 0-2.2-2.9"/>
      <path d="M17 5.3a3 3 0 0 1 0 5.4"/>
    </svg>
  )
}
function IconDumbbell() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 5v14M18 5v14M3 8h3M18 8h3M3 16h3M18 16h3"/>
    </svg>
  )
}
function IconTrophy() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 21h8"/>
      <path d="M12 17v4"/>
      <path d="M7 4h10v5a5 5 0 0 1-10 0z"/>
      <path d="M5 6H3a2 2 0 0 0 2 2"/>
      <path d="M19 6h2a2 2 0 0 1-2 2"/>
    </svg>
  )
}
function IconBadge() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="8" r="5" />
      <path d="m8.21 13.89-1.42 7.11L12 18l5.21 3-1.42-7.11" />
    </svg>
  )
}
function IconAlertTriangle() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10.3 3.86 1.82 18a2 2 0 0 0 1.72 3h16.92a2 2 0 0 0 1.72-3L13.7 3.86a2 2 0 0 0-3.4 0z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  )
}
function IconLogout() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
      <polyline points="16 17 21 12 16 7"/>
      <line x1="21" y1="12" x2="9" y2="12"/>
    </svg>
  )
}

export default function Sidebar() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { profile, user, signOut } = useAuth()

  const displayName = profile?.nome || user?.email?.split('@')[0] || 'Usuário'
  const role = profile?.role === 'gestor' ? 'Gestor' : 'Personal'
  const initials = displayName.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
  const [logoError, setLogoError] = useState(false)

  return (
    <aside className="glass-panel" style={{
      width: 'var(--sidebar-w)',
      flexShrink: 0,
      background: 'rgba(226, 230, 244, 0.85)',
      display: 'flex',
      flexDirection: 'column',
      height: '100vh',
      position: 'sticky',
      top: 0,
      boxShadow: '4px 0 48px rgba(0, 6, 102, 0.04)',
    }}>
      <div style={{
        padding: '22px 20px 18px',
        background: 'rgba(255, 255, 255, 0.35)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 36,
            height: 36,
            borderRadius: 12,
            background: 'linear-gradient(135deg, var(--color-primary), var(--color-primary-container))',
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            boxShadow: '0 12px 32px rgba(0, 6, 102, 0.15)',
          }}>
            {!logoError ? (
              <img
                src={BRAND_LOGO_URL}
                alt={BRAND_NAME}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                onError={() => setLogoError(true)}
              />
            ) : (
              <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 14 }}>{BRAND_INITIAL}</span>
            )}
          </div>
          <div>
            <p className="headline-lg" style={{ fontSize: 15, lineHeight: 1.15, color: 'var(--color-primary)' }}>
              {BRAND_NAME}
            </p>
            <p style={{ fontSize: 10, color: 'var(--on-surface-variant)', letterSpacing: '0.06em', textTransform: 'uppercase', marginTop: 2 }}>
              {BRAND_TAGLINE}
            </p>
          </div>
        </div>
      </div>

      <nav style={{ padding: '14px 12px', flex: 1 }}>
        {NAV.filter(item => {
          if (!item.onlyRole) return true
          return String(profile?.role ?? '') === item.onlyRole
        }).map(item => {
          const active = pathname.startsWith(item.path)
          const Icon = item.icon
          return (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '11px 14px',
                borderRadius: 14,
                marginBottom: 6,
                background: active ? 'var(--color-primary-container)' : 'transparent',
                color: active ? 'var(--color-on-primary-container)' : 'var(--on-surface-variant)',
                fontWeight: active ? 600 : 500,
                fontSize: 13.5,
                border: active ? 'none' : '1px solid transparent',
                transition: 'background 0.15s, color 0.15s, transform 0.15s',
                textAlign: 'left',
              }}
            >
              <Icon />
              {item.label}
              {active && (
                <span style={{
                  marginLeft: 'auto',
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: 'var(--color-secondary)',
                }} />
              )}
            </button>
          )
        })}
      </nav>

      <div style={{
        padding: '14px 16px 18px',
        background: 'rgba(255, 255, 255, 0.45)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <div style={{
            width: 38,
            height: 38,
            borderRadius: '50%',
            background: 'var(--surface-container-lowest)',
            boxShadow: '0 8px 24px rgba(0, 6, 102, 0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 700,
            fontSize: 12,
            color: 'var(--color-secondary)',
            fontFamily: 'var(--font-mono)',
          }}>
            {initials}
          </div>
          <div style={{ minWidth: 0 }}>
            <p style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--on-surface)' }}>
              {displayName}
            </p>
            <p style={{ fontSize: 11, color: 'var(--on-surface-variant)' }}>{role}</p>
          </div>
        </div>
        <button
          onClick={signOut}
          className="btn btn-ghost"
          style={{ width: '100%', height: 38, fontSize: 12 }}
        >
          <IconLogout /> Sair
        </button>
      </div>
    </aside>
  )
}
