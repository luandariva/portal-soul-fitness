import { useState } from 'react'
import { useAuth } from '../hooks/useAuth'
import { BRAND_INITIAL, BRAND_LOGO_URL, BRAND_NAME, BRAND_TAGLINE } from '../branding'

export default function Login() {
  const { signIn } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [logoError, setLogoError] = useState(false)

  async function handle(e) {
    e.preventDefault()
    setLoading(true)
    setError('')
    const err = await signIn(email, password)
    if (err) setError(err.message)
    setLoading(false)
  }

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      background: 'var(--surface)',
    }}>
      <div className="hero-energy" style={{
        width: 'min(480px, 42vw)',
        flexShrink: 0,
        display: 'flex',
        flexDirection: 'column',
        padding: '48px 44px',
        position: 'relative',
        overflow: 'hidden',
      }}>
        <div style={{
          position: 'absolute',
          inset: 0,
          opacity: 0.06,
          backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Ctext x='50%25' y='55%25' dominant-baseline='middle' text-anchor='middle' font-family='system-ui' font-weight='800' font-size='72' fill='white'%3ES%3C/text%3E%3C/svg%3E\")",
          backgroundSize: '220px 220px',
          pointerEvents: 'none',
        }} />

        <div style={{ position: 'relative', zIndex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 56 }}>
            <div style={{
              width: 44,
              height: 44,
              borderRadius: 14,
              background: 'rgba(255,255,255,0.2)',
              backdropFilter: 'blur(8px)',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
            }}>
              {!logoError ? (
                <img
                  src={BRAND_LOGO_URL}
                  alt={BRAND_NAME}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  onError={() => setLogoError(true)}
                />
              ) : (
                <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 19 }}>{BRAND_INITIAL}</span>
              )}
            </div>
            <div>
              <p className="headline-lg" style={{ fontSize: 19, lineHeight: 1.15 }}>{BRAND_NAME}</p>
              <p style={{ fontSize: 11, opacity: 0.85, letterSpacing: '0.06em', textTransform: 'uppercase' }}>{BRAND_TAGLINE}</p>
            </div>
          </div>

          <h1 className="display-lg" style={{ fontSize: 'clamp(2rem, 3.2vw, 2.65rem)', marginBottom: 22, maxWidth: 380 }}>
            Gerencie sua
            <br />
            <span style={{ color: 'var(--color-secondary)' }}>academia</span>
            <br />
            com inteligência.
          </h1>

          <p style={{ opacity: 0.9, fontSize: 15, lineHeight: 1.65, maxWidth: 380 }}>
            Prescreva treinos, acompanhe o progresso dos alunos e veja o impacto da gamificação em tempo real.
          </p>
        </div>

        <div style={{ marginTop: 'auto', position: 'relative', zIndex: 1, paddingTop: 48, display: 'flex', flexDirection: 'column', gap: 24 }}>
          {[
            { num: '10×', label: 'mais engajamento com gamificação' },
            { num: '100%', label: 'integrado ao WhatsApp via n8n' },
          ].map(item => (
            <div key={item.num} style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <span className="metric-value" style={{ fontSize: 24, fontWeight: 700, color: 'var(--color-secondary)', minWidth: 56 }}>
                {item.num}
              </span>
              <span style={{ fontSize: 13, opacity: 0.88 }}>{item.label}</span>
            </div>
          ))}
        </div>
      </div>

      <div style={{
        flex: 1,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 48,
        background: 'var(--surface-container)',
        position: 'relative',
      }}>
        <div style={{ width: '100%', maxWidth: 400 }} className="anim">
          <h2 className="headline-lg" style={{ fontSize: 26, color: 'var(--color-primary)', marginBottom: 8 }}>
            Entrar no portal
          </h2>
          <p style={{ color: 'var(--on-surface-variant)', fontSize: 14, marginBottom: 32 }}>
            Acesso exclusivo para personais e gestores.
          </p>

          <form onSubmit={handle} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div className="field">
              <label>E-mail</label>
              <input
                className="input"
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="seu@email.com"
                required
              />
            </div>

            <div className="field">
              <label>Senha</label>
              <input
                className="input"
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
            </div>

            {error && (
              <div style={{
                padding: '12px 14px',
                borderRadius: 14,
                background: 'rgba(198, 40, 40, 0.08)',
                fontSize: 13,
                color: 'var(--state-danger)',
              }}>
                {error}
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading}
              style={{ height: 48, marginTop: 4, opacity: loading ? 0.75 : 1 }}
            >
              {loading ? <span className="spinner" style={{ width: 18, height: 18 }} /> : 'Entrar'}
            </button>
          </form>

          <p style={{ marginTop: 28, fontSize: 12, color: 'var(--on-surface-variant)', textAlign: 'center' }}>
            Acesso restrito a profissionais cadastrados.
          </p>
        </div>
      </div>
    </div>
  )
}
