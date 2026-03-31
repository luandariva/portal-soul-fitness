import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

function requireAnyEnv(names: string[]): string {
  for (const name of names) {
    const value = Deno.env.get(name)
    if (value) return value
  }
  throw new Error(`Missing environment variable: ${names.join(' | ')}`)
}

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  }
}

function bearerToken(req: Request): string | null {
  const auth = req.headers.get('authorization') ?? req.headers.get('Authorization')
  if (!auth) return null
  const [type, token] = auth.split(' ')
  if (!token || type?.toLowerCase() !== 'bearer') return null
  return token
}

serve(async (req) => {
  const headers = { ...corsHeaders(), 'Content-Type': 'application/json' }
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers })

  try {
    if (req.method !== 'POST') {
      return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers })
    }

    const supabaseUrl = requireAnyEnv(['SUPABASE_URL', 'PROJECT_URL'])
    const anonKey = requireAnyEnv(['SUPABASE_ANON_KEY', 'ANON_KEY'])
    const serviceRoleKey = requireAnyEnv(['SERVICE_ROLE_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SERVICE_ROLE'])
    const token = bearerToken(req)
    if (!token) {
      return new Response(JSON.stringify({ error: 'Nao autenticado' }), { status: 401, headers })
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { autoRefreshToken: false, persistSession: false },
    })

    const { data: authData, error: authErr } = await admin.auth.getUser(token)
    if (authErr || !authData?.user?.id) {
      return new Response(JSON.stringify({ error: 'Token invalido' }), { status: 401, headers })
    }
    const actorAuthUserId = authData.user.id

    const { data: actorProfile } = await userClient
      .from('personais')
      .select('id, role, deleted_at, ativo')
      .eq('auth_user_id', actorAuthUserId)
      .maybeSingle()

    const actorActive = Boolean(actorProfile) &&
      String(actorProfile?.role ?? '') === 'gestor' &&
      (actorProfile?.deleted_at == null) &&
      (actorProfile?.ativo !== false)

    if (!actorActive) {
      return new Response(
        JSON.stringify({
          error: 'Sem permissao para gerenciar equipe',
          detail: 'Somente gestores ativos podem arquivar personais.',
        }),
        { status: 403, headers },
      )
    }

    const body = await req.json().catch(() => ({}))
    const personalId = String(body?.personal_id ?? '').trim()
    if (!personalId) {
      return new Response(JSON.stringify({ error: 'Dados invalidos' }), { status: 400, headers })
    }
    if (personalId === String(actorProfile?.id)) {
      return new Response(JSON.stringify({ error: 'Voce nao pode arquivar a si mesmo' }), { status: 409, headers })
    }

    const { data: target, error: targetErr } = await admin
      .from('personais')
      .select('id, email, auth_user_id, deleted_at, ativo')
      .eq('id', personalId)
      .maybeSingle()

    if (targetErr || !target) {
      return new Response(JSON.stringify({ error: 'Personal nao encontrado' }), { status: 404, headers })
    }
    if (target.deleted_at != null || target.ativo === false) {
      return new Response(JSON.stringify({ error: 'Personal ja esta arquivado' }), { status: 409, headers })
    }

    const { error: updErr } = await admin
      .from('personais')
      .update({
        deleted_at: new Date().toISOString(),
        deleted_by: actorProfile?.id ?? null,
        ativo: false,
        auth_user_id: null,
        must_change_password: true,
      })
      .eq('id', personalId)

    if (updErr) {
      return new Response(JSON.stringify({ error: updErr.message || 'Falha ao arquivar personal' }), { status: 400, headers })
    }

    console.log(JSON.stringify({
      event: 'staff_archived',
      actor_auth_user_id: actorAuthUserId,
      actor_personal_id: actorProfile?.id,
      personal_id: personalId,
      personal_email: target.email,
    }))

    return new Response(JSON.stringify({ ok: true, personal_id: personalId }), { status: 200, headers })
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err?.message ?? 'Erro inesperado' }), { status: 500, headers })
  }
})

