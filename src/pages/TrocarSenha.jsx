import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth'

export default function TrocarSenha() {
  const navigate = useNavigate()
  const { user, patchProfile, refreshProfile } = useAuth()

  const [senha, setSenha] = useState('')
  const [confirmar, setConfirmar] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')

  async function handle(e) {
    e.preventDefault()
    setError('')
    setOk('')

    const s1 = senha.trim()
    const s2 = confirmar.trim()
    if (!s1 || s1.length < 8) {
      setError('A senha deve ter pelo menos 8 caracteres.')
      return
    }
    if (s1 !== s2) {
      setError('As senhas não conferem.')
      return
    }

    setLoading(true)

    const { error: updateErr } = await supabase.auth.updateUser({ password: s1 })
    if (updateErr) {
      setError(updateErr.message || 'Erro ao atualizar senha.')
      setLoading(false)
      return
    }

    // Limpa a flag no perfil do próprio usuário
    if (user?.id) {
      const { error: flagErr } = await supabase
        .from('personais')
        .update({ must_change_password: false })
        .eq('auth_user_id', user.id)
      if (flagErr) {
        setError(flagErr.message || 'Senha atualizada, mas falha ao salvar status de segurança.')
        setLoading(false)
        return
      }
    }

    // Evita voltar para /trocar-senha por perfil desatualizado no estado do app
    patchProfile({ must_change_password: false })
    await refreshProfile()

    setOk('Senha atualizada com sucesso!')
    setLoading(false)
    setTimeout(() => navigate('/dashboard'), 600)
  }

  return (
    <div style={{ padding: '32px 36px 48px', maxWidth: 520 }}>
      <div className="anim">
        <h1 className="headline-lg" style={{ fontSize: 28, color: 'var(--color-primary)' }}>Trocar senha</h1>
        <p style={{ fontSize: 13, color: 'var(--on-surface-variant)', marginTop: 6, lineHeight: 1.55 }}>
          Por segurança, você precisa definir uma nova senha para continuar.
        </p>
      </div>

      <div className="anim-2 card-kinetic" style={{ marginTop: 18, padding: 18 }}>
        <form onSubmit={handle} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="field">
            <label>Nova senha</label>
            <input
              className="input"
              type="password"
              value={senha}
              onChange={e => setSenha(e.target.value)}
              placeholder="••••••••"
              required
            />
          </div>

          <div className="field">
            <label>Confirmar nova senha</label>
            <input
              className="input"
              type="password"
              value={confirmar}
              onChange={e => setConfirmar(e.target.value)}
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
              fontWeight: 600,
            }}>
              {error}
            </div>
          )}
          {ok && (
            <div style={{
              padding: '12px 14px',
              borderRadius: 14,
              background: 'rgba(0, 200, 83, 0.08)',
              fontSize: 13,
              color: 'var(--color-secondary)',
              fontWeight: 600,
            }}>
              {ok}
            </div>
          )}

          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 6 }}>
            <button type="button" className="btn btn-ghost" onClick={() => navigate('/dashboard')} disabled={loading}>
              Depois
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading} style={{ height: 44 }}>
              {loading ? 'Salvando...' : 'Salvar nova senha'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

