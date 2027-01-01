# Apoiador de Rank Zero

Assinatura com cobrança mensal de R$ 19,90 durante a promoção e preço mensal posterior de R$ 49,90. O assinante pode cancelar quando quiser, pela própria página de apoio. A duração da promoção ainda não foi definida. Quem assina na promoção continua em R$ 19,90 enquanto mantiver a assinatura; o novo preço vale só para novas assinaturas. A moldura é liberada na primeira fatura paga e é permanente: continua na conta depois do cancelamento.

Enquanto as funções não estiverem configuradas, a página mostra "Assinaturas em breve" e não cobra ninguém.

## Como funciona

- `supabase/functions/rank-zero-apoio` abre o pagamento e o gerenciamento no Stripe para a conta conectada.
- `supabase/functions/rank-zero-stripe` recebe os avisos do Stripe e chama `rank_zero_support_sync`, que registra a assinatura e libera a moldura. Só o servidor executa essa função.
- `supabase/functions/_shared/apoio.js` guarda as regras, testadas em `tests/rank-zero-apoio.test.js`.
- O valor exibido e cobrado é o do preço com a chave de consulta (lookup key) `rank-zero-apoio` no Stripe. Para encerrar a promoção, passe a chave para o preço de R$ 49,90; as assinaturas existentes não mudam.
- Se a conta for excluída no Fluxo, a assinatura é encerrada no próximo aviso do Stripe, antes da renovação por causa de `invoice.upcoming`.

## Configurar o modo de teste

1. No Stripe, em uma área de testes, crie um produto com preço mensal recorrente de R$ 19,90 e chave de consulta `rank-zero-apoio`, e ative o portal do cliente com cancelamento ao fim do período.
2. No Supabase, execute `migrate_rank_zero_support.sql` e `migrate_rank_zero_subscriptions.sql`, nessa ordem.
3. Publique as duas funções. `rank-zero-stripe` precisa de `verify_jwt` desligado, porque o Stripe não envia sessão; a assinatura do aviso é conferida no código.
4. No Stripe, crie um webhook para `https://<PROJETO>.supabase.co/functions/v1/rank-zero-stripe` com `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid` e `invoice.upcoming`.
5. Em **Edge Functions → Secrets**, cadastre os segredos abaixo. Nunca os coloque no repositório.

| Segredo | Valor |
| --- | --- |
| `STRIPE_SECRET_KEY` | Chave secreta de teste (`sk_test_…`) |
| `STRIPE_WEBHOOK_SECRET` | Segredo do webhook (`whsec_…`) |

No modo de teste só as contas em `rank_zero_support_testers` veem o botão, já que um cartão fictício liberaria a moldura de graça. Para incluir uma:

```sql
insert into public.rank_zero_support_testers values ('<UUID_DA_CONTA>'::uuid) on conflict do nothing;
```

Remova o que foi concedido nos testes antes de abrir as vendas, preservando quem recebeu de outra forma:

```sql
delete from public.rank_zero_supporters
where player_id = '<UUID_DA_CONTA_DE_TESTE>'::uuid;
delete from public.rank_zero_subscriptions where not livemode;
```

## Passar para cobrança real

Repita produto, portal e webhook no modo real, troque os dois segredos e cadastre `RANK_ZERO_APOIO_LIVE` com `true`. Sem essa liberação, uma chave real é recusada. Antes, confira no Stripe o nome que aparece na fatura do cartão.

## Conceder e revogar manualmente

A concessão manual usa [a migração](supabase/migrate_rank_zero_support.sql) e o SQL Editor do Supabase, como administrador. O apoio fica vinculado à conta, sem alterar saldo, inventário ou progresso.

### Conceder

Confirme a contribuição no provedor de pagamento e verifique a conta beneficiária em **Authentication → Users**. Substitua o marcador pelo UUID conferido e execute como administrador. Repetir a concessão mantém a data original.

```sql
insert into public.rank_zero_supporters (player_id)
values ('<UUID_DA_CONTA>'::uuid)
on conflict (player_id) do nothing
returning player_id, granted_at;
```

### Revogar

Estornos não removem a moldura automaticamente. Em caso de estorno ou erro, confira novamente o UUID e execute como administrador.

```sql
delete from public.rank_zero_supporters
where player_id = '<UUID_DA_CONTA>'::uuid
returning player_id;
```

## Verificar no aplicativo

Com sessão autenticada, `await supabase.rpc('rank_zero_supporter')` consulta apenas a própria conta. Considere o apoio ativo quando `!error && data === true`. Teste com a conta contemplada e outra sem apoio. O cliente não tem acesso direto à tabela.
