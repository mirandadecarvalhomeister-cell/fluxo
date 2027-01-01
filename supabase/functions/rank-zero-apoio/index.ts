import Stripe from 'npm:stripe@23.4.0';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { config, support } from '../_shared/apoio.js';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (request.method !== 'POST') return json({ error: 'Método não permitido.' }, 405);
  try {
    const cfg = config((name: string) => Deno.env.get(name));
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const db = async (name: string, args: Record<string, unknown>) => {
      const { data, error } = await admin.rpc(name, args);
      if (error) throw error;
      return data;
    };
    // Sem sessão, o token é a chave pública do site e nenhum usuário é encontrado.
    const jwt = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data } = await admin.auth.getUser(jwt);
    const { action } = await request.json().catch(() => ({}));
    const stripe = cfg.key ? new Stripe(cfg.key) : null;
    return json(await support({ stripe, db, cfg, user: data?.user || null, action, origin: request.headers.get('Origin') }));
  } catch (error) {
    console.error(error);
    return json({ error: 'Não foi possível abrir a assinatura. Tente de novo em instantes.' }, 400);
  }
});
