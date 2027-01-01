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
    tiers: env('RANK_ZERO_APOIO_TIERS') === 'true',
    site: (env('SITE_URL') || 'https://vibefluxo.com').replace(/\/+$/, ''),
    // Uma chave real só funciona com a liberação explícita.
    ready: Boolean(known && (!live || env('RANK_ZERO_APOIO_LIVE') === 'true')),
  };
}

const prices = [1990,2990,4990]
const keys = [kind,kind+'-mare',kind+'-eclipse']
function tierFor(price){
  const i=keys.indexOf(price?.lookup_key)
  return i>=0 && price.unit_amount===prices[i] && price.currency==='brl'
    && price.recurring?.interval==='month' && price.recurring.interval_count===1 ? i+1 : 0
}
async function offers(stripe,cfg){
  const {data}=await stripe.prices.list({lookup_keys:cfg.tiers?keys:[kind],active:true,limit:3})
  return data.flatMap(p=>{
    const tier=tierFor(p)
    return tier && (cfg.tiers||tier===1)?[{tier,amount:p.unit_amount,id:p.id}]:[]
  })
}

export async function support({ stripe, db, cfg, user, action, tier=1 }) {
  const row = cfg.ready && user
    ? await db('rank_zero_support_read', { p_player: user.id, p_livemode: cfg.live })
    : {};
  // No modo de teste qualquer cartão fictício "paga", então só as contas listadas participam.
  const open = cfg.ready && (cfg.live || row.tester === true);
  if (action === 'status') {
    if (!open) return { available: false };
    const plans=await offers(stripe,cfg);const price=plans.find(p=>p.tier===1);
    const { customer, tester, ...mine } = row;
    return { available: plans.length>0, plans:plans.map(({tier,amount})=>({tier,amount})), test: !cfg.live, amount: price?.amount, manage: Boolean(customer), ...mine };
  }
  if (!open || !user) throw Error('Assinaturas indisponíveis no momento.');

  const page = `${cfg.site}/`, hash = '#jogos/rank-zero/apoio';
  const portal = async customer =>
    ({ url: (await stripe.billingPortal.sessions.create({ customer, return_url: page + hash })).url });
  let { customer } = row;
  if (action === 'portal') {
    if (!customer) throw Error('Nenhuma assinatura encontrada nesta conta.');
    return portal(customer);
  }
  if (action !== 'checkout') throw Error('Ação inválida.');

  const price=(await offers(stripe,cfg)).find(p=>p.tier===tier);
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

  const metadata = { kind, player_id: user.id,tier:String(tier) };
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
  if(exists && cfg.tiers && invoice?.status==='paid'){
    // Uma mudança de plano sem pagamento não herda a fatura anterior.
    const item=sub.items.data[0]?.price,tier=tierFor(item)
    const billed=invoice.lines?.data?.some(line=>
      idOf(line.pricing?.price_details?.price||line.price)===item?.id && line.amount>0)
    if(tier>1 && billed && invoice.amount_paid>0)
      await db('rank_zero_support_award',{p_player:player,p_tier:tier})
  }
  if (exists) return 'sincronizada';
  // Conta excluída no Fluxo: encerra a cobrança.
  if (!over.includes(sub.status)) await stripe.subscriptions.cancel(sub.id);
  return 'conta excluída';
}
