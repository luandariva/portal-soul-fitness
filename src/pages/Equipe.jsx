import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'

function Modal({ title, onClose, children }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-sheet" style={{ maxWidth: 560 }} onClick={e => e.stopPropagation()}>
        <div style={{
          padding: '20px 24px',
          background: 'var(--surface-container)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}>
          <p style={{ fontWeight: 700, fontSize: 15, color: 'var(--color-primary)' }}>{title}</p>
          <button type="button" onClick={onClose} style={{ color: 'var(--on-surface-variant)', fontSize: 18, lineHeight: 1 }}>✕</button>
        </div>
        <div style={{ padding: 24 }}>{children}</div>
      </div>
    </div>
  )
}

export default function Equipe() {
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [busca, setBusca] = useState('')
  const [personais, setPersonais] = useState([])
  const [tab, setTab] = useState('ativos') // 'ativos' | 'arquivados'

  const [showModal, setShowModal] = useState(false)
  const [saving, setSaving] = useState(false)
  const [resettingId, setResettingId] = useState(null)
  const [archivingId, setArchivingId] = useState(null)
  const [msg, setMsg] = useState('')
  const [tempPassword, setTempPassword] = useState('')

  const [form, setForm] = useState({ nome: '', email: '', role: 'personal' })

  async function load() {
    setLoading(true)
    setLoadError('')
    const { data, error } = await supabase
      .from('personais')
      .select('id, nome, email, role, auth_user_id, created_at, deleted_at, ativo')
    if (error) {
      setLoadError(error.message || 'Erro ao carregar equipe')
      setLoading(false)
      return
    }
    const sorted = [...(data || [])].sort((a, b) => {
      const aTs = a?.created_at ? new Date(a.created_at).getTime() : 0
      const bTs = b?.created_at ? new Date(b.created_at).getTime() : 0
      return bTs - aTs
    })
    setPersonais(sorted)
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const { ativos, arquivados } = useMemo(() => {
    const a = []
    const arq = []
    ;(personais || []).forEach((p) => {
      const isArchived = p?.deleted_at != null || p?.ativo === false
      if (isArchived) arq.push(p)
      else a.push(p)
    })
    return { ativos: a, arquivados: arq }
  }, [personais])

  const filtered = useMemo(() => {
    const base = tab === 'arquivados' ? arquivados : ativos
    const q = busca.trim().toLowerCase()
    if (!q) return base
    return base.filter(p => {
      return (p.nome || '').toLowerCase().includes(q) || (p.email || '').toLowerCase().includes(q)
    })
  }, [busca, ativos, arquivados, tab])

  async function provisionarAcesso(e) {
    e.preventDefault()
    const nome = form.nome.trim()
    const email = form.email.trim().toLowerCase()
    const role = form.role === 'gestor' ? 'gestor' : 'personal'
    if (!nome || !email || !email.includes('@')) return

    setSaving(true)
    setMsg('')
    setTempPassword('')

    const { data: sessionData } = await supabase.auth.getSession()
    const accessToken = sessionData?.session?.access_token
    if (!accessToken) {
      setMsg('Você precisa estar logado como gestor para provisionar acesso. Saia e entre novamente no portal.')
      setSaving(false)
      return
    }

    const { data, error } = await supabase.functions.invoke('provision-staff-access', {
      body: { nome, email, role },
      headers: { Authorization: `Bearer ${accessToken}` },
    })

    if (error) {
      let detail = error.message || 'Falha ao criar acesso'
      try {
        const body = await error.context?.json?.()
        if (body?.error) detail = body.error
        if (body?.detail) detail = `${detail} (${body.detail})`
      } catch {
        // ignore
      }
      setMsg(detail)
      setSaving(false)
      return
    }

    if (data?.senha_temporaria) setTempPassword(data.senha_temporaria)
    setMsg('Personal cadastrado e acesso criado no app!')
    setForm({ nome: '', email: '', role: 'personal' })
    setSaving(false)
    load()
    setTimeout(() => {
      setShowModal(false)
      setMsg('')
      setTempPassword('')
    }, 7000)
  }

  async function resetarSenha(personalId) {
    if (!personalId) return
    setMsg('')
    setTempPassword('')

    setResettingId(personalId)
    try {
      const { data: sessionData } = await supabase.auth.getSession()
      const accessToken = sessionData?.session?.access_token
      if (!accessToken) {
        setMsg('Sessão expirada. Saia e entre novamente no portal para resetar a senha.')
        return
      }

      const { data, error } = await supabase.functions.invoke('reset-staff-password', {
        body: { personal_id: personalId },
        headers: { Authorization: `Bearer ${accessToken}` },
      })

      if (error) {
        let detail = error.message || 'Falha ao resetar senha'
        try {
          const body = await error.context?.json?.()
          if (body?.error) detail = body.error
          if (body?.detail) detail = `${detail} (${body.detail})`
        } catch {
          // ignore
        }
        setMsg(detail)
        return
      }

      if (data?.senha_temporaria) setTempPassword(data.senha_temporaria)
      setMsg('Senha resetada com sucesso. Envie a senha temporária ao personal.')
    } finally {
      setResettingId(null)
    }
  }

  async function arquivarPersonal(personalId, label) {
    if (!personalId) return
    const ok = window.confirm(`Arquivar ${label || 'este personal'}?\n\n- Ele perderá acesso ao portal\n- O histórico (treinos/desafios) será mantido`)
    if (!ok) return

    setMsg('')
    setTempPassword('')
    setArchivingId(personalId)
    try {
      const { data: sessionData } = await supabase.auth.getSession()
      const accessToken = sessionData?.session?.access_token
      if (!accessToken) {
        setMsg('Sessão expirada. Saia e entre novamente no portal para arquivar.')
        return
      }

      const { error } = await supabase.functions.invoke('delete-staff', {
        body: { personal_id: personalId },
        headers: { Authorization: `Bearer ${accessToken}` },
      })

      if (error) {
        let detail = error.message || 'Falha ao arquivar personal'
        try {
          const body = await error.context?.json?.()
          if (body?.error) detail = body.error
          if (body?.detail) detail = `${detail} (${body.detail})`
        } catch {
          // ignore
        }
        setMsg(detail)
        return
      }

      setMsg('Personal arquivado com sucesso.')
      load()
    } finally {
      setArchivingId(null)
    }
  }

  return (
    <div style={{ padding: '32px 36px 48px' }}>
      <div className="anim" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24, flexWrap: 'wrap', gap: 14 }}>
        <div>
          <h1 className="headline-lg" style={{ fontSize: 28, color: 'var(--color-primary)' }}>Equipe</h1>
          <p style={{ fontSize: 13, color: 'var(--on-surface-variant)', marginTop: 4 }}>
            {ativos.length} ativo{ativos.length !== 1 ? 's' : ''}{arquivados.length ? ` · ${arquivados.length} arquivado${arquivados.length !== 1 ? 's' : ''}` : ''}
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>
          + Novo personal
        </button>
      </div>

      <div className="anim-2" style={{ display: 'flex', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
        <button
          type="button"
          className={tab === 'ativos' ? 'btn btn-primary' : 'btn btn-ghost'}
          style={{ height: 36, fontSize: 12 }}
          onClick={() => { setTab('ativos'); setMsg(''); setTempPassword('') }}
        >
          Ativos ({ativos.length})
        </button>
        <button
          type="button"
          className={tab === 'arquivados' ? 'btn btn-primary' : 'btn btn-ghost'}
          style={{ height: 36, fontSize: 12 }}
          onClick={() => { setTab('arquivados'); setMsg(''); setTempPassword('') }}
        >
          Arquivados ({arquivados.length})
        </button>
      </div>

      <div className="anim-2" style={{ marginBottom: 20, position: 'relative', maxWidth: 380 }}>
        <input
          className="input"
          placeholder={tab === 'arquivados' ? 'Buscar nos arquivados...' : 'Buscar por nome ou e-mail...'}
          value={busca}
          onChange={e => setBusca(e.target.value)}
          style={{ paddingLeft: 36, width: '100%' }}
        />
        <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--on-surface-variant)' }}>⌕</span>
      </div>

      {loadError && (
        <div style={{
          marginBottom: 14,
          background: 'rgba(198, 40, 40, 0.08)',
          borderRadius: 14,
          padding: '12px 14px',
          color: 'var(--state-danger)',
          fontSize: 12.5,
          fontWeight: 600,
        }}>
          Erro ao carregar equipe: {loadError}
        </div>
      )}

      {msg && (
        <div style={{
          marginBottom: 14,
          background: msg.toLowerCase().includes('falha') || msg.toLowerCase().includes('erro')
            ? 'rgba(198, 40, 40, 0.08)'
            : 'rgba(0, 200, 83, 0.08)',
          borderRadius: 14,
          padding: '12px 14px',
          color: msg.toLowerCase().includes('falha') || msg.toLowerCase().includes('erro')
            ? 'var(--state-danger)'
            : 'var(--color-secondary)',
          fontSize: 12.5,
          fontWeight: 600,
        }}>
          {msg}
        </div>
      )}

      {tempPassword && (
        <div style={{
          marginBottom: 14,
          background: 'rgba(255, 109, 0, 0.08)',
          borderRadius: 14,
          padding: 14,
        }}>
          <p style={{ fontSize: 12, color: 'var(--on-surface-variant)', marginBottom: 6 }}>
            Senha temporária (mostrada apenas agora):
          </p>
          <p style={{ fontFamily: 'var(--font-mono)', fontSize: 14, color: 'var(--color-secondary)', marginBottom: 8 }}>
            {tempPassword}
          </p>
          <button
            type="button"
            className="btn btn-ghost"
            style={{ height: 30, fontSize: 12 }}
            onClick={() => navigator.clipboard?.writeText(tempPassword)}
          >
            Copiar senha
          </button>
        </div>
      )}

      <div className="anim-3 card-kinetic" style={{ padding: '12px 8px 20px' }}>
        <div className="table-wrap">
          <table className="table-kinetic">
            <thead>
              <tr>
                <th>Personal</th>
                <th>Perfil</th>
                <th>Acesso</th>
                <th>Cadastro</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan={5} style={{ textAlign: 'center', padding: 32, color: 'var(--on-surface-variant)', background: 'transparent' }}>
                  Carregando...
                </td></tr>
              )}
              {!loading && filtered.length === 0 && (
                <tr><td colSpan={5} style={{ textAlign: 'center', padding: 32, color: 'var(--on-surface-variant)', background: 'transparent' }}>
                  {busca ? 'Nenhum resultado para a busca.' : 'Nenhum personal cadastrado.'}
                </td></tr>
              )}
              {filtered.map(p => {
                const label = p.nome || p.email?.split('@')[0] || 'Personal'
                const ini = label[0]?.toUpperCase?.() || 'P'
                const createdAt = p?.created_at ? new Date(p.created_at) : null
                const data = createdAt && !Number.isNaN(createdAt.getTime())
                  ? new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' }).format(createdAt)
                  : '—'
                const hasAccess = Boolean(p.auth_user_id)
                const roleLabel = String(p.role ?? '') === 'gestor' ? 'Gestor' : 'Personal'
                const isResetting = resettingId === p.id
                const isArchiving = archivingId === p.id
                const isArchived = p?.deleted_at != null || p?.ativo === false
                return (
                  <tr key={p.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{
                          width: 32, height: 32, borderRadius: '50%',
                          background: 'var(--surface-container-low)',
                          boxShadow: '0 8px 20px rgba(0,6,102,0.06)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontSize: 12, fontWeight: 700, color: 'var(--color-secondary)', fontFamily: 'var(--font-mono)', flexShrink: 0,
                        }}>{ini}</div>
                        <div>
                          <p style={{ fontWeight: 500 }}>{label}</p>
                          <p style={{ fontSize: 11, color: 'var(--on-surface-variant)' }}>{p.email || '—'}</p>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="tag tag-blue">{roleLabel}</span>
                    </td>
                    <td>
                      {isArchived
                        ? <span className="tag tag-muted">Arquivado</span>
                        : (hasAccess ? <span className="tag tag-lime">Ativo</span> : <span className="tag tag-muted">Sem login</span>)
                      }
                    </td>
                    <td className="metric-value" style={{ color: 'var(--on-surface-variant)', fontSize: 12 }}>{data}</td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        className="btn btn-ghost"
                        style={{ height: 30, fontSize: 12 }}
                        onClick={() => {
                          if (isArchived) {
                            setMsg('Este personal está arquivado.')
                            return
                          }
                          if (!hasAccess) {
                            setMsg('Este personal ainda está sem login. Clique em "+ Novo personal" (ou provisionar o acesso) antes de resetar a senha.')
                            return
                          }
                          resetarSenha(p.id)
                        }}
                        disabled={isResetting || isArchiving}
                        title={isArchived ? 'Personal arquivado' : (!hasAccess ? 'Provisionar acesso antes de resetar senha' : 'Gerar nova senha temporária')}
                      >
                        {isResetting ? 'Resetando...' : 'Resetar senha'}
                      </button>
                      <button
                        className="btn btn-ghost"
                        style={{ height: 30, fontSize: 12, marginLeft: 8 }}
                        onClick={() => {
                          if (isArchived) {
                            setMsg('Este personal já está arquivado.')
                            return
                          }
                          arquivarPersonal(p.id, label)
                        }}
                        disabled={isResetting || isArchiving}
                        title={roleLabel === 'Gestor'
                          ? 'Arquivar remove acesso e oculta da lista'
                          : 'Arquivar remove acesso e oculta da lista'}
                      >
                        {isArchiving ? 'Arquivando...' : 'Arquivar'}
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <Modal title="Cadastrar novo personal" onClose={() => { setShowModal(false); setMsg(''); setTempPassword('') }}>
          <form onSubmit={provisionarAcesso} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div className="field">
                <label>Nome *</label>
                <input
                  className="input"
                  placeholder="Maria Silva"
                  value={form.nome}
                  onChange={e => setForm(f => ({ ...f, nome: e.target.value }))}
                  required
                />
              </div>
              <div className="field">
                <label>E-mail *</label>
                <input
                  className="input"
                  type="email"
                  placeholder="maria@email.com"
                  value={form.email}
                  onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                  required
                />
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div className="field">
                <label>Perfil</label>
                <select
                  className="input"
                  value={form.role}
                  onChange={e => setForm(f => ({ ...f, role: e.target.value }))}
                >
                  <option value="personal">Personal</option>
                  <option value="gestor">Gestor</option>
                </select>
              </div>
              <div className="field">
                <label>&nbsp;</label>
                <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', padding: '10px 0' }}>
                  A senha será gerada automaticamente.
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 4 }}>
              <button type="button" className="btn btn-ghost" onClick={() => { setShowModal(false); setMsg(''); setTempPassword('') }}>
                Cancelar
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Salvando...' : 'Cadastrar e criar acesso'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}

