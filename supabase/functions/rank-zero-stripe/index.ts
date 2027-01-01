// Recebe os avisos do Stripe. Publicar com verify_jwt desligado: a assinatura do aviso é a autenticação.
import Stripe from 'npm:stripe@23.4.0';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { config, receive } from '../_shared/apoio.js';

Deno.serve(async (request) => {
  const cfg = config((name: string) => Deno.env.get(name));
  const secret = Deno.env.get('STRIPE_WEBHOOK_SECRET');
  if (!cfg.ready || !secret) return new Response('Não configurado', { status: 503 });
  const stripe = new Stripe(cfg.key);
  let event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      await request.text(), request.headers.get('stripe-signature') || '', secret);
  } catch {
    return new Response('Aviso inválido', { status: 400 });
  }
  try {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const db = async (name: string, args: Record<string, unknown>) => {
      const { data, error } = await admin.rpc(name, args);
      if (error) throw error;
      return data;
    };
    return new Response(await receive({ stripe, db, cfg, event }));
  } catch (error) {
    // O Stripe reenvia o aviso quando a resposta é um erro.
    console.error(error);
    return new Response('Erro ao processar', { status: 500 });
  }
});
