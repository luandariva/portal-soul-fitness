import { supabase } from './supabase'

const TABLE_CATEGORIAS_TREINO = 'categorias_treino'

function normalizeCategoria(row) {
  if (!row || typeof row !== 'object') return null
  const id = row.id ?? row.slug ?? row.codigo ?? row.key
  const label = row.label ?? row.nome ?? row.titulo ?? row.descricao
  if (!id || !label) return null
  return { id: String(id), label: String(label) }
}

export async function loadCategoriasTreino() {
  const { data, error } = await supabase
    .from(TABLE_CATEGORIAS_TREINO)
    .select('*')
    .order('label', { ascending: true })

  if (error) throw error
  const list = (data || []).map(normalizeCategoria).filter(Boolean)
  return list
}

export async function createCategoriaTreino({ id, label }) {
  const payload = { id: String(id).trim(), label: String(label).trim() }
  if (!payload.id || !payload.label) throw new Error('Categoria inválida.')

  const { data, error } = await supabase
    .from(TABLE_CATEGORIAS_TREINO)
    .insert(payload)
    .select('*')
    .maybeSingle()

  if (error) throw error
  return normalizeCategoria(data) || payload
}

export async function updateCategoriaTreino({ id, label }) {
  const payload = { label: String(label).trim() }
  if (!id || !payload.label) throw new Error('Categoria inválida.')

  const { data, error } = await supabase
    .from(TABLE_CATEGORIAS_TREINO)
    .update(payload)
    .eq('id', String(id))
    .select('*')
    .maybeSingle()

  if (error) throw error
  return normalizeCategoria(data) || { id: String(id), label: payload.label }
}

export async function deleteCategoriaTreino(id) {
  if (!id) throw new Error('Categoria inválida.')
  const { error } = await supabase.from(TABLE_CATEGORIAS_TREINO).delete().eq('id', String(id))
  if (error) throw error
  return true
}

