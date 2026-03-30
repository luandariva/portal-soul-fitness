import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth'
import { BRAND_NAME } from '../branding'

function KpiCard({ label, value, sub, accent }) {
  return (
    <div className="card-kinetic">
      <p className="label-sm" style={{ marginBottom: 10 }}>{label}</p>
      <p className="metric-value" style={{ fontSize: 30, fontWeight: 600, color: accent || 'var(--on-surface)', lineHeight: 1.1 }}>
        {value}
      </p>
      {sub && <p style={{ fontSize: 12, color: 'var(--on-surface-variant)', marginTop: 8 }}>{sub}</p>}
    </div>
  )
}

function toPct(value) {
  const num = Number(value || 0)
  return `${num.toFixed(1)}%`
}

function levelFromScore(score) {
  if (score >= 70) return 'alto'
  if (score >= 40) return 'medio'
  return 'baixo'
}

function calcRiskScore(lastAt, activities7d) {
  if (!lastAt) return 95
  const now = Date.now()
  const ts = new Date(lastAt).getTime()
  const daysWithout = Math.floor((now - ts) / (1000 * 60 * 60 * 24))
  let score = 0
  if (daysWithout <= 3) score = 15
  else if (daysWithout <= 7) score = 35
  else if (daysWithout <= 14) score = 55
  else if (daysWithout <= 21) score = 75
  else score = 90
  if (activities7d >= 6) score -= 25
  else if (activities7d >= 3) score -= 10
  else if (activities7d <= 1) score += 10
  return Math.max(0, Math.min(99, score))
}

function dateKeyFromRow(row) {
  const keys = ['data_hora', 'created_at', 'data_ref', 'data', 'concluido_em']
  return keys.find((k) => row && row[k])
}

function isMissingRelationError(error) {
  const msg = String(error?.message || '').toLowerCase()
  return msg.includes('does not exist') || msg.includes('relation') || msg.includes('schema cache')
}

export default function Dashboard() {
  const { profile } = useAuth()
  const [periodDays, setPeriodDays] = useState(30)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [source, setSource] = useState('rpc')

  useEffect(() => {
    let mounted = true

    async function loadRanking() {
      const { data: ranking, error } = await supabase
        .rpc('rpc_gamificacao_leaderboard', { p_limit: 5 })
        .select()
      if (error) {
        if (isMissingRelationError(error)) return []
        throw error
      }
      return ranking || []
    }

    async function loadFallback() {
      async function optionalQuery(run) {
        const { data, error } = await run()
        if (error && !isMissingRelationError(error)) throw error
        return data || []
      }

      const sinceIso = new Date(Date.now() - (periodDays * 24 * 60 * 60 * 1000)).toISOString()
      const last7Days = Date.now() - (7 * 24 * 60 * 60 * 1000)

      const [
        { data: usuarios, error: uErr },
        treinosPlano,
        treinosRealizados,
        desafios,
        concl,
        personais,
        refeicoes,
      ] = await Promise.all([
        supabase.from('usuarios').select('id, objetivo'),
        optionalQuery(() => supabase.from('treinos_plano').select('id, tipo, personal_id')),
        optionalQuery(() => supabase.from('treinos_realizados').select('usuario_id, data_hora').gte('data_hora', sinceIso)),
        optionalQuery(() => supabase.from('desafios_semanais').select('id, ativo')),
        optionalQuery(() => supabase.from('desafios_semanais_conclusoes').select('usuario_id, concluido_em').gte('concluido_em', sinceIso)),
        optionalQuery(() => supabase.from('personais').select('id, nome')),
        optionalQuery(() => supabase.from('refeicoes').select('*')),
      ])

      if (uErr) throw new Error(uErr?.message || 'Erro ao carregar alunos')

      const users = usuarios || []
      const userTotal = users.length
      const refRows = refeicoes || []
      const refDateKey = dateKeyFromRow(refRows[0]) || null
      const refInPeriod = refDateKey
        ? refRows.filter((r) => r?.[refDateKey] && new Date(r[refDateKey]).getTime() >= new Date(sinceIso).getTime())
        : []

      const byUser = new Map(users.map((u) => [u.id, { lastAt: null, activities7d: 0 }]))
      function absorb(list, userField, dateField) {
        ;(list || []).forEach((row) => {
          const uid = row?.[userField]
          const raw = row?.[dateField]
          if (!uid || !raw || !byUser.has(uid)) return
          const ts = new Date(raw).getTime()
          if (Number.isNaN(ts)) return
          const curr = byUser.get(uid)
          if (!curr.lastAt || ts > new Date(curr.lastAt).getTime()) curr.lastAt = new Date(ts).toISOString()
          if (ts >= last7Days) curr.activities7d += 1
        })
      }
      absorb(treinosRealizados, 'usuario_id', 'data_hora')
      absorb(concl, 'usuario_id', 'concluido_em')
      if (refDateKey) absorb(refRows, 'usuario_id', refDateKey)

      let riscoAlto = 0
      let riscoMedio = 0
      let riscoBaixo = 0
      let semAtividade = 0
      let ativos7d = 0
      byUser.forEach((v) => {
        const score = calcRiskScore(v.lastAt, v.activities7d)
        const level = levelFromScore(score)
        if (!v.lastAt) semAtividade += 1
        if (v.activities7d > 0) ativos7d += 1
        if (level === 'alto') riscoAlto += 1
        else if (level === 'medio') riscoMedio += 1
        else riscoBaixo += 1
      })

      const desafiosParticipantes = new Set((concl || []).map((x) => x.usuario_id).filter(Boolean)).size
      const refeicaoParticipantes = new Set(refInPeriod.map((x) => x.usuario_id).filter(Boolean)).size
      const byTipoMap = new Map()
      ;(treinosPlano || []).forEach((row) => {
        const tipo = row?.tipo || 'nao_informado'
        byTipoMap.set(tipo, (byTipoMap.get(tipo) || 0) + 1)
      })
      const byPersonalMap = new Map()
      ;(treinosPlano || []).forEach((row) => {
        const id = row?.personal_id || 'sem_personal'
        byPersonalMap.set(id, (byPersonalMap.get(id) || 0) + 1)
      })
      const personalById = Object.fromEntries((personais || []).map((p) => [p.id, p.nome]))
      const objetivosMap = new Map()
      users.forEach((u) => {
        const objetivo = u?.objetivo || 'nao_informado'
        objetivosMap.set(objetivo, (objetivosMap.get(objetivo) || 0) + 1)
      })

      return {
        period_days: periodDays,
        alunos: {
          total: userTotal,
          ativos_7d: ativos7d,
          ativos_7d_percentual: userTotal ? (ativos7d / userTotal) * 100 : 0,
        },
        risco_cancelamento: {
          alto: riscoAlto,
          medio: riscoMedio,
          baixo: riscoBaixo,
          sem_atividade: semAtividade,
        },
        desafios: {
          ativos: (desafios || []).filter((d) => d.ativo).length,
          participantes_periodo: desafiosParticipantes,
          percentual_participacao: userTotal ? (desafiosParticipantes / userTotal) * 100 : 0,
        },
        refeicoes: {
          participantes_periodo: refeicaoParticipantes,
          percentual_registro: userTotal ? (refeicaoParticipantes / userTotal) * 100 : 0,
        },
        treinos: {
          prescritos_periodo: (treinosPlano || []).length,
          realizados_periodo: (treinosRealizados || []).length,
          adesao_percentual: (treinosPlano || []).length
            ? ((treinosRealizados || []).length / (treinosPlano || []).length) * 100
            : 0,
          por_tipo: Array.from(byTipoMap.entries()).map(([tipo, prescritos]) => ({ tipo, prescritos })),
          por_personal: Array.from(byPersonalMap.entries())
            .map(([id, prescritos]) => ({
              personal_id: id === 'sem_personal' ? null : id,
              personal_nome: id === 'sem_personal' ? 'Sem personal' : (personalById[id] || 'Personal'),
              prescritos,
            }))
            .sort((a, b) => b.prescritos - a.prescritos),
        },
        objetivos: Array.from(objetivosMap.entries()).map(([objetivo, total]) => ({ objetivo, total })),
        gamificacao: {
          ranking_top5: await loadRanking(),
        },
      }
    }

    async function load() {
      setLoading(true)
      setLoadError('')
      try {
        const [{ data: rpcData, error: rpcError }, rankingTop5] = await Promise.all([
          supabase.rpc('rpc_dashboard_exec_summary', { p_days: periodDays }),
          loadRanking(),
        ])
        if (rpcError) throw rpcError
        if (mounted) {
          setData({
            ...(rpcData || {}),
            gamificacao: { ranking_top5: rankingTop5 || [] },
          })
          setSource('rpc')
        }
      } catch {
        try {
          const fallbackData = await loadFallback()
          if (mounted) {
            setData(fallbackData)
            setSource('fallback')
          }
        } catch (fallbackError) {
          if (mounted) setLoadError(fallbackError?.message || 'Erro ao carregar dashboard executivo.')
        }
      } finally {
        if (mounted) setLoading(false)
      }
    }
    load()
    return () => { mounted = false }
  }, [periodDays])

  const topPersonais = useMemo(
    () => (data?.treinos?.por_personal || []).slice(0, 6),
    [data],
  )
  const topTipos = useMemo(
    () => (data?.treinos?.por_tipo || []).slice(0, 4),
    [data],
  )
  const topObjetivos = useMemo(
    () => (data?.objetivos || []).sort((a, b) => b.total - a.total).slice(0, 5),
    [data],
  )
  const rankingTop5 = useMemo(
    () => data?.gamificacao?.ranking_top5 || [],
    [data],
  )

  const hora = new Date().getHours()
  const saudacao = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite'

  return (
    <div style={{ padding: '32px 36px 48px' }}>
      <div className="anim" style={{ marginBottom: 24, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 20, flexWrap: 'wrap' }}>
        <div>
          <p style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>{saudacao},</p>
          <h1 className="headline-lg" style={{ fontSize: 28, color: 'var(--color-primary)' }}>
            {profile?.nome || BRAND_NAME}
          </h1>
          <p style={{ marginTop: 6, fontSize: 12, color: 'var(--on-surface-variant)' }}>
            Dashboard executivo ({source === 'rpc' ? 'camada SQL consolidada' : 'fallback local'})
          </p>
        </div>
        <select className="input" value={periodDays} onChange={(e) => setPeriodDays(Number(e.target.value))} style={{ width: 200, minWidth: 180 }}>
          <option value={7}>Período: 7 dias</option>
          <option value={30}>Período: 30 dias</option>
          <option value={90}>Período: 90 dias</option>
        </select>
      </div>

      {loadError && (
        <div style={{
          marginBottom: 18,
          background: 'rgba(198, 40, 40, 0.08)',
          borderRadius: 14,
          padding: '12px 14px',
          color: 'var(--state-danger)',
          fontSize: 12.5,
          fontWeight: 600,
        }}>
          {loadError}
        </div>
      )}

      <div className="anim-2" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 16, marginBottom: 24 }}>
        <KpiCard label="Alunos na base" value={loading ? '—' : data?.alunos?.total || 0} sub="total de cadastrados" accent="var(--color-secondary)" />
        <KpiCard label="Ativos em 7 dias" value={loading ? '—' : data?.alunos?.ativos_7d || 0} sub={loading ? '' : toPct(data?.alunos?.ativos_7d_percentual)} />
        <KpiCard label="Aderência desafios" value={loading ? '—' : toPct(data?.desafios?.percentual_participacao)} sub={`${data?.desafios?.participantes_periodo || 0} participantes`} accent="var(--state-positive)" />
        <KpiCard label="Registro refeições" value={loading ? '—' : toPct(data?.refeicoes?.percentual_registro)} sub={`${data?.refeicoes?.participantes_periodo || 0} alunos`} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 22 }}>
        <div className="card-kinetic" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{
            padding: '18px 22px',
            background: 'var(--surface-container)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}>
            <p style={{ fontWeight: 600, fontSize: 14, color: 'var(--color-primary)' }}>Risco de cancelamento</p>
            <a href="/risco-cancelamento" style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-secondary)' }}>Abrir página →</a>
          </div>
          <div style={{ padding: '18px 22px 22px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
              <div style={{ background: 'rgba(198, 40, 40, 0.08)', borderRadius: 14, padding: 14 }}>
                <p className="label-sm" style={{ marginBottom: 6 }}>Alto</p>
                <p className="metric-value" style={{ fontSize: 26, fontWeight: 600, color: 'var(--state-danger)' }}>{loading ? '—' : data?.risco_cancelamento?.alto || 0}</p>
              </div>
              <div style={{ background: 'rgba(230, 81, 0, 0.1)', borderRadius: 14, padding: 14 }}>
                <p className="label-sm" style={{ marginBottom: 6 }}>Médio</p>
                <p className="metric-value" style={{ fontSize: 26, fontWeight: 600, color: 'var(--state-warning)' }}>{loading ? '—' : data?.risco_cancelamento?.medio || 0}</p>
              </div>
              <div style={{ background: 'rgba(0, 6, 102, 0.06)', borderRadius: 14, padding: 14 }}>
                <p className="label-sm" style={{ marginBottom: 6 }}>Baixo</p>
                <p className="metric-value" style={{ fontSize: 26, fontWeight: 600, color: 'var(--color-primary)' }}>{loading ? '—' : data?.risco_cancelamento?.baixo || 0}</p>
              </div>
              <div style={{ background: 'var(--surface-container-low)', borderRadius: 14, padding: 14 }}>
                <p className="label-sm" style={{ marginBottom: 6 }}>Sem atividade</p>
                <p className="metric-value" style={{ fontSize: 26, fontWeight: 600, color: 'var(--on-surface)' }}>{loading ? '—' : data?.risco_cancelamento?.sem_atividade || 0}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="card-kinetic" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{
            padding: '18px 22px',
            background: 'var(--surface-container)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}>
            <p style={{ fontWeight: 600, fontSize: 14, color: 'var(--color-primary)' }}>Adesão de treinos</p>
            <span className="label-sm">por período</span>
          </div>
          <div style={{ padding: '18px 22px 22px' }}>
            <p style={{ fontSize: 13, marginBottom: 16, color: 'var(--on-surface)' }}>
              Prescritos: <strong className="metric-value">{loading ? '—' : data?.treinos?.prescritos_periodo || 0}</strong>{' · '}
              Realizados: <strong className="metric-value">{loading ? '—' : data?.treinos?.realizados_periodo || 0}</strong>{' · '}
              Adesão: <strong className="metric-value" style={{ color: 'var(--color-secondary)' }}>{loading ? '—' : toPct(data?.treinos?.adesao_percentual)}</strong>
            </p>
            <div style={{ marginTop: 8 }}>
              <p className="label-sm" style={{ marginBottom: 10 }}>Por tipo</p>
              {topTipos.length === 0 && <p style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>Sem dados.</p>}
              {topTipos.map((row, i) => (
                <div
                  key={`${row.tipo}-${i}`}
                  style={{
                    padding: '10px 0',
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 12,
                    boxShadow: i === 0 ? undefined : '0 -1px 0 rgba(0,6,102,0.05)',
                  }}
                >
                  <span style={{ fontSize: 13 }}>{row.tipo}</span>
                  <span className="metric-value" style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>{row.prescritos}</span>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 24 }}>
              <p className="label-sm" style={{ marginBottom: 10 }}>Por personal</p>
              {topPersonais.length === 0 && <p style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>Sem dados.</p>}
              {topPersonais.map((row, i) => (
                <div
                  key={`${row.personal_id || 'sp'}-${i}`}
                  style={{
                    padding: '10px 0',
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 12,
                    boxShadow: i === 0 ? undefined : '0 -1px 0 rgba(0,6,102,0.05)',
                  }}
                >
                  <span style={{ fontSize: 13 }}>{row.personal_nome}</span>
                  <span style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>{row.prescritos} prescrições</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 22, marginTop: 22 }}>
        <div className="card-kinetic" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '18px 22px', background: 'var(--surface-container)' }}>
            <p style={{ fontWeight: 600, fontSize: 14, color: 'var(--color-primary)' }}>Desafios</p>
          </div>
          <div style={{ padding: '18px 22px' }}>
            <p style={{ fontSize: 13, marginBottom: 10 }}>
              Desafios ativos: <strong className="metric-value">{loading ? '—' : data?.desafios?.ativos || 0}</strong>
            </p>
            <p style={{ fontSize: 13 }}>
              Participação no período:{' '}
              <strong className="metric-value" style={{ color: 'var(--state-positive)' }}>
                {loading ? '—' : toPct(data?.desafios?.percentual_participacao)}
              </strong>
            </p>
          </div>
        </div>

        <div className="card-kinetic" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '18px 22px', background: 'var(--surface-container)' }}>
            <p style={{ fontWeight: 600, fontSize: 14, color: 'var(--color-primary)' }}>Ranking da gamificação</p>
          </div>
          <div style={{ padding: '14px 22px 22px' }}>
            {rankingTop5.length === 0 && <p style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>Sem dados de ranking.</p>}
            {rankingTop5.map((row, i) => (
              <div key={row.usuario_id || i} style={{ padding: '10px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, boxShadow: i === 0 ? undefined : '0 -1px 0 rgba(0,6,102,0.05)' }}>
                <span style={{ fontSize: 13 }}>
                  {i + 1}. {row.display_label || 'Aluno'}
                </span>
                <span className="metric-value" style={{ fontSize: 12, color: 'var(--color-secondary)', fontWeight: 600 }}>{row.pontos || 0} pts</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card-kinetic" style={{ padding: 0, overflow: 'hidden', marginTop: 22 }}>
        <div style={{ padding: '18px 22px', background: 'var(--surface-container)' }}>
          <p style={{ fontWeight: 600, fontSize: 14, color: 'var(--color-primary)' }}>Outros insights</p>
        </div>
        <div style={{ padding: '14px 22px 22px' }}>
          <p className="label-sm" style={{ margin: '4px 0 12px' }}>Objetivos mais comuns</p>
          {topObjetivos.length === 0 && <p style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>Sem dados de objetivo.</p>}
          {topObjetivos.map((item, i) => (
            <div key={`${item.objetivo}-${i}`} style={{ padding: '10px 0', display: 'flex', justifyContent: 'space-between', gap: 12, boxShadow: i === 0 ? undefined : '0 -1px 0 rgba(0,6,102,0.05)' }}>
              <span style={{ fontSize: 13 }}>{item.objetivo}</span>
              <span className="metric-value" style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>{item.total}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
