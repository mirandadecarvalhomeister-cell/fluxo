# Apoiador de Rank Zero

Assinatura com cobrança mensal de R$ 19,90 durante a promoção e preço mensal posterior de R$ 49,90. O assinante poderá cancelar quando quiser. A duração da promoção ainda não foi definida. A página exibe apenas uma prévia, sem cobrança.

Execute [a migração](supabase/migrate_rank_zero_support.sql) no SQL Editor do Supabase como administrador. O apoio fica vinculado à conta, sem alterar saldo, inventário ou progresso.

## Conceder

Confirme a contribuição no provedor de pagamento e verifique a conta beneficiária em **Authentication → Users**. Substitua o marcador pelo UUID conferido e execute como administrador. Repetir a concessão mantém a data original.

```sql
insert into public.rank_zero_supporters (player_id)
values ('<UUID_DA_CONTA>'::uuid)
on conflict (player_id) do nothing
returning player_id, granted_at;
```

## Revogar

Em caso de estorno ou erro, confira novamente o UUID e execute como administrador.

```sql
delete from public.rank_zero_supporters
where player_id = '<UUID_DA_CONTA>'::uuid
returning player_id;
```

## Verificar no aplicativo

Com sessão autenticada, `await supabase.rpc('rank_zero_supporter')` consulta apenas a própria conta. Considere o apoio ativo quando `!error && data === true`. Teste com a conta contemplada e outra sem apoio. O cliente não tem acesso direto à tabela.
