import test from 'node:test';
import assert from 'node:assert/strict';
import { config, support, receive, kind } from '../supabase/functions/_shared/apoio.js';

const user = { id: 'jogador-1', email: 'teste@example.com' };
const setup = (more = {}) => config(name => ({
  STRIPE_SECRET_KEY: 'sk_test_x', ...more,
})[name]);

function monthly(tier){
  return {id:'price_'+tier,unit_amount:[1990,2990,4990][tier-1],currency:'brl',recurring:{interval:'month',interval_count:1},lookup_key:[kind,kind+'-mare',kind+'-eclipse'][tier-1]}
}
function world({ row = {}, subs = [], sessions = [], exists = true, prices = [monthly(1)] } = {}) {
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
      billingPortal: { sessions: { create: log('portal', { url: 'https://portal' }) } },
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

test('medalhas · exige preço mensal em reais e autorização da oferta',async()=>{
 const w=world({prices:[monthly(1),monthly(2),monthly(3)]})
 const req={...w,user,action:'checkout',cfg:setup({RANK_ZERO_APOIO_TIERS:'true'})}
 for(const tier of [1,2,3]){
   await support({...req,tier})
   assert.equal(w.named('checkout').at(-1)[1].line_items[0].price,'price_'+tier)
 }
 await assert.rejects(support({...req,tier:4}))
 await assert.rejects(support({...req,cfg:setup(),tier:2}))
 for(const change of [{unit_amount:1990},{currency:'usd'},{recurring:{interval:'year',interval_count:1}}])
   await assert.rejects(support({...req,...world({prices:[{...monthly(3),...change}]}),tier:3}))
})
test('medalhas · a fatura deve incluir o preço do plano pago',async()=>{
 for(const valid of [true,false]){
   const s=sub({items:{data:[{price:monthly(3)}]},latest_invoice:{status:'paid',amount_paid:4990,lines:{data:[{price:monthly(valid?3:1),amount:4990}]}}})
   const w=world({subs:[s]})
   await receive({...w,cfg:setup({RANK_ZERO_APOIO_TIERS:'true'}),event:event()})
   assert.equal(w.named('rank_zero_support_award')[0]?.[1].p_tier,valid?3:undefined)
 }
})

test('cortes exclusivos somam por plano e acompanham a troca de corpo', async () => {
  const source = (await import('node:fs')).readFileSync(new URL('../src/games/rankzero/profile.js', import.meta.url), 'utf8');
  const plain = source.replace(/^import.*$/gm, '').split('export const rare')[0];
  const p = await import('data:text/javascript,' + encodeURIComponent(plain));
  for (const body of ['m', 'f']) for (const tier of [0, 1, 2, 3]) {
    const list = p.choices(body, [], null, tier);
    assert.equal(list.length, 6 + tier);
    for (let n = 1; n <= 3; n++) {
      assert.equal(p.wearable(body, p.planCut(body, n), [], tier), n <= tier);
      const other = body === 'm' ? 'f' : 'm';
      assert.equal(p.swap(p.planCut(body, n), body, other, p.choices(other, [], null, tier)), n <= tier ? p.planCut(other, n) : 0);
    }
    assert.ok(list.every(i => p.cuts[body][i]));
  }
  assert.equal(p.cuts.m.length, 17);
  assert.equal(p.cuts.f.length, 14);
});

test('Leão sai da loja, Jade continua e quem usa Leão não o perde', async () => {
  const source = (await import('node:fs')).readFileSync(new URL('../src/games/rankzero/profile.js', import.meta.url), 'utf8');
  const plain = source.replace(/^import.*$/gm, '').split('export const rare')[0];
  const p = await import('data:text/javascript,' + encodeURIComponent(plain));
  const { sold, choices, wearable, swap } = p;
  assert.ok(!sold('m').includes('hair:8'));
  assert.ok(sold('f').includes('hair:8')&&sold('m').includes('skin:sombrio'));
  assert.ok(!choices('m',['hair:8']).includes(8)&&choices('f',['hair:8']).includes(8));
  assert.ok(choices('m',['hair:8'],{body:'m',style:8}).includes(8)&&wearable('m',8,['hair:8']));
  assert.equal(swap(8,'f','m',choices('m',['hair:8'])),0);
});
