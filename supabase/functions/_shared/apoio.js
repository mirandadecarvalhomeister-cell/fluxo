// Regras da assinatura de apoio, sem dependências, para rodar no Deno e nos testes do Node.
export const kind = 'rank-zero-apoio';
const over = ['canceled', 'incomplete_expired'];

export function config(env) {
  const key = env('STRIPE_SECRET_KEY') || '';
  const live = /^(sk|rk)_live_/.test(key);
  const known = live || /^(sk|rk)_test_/.test(key);
  return {
    key,
    live,
    site: (env('SITE_URL') || 'https://vibefluxo.com').replace(/\/+$/, ''),
    // Uma chave real só funciona com a liberação explícita.
    ready: Boolean(known && (!live || env('RANK_ZERO_APOIO_LIVE') === 'true')),
  };
}

// O preço das novas assinaturas é o que tiver esta chave de consulta no Stripe.
const offer = async stripe => (await stripe.prices.list({ lookup_keys: [kind], active: true, limit: 1 })).data[0];

// A configuração do portal criada para o apoio; sem ela, vale a padrão da conta.
const menu = async stripe =>
  (await stripe.billingPortal.configurations.list({ active: true, limit: 100 })).data.find(c => c.metadata?.kind === kind);

// Cria na área de testes o que ainda não existir: plano, portal e webhook. Repetir não duplica.
export async function prepare({ stripe, db, cfg, hook }) {
  if (!cfg.ready || cfg.live) return { ready: false };
  const made = [];
  if (!(await offer(stripe))) {
    await stripe.prices.create({
      currency: 'brl', unit_amount: 1990, recurring: { interval: 'month' }, lookup_key: kind,
      product_data: { name: 'Apoiador de Rank Zero' },
    });
    made.push('plano');
  }
  if (!(await menu(stripe))) {
    await stripe.billingPortal.configurations.create({
      metadata: { kind },
      features: {
        invoice_history: { enabled: true },
        payment_method_update: { enabled: true },
        subscription_cancel: { enabled: true, mode: 'at_period_end' },
      },
    });
    made.push('portal');
  }
  const { data: hooks } = await stripe.webhookEndpoints.list({ limit: 100 });
  const mine = hooks.filter(h => h.url === hook);
  const saved = await db('rank_zero_stripe_secret', { p_livemode: false, p_secret: null });
  if (!mine.length || !saved) {
    // O segredo só aparece na criação; sem ele guardado, o webhook antigo não serve mais.
    for (const h of mine) await stripe.webhookEndpoints.del(h.id);
    const fresh = await stripe.webhookEndpoints.create({
      url: hook,
      enabled_events: [
        'customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted',
        'invoice.paid', 'invoice.upcoming',
      ],
    });
    await db('rank_zero_stripe_secret', { p_livemode: false, p_secret: fresh.secret });
    made.push('webhook');
  }
  return { ready: true, made };
}

// Volta para o mesmo endereço, com ou sem www: a sessão do navegador não passa de um para o outro.
const home = (site, origin) =>
  [site, site.replace('://', '://www.')].includes(origin) ? origin : site;

export async function support({ stripe, db, cfg, user, action, origin }) {
  const row = cfg.ready && user
    ? await db('rank_zero_support_read', { p_player: user.id, p_livemode: cfg.live })
    : {};
  // No modo de teste qualquer cartão fictício "paga", então só as contas listadas participam.
  const open = cfg.ready && (cfg.live || row.tester === true);
  if (action === 'status') {
    if (!open) return { available: false };
    const price = await offer(stripe);
    const { customer, tester, ...mine } = row;
    return { available: Boolean(price), test: !cfg.live, amount: price?.unit_amount, manage: Boolean(customer), ...mine };
  }
  if (!open || !user) throw Error('Assinaturas indisponíveis no momento.');

  const page = `${home(cfg.site, origin)}/`, hash = '#jogos/rank-zero/apoio';
  const portal = async customer => {
    const configuration = (await menu(stripe))?.id;
    const made = await stripe.billingPortal.sessions.create({
      customer, return_url: page + hash, ...(configuration && { configuration }),
    });
    return { url: made.url };
  };
  let { customer } = row;
  if (action === 'portal') {
    if (!customer) throw Error('Nenhuma assinatura encontrada nesta conta.');
    return portal(customer);
  }
  if (action !== 'checkout') throw Error('Ação inválida.');

  const price = await offer(stripe);
  if (!price) throw Error('Preço não cadastrado no Stripe.');

  if (!customer) {
    const made = await stripe.customers.create(
      { email: user.email, metadata: { player_id: user.id } },
      { idempotencyKey: `${kind}-${user.id}` },
    );
    customer = await db('rank_zero_support_customer', { p_player: user.id, p_livemode: cfg.live, p_customer: made.id });
  }
  // Consulta o Stripe, e não o banco, para não assinar duas vezes antes de o aviso chegar.
  const { data: subs } = await stripe.subscriptions.list({ customer, status: 'all', limit: 100 });
  if (subs.some(s => s.metadata?.kind === kind && s.status !== 'incomplete' && !over.includes(s.status))) return portal(customer);
  // Um boleto não pago deixa a assinatura incompleta; sem encerrar, a pessoa poderia pagar duas.
  for (const s of subs) if (s.metadata?.kind === kind && s.status === 'incomplete') await stripe.subscriptions.cancel(s.id);
  const { data: pending } = await stripe.checkout.sessions.list({ customer, status: 'open', limit: 100 });
  for (const s of pending) if (s.metadata?.kind === kind) await stripe.checkout.sessions.expire(s.id);

  const metadata = { kind, player_id: user.id };
  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    customer,
    line_items: [{ price: price.id, quantity: 1 }],
    locale: 'pt-BR',
    metadata,
    subscription_data: { metadata },
    success_url: `${page}?apoio=ok${hash}`,
    cancel_url: page + hash,
  });
  return { url: session.url };
}

const idOf = v => (typeof v === 'string' ? v : v?.id);

export async function receive({ stripe, db, cfg, event }) {
  if (event.livemode !== cfg.live) return 'outro modo';
  const o = event.data.object;
  const id = event.type.startsWith('customer.subscription.')
    ? o.id
    : idOf(o.parent?.subscription_details?.subscription || o.subscription);
  if (!id) return 'sem assinatura';

  // Os avisos podem chegar fora de ordem: vale sempre o estado atual no Stripe.
  const sub = await stripe.subscriptions.retrieve(id, { expand: ['latest_invoice'] });
  const player = sub.metadata?.player_id;
  if (sub.metadata?.kind !== kind || !player) return 'outro produto';
  if (!cfg.live && !(await db('rank_zero_support_read', { p_player: player, p_livemode: false })).tester) return 'conta fora do teste';

  const end = sub.items.data[0]?.current_period_end;
  const invoice = sub.latest_invoice;
  const exists = await db('rank_zero_support_sync', {
    p_player: player,
    p_livemode: cfg.live,
    p_customer: idOf(sub.customer),
    p_subscription: sub.id,
    p_status: sub.status,
    p_period_end: end ? new Date(end * 1000).toISOString() : null,
    p_ending: Boolean(sub.cancel_at_period_end || sub.cancel_at),
    p_paid: invoice?.status === 'paid' && invoice.amount_paid > 0,
  });
  if (exists) return 'sincronizada';
  // Conta excluída no Fluxo: encerra a cobrança.
  if (!over.includes(sub.status)) await stripe.subscriptions.cancel(sub.id);
  return 'conta excluída';
}
