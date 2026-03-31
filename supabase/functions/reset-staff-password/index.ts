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

function generateTemporaryPassword(length = 14): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%'
  const bytes = new Uint8Array(length)
  crypto.getRandomValues(bytes)
  let out = ''
  for (let i = 0; i < length; i += 1) out += chars[bytes[i] % chars.length]
  return `${out}Aa1!`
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
    const actorId = authData.user.id

    const { data: actorProfile } = await userClient
      .from('personais')
      .select('id, role')
      .eq('auth_user_id', actorId)
      .maybeSingle()

    if (!actorProfile || String(actorProfile.role ?? '') !== 'gestor') {
      return new Response(
        JSON.stringify({
          error: 'Sem permissao para resetar senha',
          detail: 'Somente gestores podem resetar senha de personais.',
        }),
        { status: 403, headers },
      )
    }

    const body = await req.json().catch(() => ({}))
    const personalId = String(body?.personal_id ?? '').trim()
    if (!personalId) {
      return new Response(JSON.stringify({ error: 'Dados invalidos' }), { status: 400, headers })
    }

    const { data: personal, error: personalErr } = await admin
      .from('personais')
      .select('id, email, auth_user_id, role')
      .eq('id', personalId)
      .maybeSingle()

    if (personalErr || !personal) {
      return new Response(JSON.stringify({ error: 'Personal nao encontrado' }), { status: 404, headers })
    }
    if (!personal.auth_user_id) {
      return new Response(JSON.stringify({ error: 'Personal sem login provisionado' }), { status: 409, headers })
    }

    const temporaryPassword = generateTemporaryPassword()
    const { error: updateErr } = await admin.auth.admin.updateUserById(String(personal.auth_user_id), {
      password: temporaryPassword,
    })
    if (updateErr) {
      return new Response(JSON.stringify({ error: updateErr.message || 'Falha ao atualizar senha' }), { status: 400, headers })
    }

    if (String(personal.role ?? '') === 'personal') {
      await admin
        .from('personais')
        .update({ must_change_password: true })
        .eq('id', personalId)
    }

    console.log(JSON.stringify({
      event: 'staff_password_reset',
      actor_auth_user_id: actorId,
      personal_id: personalId,
      personal_email: personal.email,
    }))

    return new Response(JSON.stringify({
      ok: true,
      personal_id: personalId,
      senha_temporaria: temporaryPassword,
    }), { status: 200, headers })
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err?.message ?? 'Erro inesperado' }), { status: 500, headers })
  }
})

