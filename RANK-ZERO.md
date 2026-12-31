# Rank Zero no Fluxo

No Node 22, execute `npm ci`, `npm run build` e `npm run preview -- --host 127.0.0.1 --port 4183`. Abra http://127.0.0.1:4183/#jogos/rank-zero. Sem a configuração Supabase o Fluxo usa a demonstração local com 320 Crystal fictícios por conta. Use dados de teste. O jogo não acessa as credenciais do site.

## Beta individual

- Aplique supabase/migrate_rank_zero.sql primeiro em homologação. A função rank_zero_account usa a sessão do Fluxo e devolve o avatar e o inventário de Crystal. Uma conta começa com zero Crystal. Nenhuma recarga ou cobrança está habilitada.
- O progresso, ouro e cortes 5 a 7 ficam no navegador por conta e origem. Os preços de teste são 250, 500 e 900 ouro. Os cortes 8 e 9 custam 80 e 120 Crystal. Caçador das Sombras custa 200 Crystal. Mantenha os preços de Crystal sincronizados entre o SQL e profile.js.
- Para atualizar o cliente, gere Jogar Rank Zero.html no repositório do jogo e copie para public/rank-zero/game.html. Atualize bestiary.json a partir de fieldGuide. O arquivo HTML deve ser o pacote com avatar-hooks.
- Para testar a migração sem Supabase, instale @electric-sql/pglite em um ambiente de teste e execute node tests/rank-zero-db.mjs na raiz. O teste cria roles e auth.uid simulados apenas em memória.
- Antes da publicação, valide cadastro e confirmação de e-mail no Supabase de homologação, persistência e restauração, navegadores e campanhas completas. Transfira a autoridade sobre progresso e ouro para o servidor antes de abrir uma economia compartilhada. Web Locks reduz conflitos de abas, sem substituir essa validação.
