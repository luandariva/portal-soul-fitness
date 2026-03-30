import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth'

function weekRangeFromDate(value) {
  const base = value ? new Date(value) : new Date()
  const day = base.getDay()
  const mondayDiff = day === 0 ? -6 : 1 - day
  const monday = new Date(base)
  monday.setDate(base.getDate() + mondayDiff)
  monday.setHours(0, 0, 0, 0)
  const sunday = new Date(monday)
  sunday.setDate(monday.getDate() + 6)
  return {
    data_inicio: monday.toISOString().slice(0, 10),
    data_fim: sunday.toISOString().slice(0, 10),
  }
}

export default function Desafios() {
  const { profile } = useAuth()
  const [desafios, setDesafios] = useState([])
  const [conclusoes, setConclusoes] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({
    titulo: '',
    descricao: '',
    pontos: '30',
    ...weekRangeFromDate(),
  })

  async function load() {
    setLoading(true)
    const [{ data: dRows }, { data: cRows }] = await Promise.all([
      supabase
        .from('desafios_semanais')
        .select('*')
        .order('data_inicio', { ascending: false }),
      supabase
        .from('desafios_semanais_conclusoes')
        .select('id, desafio_id, usuario_id, concluido_em')
        .order('concluido_em', { ascending: false })
        .limit(200),
    ])
    setDesafios(dRows || [])
    setConclusoes(cRows || [])
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  const conclusoesPorDesafio = useMemo(() => {
    const map = {}
    conclusoes.forEach((c) => {
      map[c.desafio_id] = (map[c.desafio_id] || 0) + 1
    })
    return map
  }, [conclusoes])

  const totalAtivos = desafios.filter((d) => d.ativo).length
  const totalEncerrados = desafios.filter((d) => !d.ativo).length

  async function criarDesafio(e) {
    e.preventDefault()
    if (!form.titulo.trim()) {
      setMsg('Informe um titulo para o desafio.')
      return
    }
    if (!form.data_inicio || !form.data_fim) {
      setMsg('Defina o periodo de inicio e fim.')
      return
    }
    if (form.data_fim < form.data_inicio) {
      setMsg('A data final nao pode ser anterior a data inicial.')
      return
    }
    setSaving(true)
    setMsg('')
    const { error } = await supabase.from('desafios_semanais').insert({
      titulo: form.titulo.trim(),
      descricao: form.descricao.trim() || null,
      pontos: Number(form.pontos) || 10,
      data_inicio: form.data_inicio,
      data_fim: form.data_fim,
      ativo: true,
      criado_por: profile?.id || null,
    })
    if (error) {
      setMsg(error.message || 'Erro ao criar desafio.')
      setSaving(false)
      return
    }
    setSaving(false)
    setShowForm(false)
    setForm({ titulo: '', descricao: '', pontos: '30', ...weekRangeFromDate() })
    setMsg('Desafio criado com sucesso.')
    load()
  }

  async function alternarStatus(desafio) {
    const { error } = await supabase
      .from('desafios_semanais')
      .update({ ativo: !desafio.ativo })
      .eq('id', desafio.id)
    if (error) {
      setMsg(error.message || 'Nao foi possivel atualizar o desafio.')
      return
    }
    load()
  }

  return (
    <div style={{ flex: 1, overflowY: 'auto' }}>
      <div style={{ padding: '32px 36px' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 20 }}>
          <div>
            <h1 className="headline-lg" style={{ fontSize: 28, color: 'var(--color-primary)' }}>Desafios semanais</h1>
            <p style={{ fontSize: 13, color: 'var(--on-surface-variant)', marginTop: 4 }}>
              Publique desafios, pontue alunos e acompanhe conclusoes
            </p>
          </div>
          <button className="btn btn-primary" onClick={() => { setShowForm(true); setMsg('') }}>
            + Novo desafio
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 16, marginBottom: 22 }}>
          <div className="card-kinetic">
            <p className="label-sm" style={{ marginBottom: 8 }}>Desafios totais</p>
            <p className="metric-value" style={{ fontSize: 28, fontWeight: 600 }}>{desafios.length}</p>
          </div>
          <div className="card-kinetic">
            <p className="label-sm" style={{ marginBottom: 8 }}>Ativos</p>
            <p className="metric-value" style={{ fontSize: 28, fontWeight: 600, color: 'var(--color-secondary)' }}>{totalAtivos}</p>
          </div>
          <div className="card-kinetic">
            <p className="label-sm" style={{ marginBottom: 8 }}>Encerrados</p>
            <p className="metric-value" style={{ fontSize: 28, fontWeight: 600 }}>{totalEncerrados}</p>
          </div>
        </div>

        {msg && (
          <div style={{
            marginBottom: 14,
            background: msg.toLowerCase().includes('erro') ? 'rgba(198, 40, 40, 0.08)' : 'rgba(255, 109, 0, 0.08)',
            borderRadius: 14,
            padding: '12px 14px',
            color: msg.toLowerCase().includes('erro') ? 'var(--state-danger)' : 'var(--color-secondary)',
            fontSize: 12.5,
            fontWeight: 600,
          }}>
            {msg}
          </div>
        )}

        <div className="card-kinetic" style={{ padding: '12px 8px 20px' }}>
          <div className="table-wrap">
            <table className="table-kinetic">
              <thead>
                <tr>
                  <th>Desafio</th>
                  <th>Periodo</th>
                  <th>Pontos</th>
                  <th>Status</th>
                  <th>Conclusoes</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr><td colSpan={6} style={{ textAlign: 'center', padding: 28, color: 'var(--on-surface-variant)', background: 'transparent' }}>Carregando...</td></tr>
                )}
                {!loading && desafios.length === 0 && (
                  <tr><td colSpan={6} style={{ textAlign: 'center', padding: 28, color: 'var(--on-surface-variant)', background: 'transparent' }}>Nenhum desafio criado.</td></tr>
                )}
                {!loading && desafios.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <p style={{ fontWeight: 600 }}>{d.titulo}</p>
                      {d.descricao && <p style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>{d.descricao}</p>}
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--on-surface-variant)' }}>
                      {new Intl.DateTimeFormat('pt-BR').format(new Date(`${d.data_inicio}T00:00:00`))}
                      {' - '}
                      {new Intl.DateTimeFormat('pt-BR').format(new Date(`${d.data_fim}T00:00:00`))}
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--on-surface-variant)' }}>
                      {d.pontos} pts
                    </td>
                    <td>
                      {d.ativo ? <span className="tag tag-green">Ativo</span> : <span className="tag tag-muted">Encerrado</span>}
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--on-surface-variant)' }}>
                      {conclusoesPorDesafio[d.id] || 0}
                    </td>
                    <td>
                      <button className="btn btn-ghost" style={{ height: 30, fontSize: 12 }} onClick={() => alternarStatus(d)}>
                        {d.ativo ? 'Encerrar' : 'Reativar'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {showForm && (
        <div className="modal-overlay" onClick={() => { setShowForm(false); setMsg('') }}>
          <div className="modal-sheet" style={{ maxWidth: 620 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: '20px 24px', background: 'var(--surface-container)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <p style={{ fontWeight: 700, fontSize: 15, color: 'var(--color-primary)' }}>Criar desafio semanal</p>
              <button type="button" onClick={() => { setShowForm(false); setMsg('') }} style={{ color: 'var(--on-surface-variant)', fontSize: 18 }}>✕</button>
            </div>
            <form onSubmit={criarDesafio} style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="field">
                <label>Titulo *</label>
                <input className="input" value={form.titulo} onChange={(e) => setForm((f) => ({ ...f, titulo: e.target.value }))} placeholder="Ex: Corrida de rua 5km" required />
              </div>
              <div className="field">
                <label>Descricao</label>
                <textarea className="input" value={form.descricao} onChange={(e) => setForm((f) => ({ ...f, descricao: e.target.value }))} placeholder="Regras e orientacoes" style={{ minHeight: 90, resize: 'vertical' }} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
                <div className="field">
                  <label>Data inicio *</label>
                  <input className="input" type="date" value={form.data_inicio} onChange={(e) => setForm((f) => ({ ...f, data_inicio: e.target.value }))} required />
                </div>
                <div className="field">
                  <label>Data fim *</label>
                  <input className="input" type="date" value={form.data_fim} onChange={(e) => setForm((f) => ({ ...f, data_fim: e.target.value }))} required />
                </div>
                <div className="field">
                  <label>Pontos *</label>
                  <input className="input" type="number" min="1" step="1" value={form.pontos} onChange={(e) => setForm((f) => ({ ...f, pontos: e.target.value }))} required />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 4 }}>
                <button type="button" className="btn btn-ghost" onClick={() => { setShowForm(false); setMsg('') }}>Cancelar</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Salvando...' : 'Criar desafio'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
