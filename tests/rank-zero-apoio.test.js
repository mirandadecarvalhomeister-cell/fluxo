import test from 'node:test';
import assert from 'node:assert/strict';
import { config, support, receive, prepare, kind } from '../supabase/functions/_shared/apoio.js';

const user = { id: 'jogador-1', email: 'teste@example.com' };
const setup = (more = {}) => config(name => ({
  STRIPE_SECRET_KEY: 'sk_test_x', ...more,
})[name]);

function world({ row = {}, subs = [], sessions = [], exists = true, prices = [{ id: 'price_1', unit_amount: 1990 }] } = {}) {
  const calls = [];
  const log = (name, result) => async (...args) => { calls.push([name, ...args]); return result; };
  return {
    calls,
    named: name => calls.filter(c => c[0] === name),
    db: async (name, args) => {
      calls.push([name, args]);
      if (name === 'rank_zero_support_customer') return args.p_customer;
      if (name === 'rank_zero_support_sync') return exists;
      return { tester: args.p_player === user.id, supporter: false, customer: null, status: null, ...row };
    },
    stripe: {
      prices: { list: log('price', { data: prices }) },
      customers: { create: log('customer', { id: 'cus_1' }) },
      subscriptions: {
        list: log('subs', { data: subs }), retrieve: log('retrieve', subs[0]), cancel: log('cancel', {}),
      },
      billingPortal: { configurations: { list: log('menus', { data: [{ id: 'bpc_1', metadata: { kind } }] }) }, sessions: { create: log('portal', { url: 'https://portal' }) } },
      checkout: { sessions: {
        list: log('sessions', { data: sessions }), expire: log('expire', {}), create: log('checkout', { url: 'https://pagar' }),
      } },
    },
  };
}
const sub = (more = {}) => ({
  id: 'sub_1', status: 'active', customer: 'cus_1', metadata: { kind, player_id: user.id },
  items: { data: [{ current_period_end: 1800000000 }] }, latest_invoice: { status: 'paid', amount_paid: 1990 }, ...more,
});
const event = (type = 'customer.subscription.updated', object = { id: 'sub_1' }, livemode = false) => ({ type, livemode, data: { object } });

test('chave real fica bloqueada sem liberação explícita', () => {
  assert.equal(setup({ STRIPE_SECRET_KEY: 'sk_live_x' }).ready, false);
  assert.equal(setup({ STRIPE_SECRET_KEY: 'sk_live_x', RANK_ZERO_APOIO_LIVE: 'true' }).ready, true);
  assert.equal(setup({ STRIPE_SECRET_KEY: '' }).ready, false);
});

test('no modo de teste, só contas listadas veem e abrem a assinatura', async () => {
  for (const who of [null, { id: 'outro' }]) {
    const w = world();
    assert.deepEqual(await support({ ...w, cfg: setup(), user: who, action: 'status' }), { available: false });
    await assert.rejects(support({ ...w, cfg: setup(), user: who, action: 'checkout' }));
    assert.equal(w.calls.filter(c => c[0] !== 'rank_zero_support_read').length, 0);
  }
  const mine = await support({ ...world(), cfg: setup(), user, action: 'status' });
  assert.equal(mine.available && mine.test, true);
  assert.equal(mine.amount, 1990);
  assert.equal('tester' in mine || 'customer' in mine, false);
  const none = world({ prices: [] });
  assert.equal((await support({ ...none, cfg: setup(), user, action: 'status' })).available, false);
  await assert.rejects(support({ ...none, cfg: setup(), user, action: 'checkout' }));
});

test('checkout liga a assinatura à conta e encerra a página de pagamento anterior', async () => {
  const w = world({ sessions: [{ id: 'cs_velha', metadata: { kind } }, { id: 'cs_crystal', metadata: {} }] });
  assert.deepEqual(await support({ ...w, cfg: setup(), user, action: 'checkout' }), { url: 'https://pagar' });
  const [, args] = w.named('checkout')[0];
  assert.equal(args.mode, 'subscription');
  assert.equal(args.line_items[0].price, 'price_1');
  for (const [origin, back] of [
    ['https://www.vibefluxo.com', 'https://www.vibefluxo.com/'], ['https://vibefluxo.com', 'https://vibefluxo.com/'],
    ['https://outro.example', 'https://vibefluxo.com/'], [null, 'https://vibefluxo.com/'],
  ]) {
    const v = world();
    await support({ ...v, cfg: setup(), user, action: 'checkout', origin });
    assert.equal(v.named('checkout')[0][1].success_url, `${back}?apoio=ok#jogos/rank-zero/apoio`);
  }
  assert.equal(args.subscription_data.metadata.player_id, user.id);
  assert.deepEqual(w.named('expire').map(c => c[1]), ['cs_velha']);
});

test('quem já assina vai para o gerenciamento, sem segunda cobrança', async () => {
  for (const status of ['active', 'past_due', 'unpaid']) {
    const w = world({ row: { customer: 'cus_1' }, subs: [sub({ status })] });
    assert.deepEqual(await support({ ...w, cfg: setup(), user, action: 'checkout' }), { url: 'https://portal' });
    assert.equal(w.named('checkout').length, 0);
  }
  const half = world({ row: { customer: 'cus_1' }, subs: [sub({ status: 'incomplete' })] });
  assert.deepEqual(await support({ ...half, cfg: setup(), user, action: 'checkout' }), { url: 'https://pagar' });
  assert.deepEqual(half.named('cancel').map(c => c[1]), ['sub_1']);
  const back = world({ row: { customer: 'cus_1' }, subs: [sub({ status: 'canceled' })] });
  assert.deepEqual(await support({ ...back, cfg: setup(), user, action: 'checkout' }), { url: 'https://pagar' });
});

test('a moldura só é liberada com fatura paga', async () => {
  const run = async s => {
    const w = world({ subs: [s] });
    await receive({ ...w, cfg: setup(), event: event() });
    return w.named('rank_zero_support_sync')[0][1];
  };
  assert.equal((await run(sub())).p_paid, true);
  assert.equal((await run(sub({ latest_invoice: { status: 'open', amount_paid: 0 } }))).p_paid, false);
  assert.equal((await run(sub({ latest_invoice: { status: 'paid', amount_paid: 0 } }))).p_paid, false);
  assert.equal((await run(sub({ cancel_at: 1800000000 }))).p_ending, true);
});

test('avisos de fatura, de outro modo, produto ou conta', async () => {
  const go = async (e, s = sub(), exists = true) => {
    const w = world({ subs: [s], exists });
    return [await receive({ ...w, cfg: setup(), event: e }), w];
  };
  const paid = event('invoice.paid', { parent: { subscription_details: { subscription: 'sub_1' } } });
  assert.equal((await go(paid))[0], 'sincronizada');
  assert.equal((await go(event('invoice.paid', {})))[0], 'sem assinatura');
  assert.equal((await go(event(undefined, undefined, true)))[0], 'outro modo');
  assert.equal((await go(paid, sub({ metadata: {} })))[0], 'outro produto');
  assert.equal((await go(paid, sub({ metadata: { kind, player_id: 'outro' } })))[0], 'conta fora do teste');
  const [, gone] = await go(event('invoice.upcoming', paid.data.object), sub(), false);
  assert.deepEqual(gone.named('cancel').map(c => c[1]), ['sub_1']);
});

test('preparar cria plano, portal e webhook uma vez só, e nunca com chave real', async () => {
  const made = { prices: [], menus: [], hooks: [] };
  let secret = null;
  const box = (key, more = {}) => ({
    list: async () => ({ data: made[key] }),
    create: async args => { const o = { id: key + made[key].length, ...args, ...more }; made[key].push(o); return o; },
    del: async id => { made[key] = made[key].filter(o => o.id !== id); },
  });
  const stripe = { prices: box('prices'), billingPortal: { configurations: box('menus') }, webhookEndpoints: box('hooks', { secret: 'whsec_1' }) };
  const db = async (_, { p_secret }) => (secret = p_secret ?? secret);
  const run = more => prepare({ stripe, db, cfg: setup(more), hook: 'https://x/hook' });
  assert.deepEqual(await run({ STRIPE_SECRET_KEY: 'sk_live_x', RANK_ZERO_APOIO_LIVE: 'true' }), { ready: false });
  assert.deepEqual(made, { prices: [], menus: [], hooks: [] });
  assert.deepEqual((await run()).made, ['plano', 'portal', 'webhook']);
  assert.equal(secret, 'whsec_1');
  assert.deepEqual((await run()).made, []);
  secret = null;
  assert.deepEqual((await run()).made, ['webhook']);
  assert.deepEqual(Object.values(made).map(v => v.length), [1, 1, 1]);
});
