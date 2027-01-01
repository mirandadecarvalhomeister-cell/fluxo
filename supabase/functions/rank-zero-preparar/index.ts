// Prepara a área de testes do Stripe. Não age com chave real e pode ser repetida sem duplicar nada.
import Stripe from 'npm:stripe@23.4.0';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { config, prepare } from '../_shared/apoio.js';

Deno.serve(async (request) => {
  if (request.method !== 'POST') return Response.json({ error: 'Método não permitido.' }, { status: 405 });
  const cfg = config((name: string) => Deno.env.get(name));
  const key = !cfg.key ? 'ausente' : cfg.live ? 'real' : cfg.ready ? 'teste' : 'desconhecida';
  if (key !== 'teste') return Response.json({ ready: false, key });
  const url = Deno.env.get('SUPABASE_URL')!;
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const db = async (name: string, args: Record<string, unknown>) => {
    const { data, error } = await admin.rpc(name, args);
    if (error) throw error;
    return data;
  };
  try {
    return Response.json(await prepare({ stripe: new Stripe(cfg.key), db, cfg, hook: `${url}/functions/v1/rank-zero-stripe` }));
  } catch (error) {
    console.error(error);
    return Response.json({ ready: false, key, error: (error as { code?: string; type?: string }).code || (error as { type?: string }).type || 'erro' }, { status: 500 });
  }
});
