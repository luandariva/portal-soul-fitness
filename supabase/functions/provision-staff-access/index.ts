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

async function findAuthUserIdByEmail(admin: any, email: string): Promise<string | null> {
  // Supabase Admin API não tem "getUserByEmail" direto.
  // Fazemos paginação em listUsers e procuramos pelo e-mail.
  const target = email.trim().toLowerCase()
  const perPage = 200
  for (let page = 1; page <= 10; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage })
    if (error) throw error
    const users = data?.users ?? []
    const found = users.find((u: any) => String(u?.email ?? '').trim().toLowerCase() === target)
    if (found?.id) return String(found.id)
    if (users.length < perPage) return null
  }
  return null
}

serve(async (req) => {
  const headers = { ...corsHeaders(), 'Content-Type': 'application/json' }
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers })

  try {
    if (req.method !== 'POST') {
      return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers })
    }

    // Observação: o Supabase bloqueia `supabase secrets set` para nomes que comecem com `SUPABASE_`.
    // `SUPABASE_URL` e `SUPABASE_ANON_KEY` geralmente já existem no runtime; para o service role use `SERVICE_ROLE_KEY`.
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
          error: 'Sem permissao para gerenciar equipe',
          detail: 'Somente gestores podem criar acesso para personais.',
        }),
        { status: 403, headers },
      )
    }

    const body = await req.json().catch(() => ({}))
    const nome = String(body?.nome ?? '').trim()
    const email = String(body?.email ?? '').trim().toLowerCase()
    const role = String(body?.role ?? 'personal').trim() === 'gestor' ? 'gestor' : 'personal'

    if (!nome || !email || !email.includes('@')) {
      return new Response(JSON.stringify({ error: 'Dados invalidos' }), { status: 400, headers })
    }

    // Ensure the personal row exists (by email) and is not yet linked.
    const { data: existing, error: existingErr } = await admin
      .from('personais')
      .select('id, email, auth_user_id')
      .eq('email', email)
      .maybeSingle()

    if (existingErr) {
      return new Response(JSON.stringify({ error: `Falha ao consultar personal: ${existingErr.message}` }), { status: 500, headers })
    }

    const mustChangePassword = role === 'personal'
    const provisionedAt = new Date().toISOString()

    let personalId: string
    if (!existing) {
      const { data: createdPersonal, error: createPersonalErr } = await admin
        .from('personais')
        .insert({
          nome,
          email,
          role,
          must_change_password: mustChangePassword,
          password_provisioned_at: provisionedAt,
        })
        .select('id')
        .single()
      if (createPersonalErr || !createdPersonal?.id) {
        return new Response(JSON.stringify({ error: createPersonalErr?.message ?? 'Falha ao criar personal' }), { status: 400, headers })
      }
      personalId = createdPersonal.id
    } else {
      personalId = existing.id
      if (existing.auth_user_id) {
        return new Response(JSON.stringify({ error: 'Personal ja possui acesso provisionado' }), { status: 409, headers })
      }
      // Keep data fresh in case the record existed with placeholder values.
      await admin.from('personais').update({
        nome,
        role,
        must_change_password: mustChangePassword,
        password_provisioned_at: provisionedAt,
      }).eq('id', personalId)
    }

    const temporaryPassword = generateTemporaryPassword()
    let authUserId: string | null = null
    const { data: createdAuth, error: createAuthErr } = await admin.auth.admin.createUser({
      email,
      password: temporaryPassword,
      email_confirm: true,
      user_metadata: nome ? { display_name: nome } : undefined,
    })

    if (!createAuthErr && createdAuth?.user?.id) {
      authUserId = String(createdAuth.user.id)
    } else {
      const msg = String(createAuthErr?.message ?? '')
      const alreadyRegistered =
        msg.toLowerCase().includes('already been registered') ||
        msg.toLowerCase().includes('already registered') ||
        msg.toLowerCase().includes('user already exists') ||
        msg.toLowerCase().includes('email already') ||
        msg.toLowerCase().includes('already in use')

      if (!alreadyRegistered) {
        return new Response(
          JSON.stringify({ error: createAuthErr?.message ?? 'Falha ao criar usuario de autenticacao' }),
          { status: 400, headers },
        )
      }

      // Reaproveita usuário existente: localiza por e-mail, reseta senha e segue com o vínculo.
      const existingAuthUserId = await findAuthUserIdByEmail(admin, email)
      if (!existingAuthUserId) {
        return new Response(
          JSON.stringify({ error: 'Usuario ja existe no Auth, mas nao foi possivel localizar pelo e-mail' }),
          { status: 409, headers },
        )
      }
      const { error: updErr } = await admin.auth.admin.updateUserById(existingAuthUserId, {
        password: temporaryPassword,
        user_metadata: nome ? { display_name: nome } : undefined,
      })
      if (updErr) {
        return new Response(
          JSON.stringify({ error: updErr.message || 'Falha ao atualizar senha do usuario existente' }),
          { status: 400, headers },
        )
      }
      authUserId = existingAuthUserId
    }

    if (!authUserId) {
      return new Response(JSON.stringify({ error: 'Falha ao obter auth_user_id' }), { status: 500, headers })
    }
    const { error: linkErr } = await admin
      .from('personais')
      .update({ auth_user_id: authUserId })
      .eq('id', personalId)

    if (linkErr) {
      await admin.auth.admin.deleteUser(authUserId)
      return new Response(JSON.stringify({ error: `Falha ao vincular personal: ${linkErr.message}` }), { status: 500, headers })
    }

    console.log(JSON.stringify({
      event: 'staff_access_provisioned',
      actor_auth_user_id: actorId,
      personal_id: personalId,
      personal_email: email,
      role,
    }))

    return new Response(JSON.stringify({
      ok: true,
      personal_id: personalId,
      auth_user_id: authUserId,
      senha_temporaria: temporaryPassword,
    }), { status: 200, headers })
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err?.message ?? 'Erro inesperado' }), { status: 500, headers })
  }
})

