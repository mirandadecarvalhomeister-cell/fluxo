# Apoiador de Rank Zero

Os planos mensais Bronze (R$ 19,90), Prata (R$ 29,90) e Ouro (R$ 49,90) dão uma medalha permanente, moldura de nome e cortes exclusivos nos dois corpos. O maior nível pago fica registrado na conta. Os três planos também liberam a skin Clima de Verão. A assinatura pode ser cancelada a qualquer momento.

Enquanto as funções não estiverem configuradas, a página mostra "Assinaturas em breve" e não cobra ninguém.

## Cortes exclusivos

| Plano | Masculino | Feminino |
| --- | --- | --- |
| Bronze | 14 Mecha colorida | 11 Rubi e cristal |
| Prata | + 15 Rabo de samurai | + 12 Coque vinho |
| Ouro | + 16 Juba | + 13 Felina |

Os cortes somam e continuam na conta depois do cancelamento. Na página, quem assina equipa os seus em Aparências. Nem os cortes nem a skin são vendidos ou mostrados na loja para quem não assina, e os cortes não entram na lista de Criar personagem. As posições são as de `cuts`, em profile.js, e valem também no jogo e em `rank_zero_account`, que recusa salvar um corte acima do plano. Antes de publicar, execute migrate_rank_zero_medals.sql (cria a coluna tier) e depois migrate_rank_zero.sql de novo. As duas podem rodar mais de uma vez e não mudam nenhum avatar salvo.

Os planos se chamavam Brasa, Maré e Eclipse. As chaves de consulta do Stripe mantêm os nomes antigos para não afetar preços nem assinaturas.

## Clima de Verão

Os três planos liberam a mesma skin, masculina e feminina (outfit verao). Ela chega pelo correio do jogo, e depois do resgate é vestida inteira em Aparências ou na mochila. Ela é só visual e continua na conta depois do cancelamento. `rank_zero_account` recusa salvar o traje sem a titularidade, e a mesma execução de migrate_rank_zero.sql dos cortes já inclui essa regra.

Qualquer pacote também libera a capa Céu do portal no perfil do jogador. Ela só enfeita a página e fica descrita em RANK-ZERO.md, na seção Perfil, amigos e conquistas.

## Como funciona

- `supabase/functions/rank-zero-apoio` abre o pagamento e o gerenciamento no Stripe para a conta conectada.
- `supabase/functions/rank-zero-stripe` recebe os avisos do Stripe e chama `rank_zero_support_sync`, que registra a assinatura e libera a moldura. Só o servidor executa essa função.
- `supabase/functions/_shared/apoio.js` guarda as regras, testadas em `tests/rank-zero-apoio.test.js`.
- Para ativar os três planos, aplique também migrate_rank_zero_medals.sql. Publique as duas funções, configure no Stripe preços mensais em BRL com chaves rank-zero-apoio (1990 centavos), rank-zero-apoio-mare (2990) e rank-zero-apoio-eclipse (4990). Ative RANK_ZERO_APOIO_TIERS=true nas funções após validar em teste. Sem essa chave, somente Bronze pode abrir o checkout.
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

Retirar o apoio também retira a skin Clima de Verão que veio com ele. Estornos não removem a moldura automaticamente. Em caso de estorno ou erro, confira novamente o UUID e execute como administrador.

```sql
delete from public.rank_zero_supporters
where player_id = '<UUID_DA_CONTA>'::uuid
returning player_id;
```

## Verificar no aplicativo

Com sessão autenticada, `await supabase.rpc('rank_zero_supporter')` consulta apenas a própria conta. Considere o apoio ativo quando `!error && data === true`. Teste com a conta contemplada e outra sem apoio. O cliente não tem acesso direto à tabela.
