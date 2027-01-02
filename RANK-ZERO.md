# Rank Zero no Fluxo

No Node 22, execute `npm ci`, `npm run build` e `npm run preview -- --host 127.0.0.1 --port 4183`. Abra http://127.0.0.1:4183/#jogos/rank-zero. Sem a configuração Supabase o Fluxo usa a demonstração local com 320 Crystal fictícios por conta. Use dados de teste. O jogo não acessa as credenciais do site.

## Beta individual

- Em homologação, aplique supabase/migrate_rank_zero.sql e depois supabase/migrate_rank_zero_progress.sql. A função rank_zero_account usa a sessão do Fluxo e devolve o avatar e o inventário de Crystal. Uma conta começa com zero Crystal. Nenhuma recarga ou cobrança está habilitada.
- Com Supabase ativo, rank_zero_sync guarda a jornada, o ouro e os cortes 5 a 7 por conta. A demonstração offline continua local. Os preços de teste são 250, 500 e 900 ouro. Os cortes 8 e 9 custam 80 e 120 Crystal. O 8 só é vendido no corpo feminino (Jade): o masculino (Leão) saiu da loja por repetir a Juba, e quem já o usa continua com ele. O validador não mudou. Caçador das Sombras custa 200 Crystal. Mantenha os preços de Crystal sincronizados entre o SQL e profile.js.
- Os cortes masculinos 10 (Corte baixo), 11 (Raspado), 12 (Moicano) e 13 (Careca) e o feminino 10 (Careca) são livres. Os óculos (glasses, de 0 a 3) também. Antes de publicar a página que os oferece, execute de novo supabase/migrate_rank_zero.sql no banco já configurado: a função anterior só aceita cortes de 0 a 9, recusa salvar os novos e descarta a escolha dos óculos. Um perfil sem o campo glasses fica sem óculos. O arquivo pode rodar mais de uma vez, não muda nenhum avatar salvo, e a página anterior continua funcionando com ele.
- Para atualizar o cliente, gere Jogar Rank Zero.html no repositório do jogo e copie para public/rank-zero/game.html. Atualize bestiary.json a partir de fieldGuide. O arquivo HTML deve ser o pacote com avatar-hooks.
- Para testar a migração sem Supabase, instale @electric-sql/pglite em um ambiente de teste e execute node tests/rank-zero-db.mjs na raiz. O teste cria roles e auth.uid simulados apenas em memória.
- Antes da publicação, valide cadastro e confirmação de e-mail no Supabase de homologação, persistência e restauração, navegadores e campanhas completas. O servidor sincroniza a jornada e debita compras de ouro por transação, mas o cliente ainda simula o combate, calcula ganhos e envia o saldo completo. Antes de abrir uma economia compartilhada, valide cada recompensa e gasto de jogo no servidor. Web Locks reduz conflitos de abas, sem substituir essa validação.

## Continuar em outro dispositivo

Use a mesma conta do Fluxo. Uma conta nova começa sem saldo. Dados locais sem histórico verificado ficam arquivados neste dispositivo e não são importados como ganhos oficiais.

O jogo agrupa alterações por 2,5 segundos. Ao trocar de dispositivo, clique na foto do jogador, escolha Sair do jogo e aguarde o retorno à página. Sem conexão, a cópia local fica pendente. Reabra o jogo com conexão no mesmo navegador para reenviar. O navegador guarda preferências de áudio e aba de mochila separadamente.

As escritas usam revisão, identificador da conta e identificador idempotente de operação. Se duas sessões alterarem a mesma versão, a primeira escrita válida vence. Ao reabrir, o navegador preserva a versão divergente em fluxo.rz.conflict.<id>.<timestamp> e carrega a da conta. Não há fusão de inventários. A coluna previous_storage mantém a versão anterior para suporte.


## Prévia do personagem

A tela Criar personagem usa fluxoPreview, do pacote do jogo, com a câmera de frente e o personagem em pose A. O contorno, o rosto e o acabamento dos cabelos vêm prontos do pacote. O rosto, o cabelo e o corpo são os mesmos no mapa e na mochila; só o contorno único é das prévias. O valor dir conta oitavos de volta e aceita frações, para girar com o mouse, o dedo ou as setas. A página pede um quadro por vez e descarta posições intermediárias. Os retratos dos cortes e dos corpos também saem do pacote do jogo (mensagem heads). Os adornos da página ficam em Atelie.jsx. Cada corpo mostra seis cortes livres (choices, em profile.js). O masculino tem Mechas, Corte baixo, Raspado, Moicano, Lateral e Careca. O feminino tem Longo, Franja, Ondulado, Chanel, Rabo de cavalo e Careca. Ao trocar de corpo, o corte de mesmo nome acompanha (swap). Mantenha a mesma quantidade nos dois corpos. Os óculos de lente transparente (Redondo grande, Redondo pequeno e Quadrado) valem na prévia, nos retratos e no mapa. Cortina, Penteado e Repartido saíram da criação e aparecem só para quem já usa. As cores vêm só das amostras, e o cabelo inicial é Lilás; uma cor personalizada salva antes continua valendo até o jogador escolher outra. O corpo tem as mesmas medidas do personagem do mapa, com proporção de adulto (cerca de seis cabeças de altura), e o palco (.rz-stage) cresce com a janela até 720 px.

## Distribuição

O artefato servido fica em public/rank-zero/game.html. Os adaptadores de corrida e eventos estão em tools/rank-zero. Para atualizar o pacote no projeto do jogo, aplique economy(runBack(html)) após os ajustes de combate. Mantenha as tabelas de preços e recompensas da migração em sincronia com os ganchos. O projeto fluxosocial no Cloudflare Pages usa envio manual. As variáveis locais de ambiente não fazem parte do commit.

## Saque dos animais

Um em cada três animais da mesma espécie deixa itens e ouro. O abate sem saque chega em rank-zero:events como ["kill", espécie, bando, "-", "-"]. O validador paga o XP e nunca recebe um loot para esse lugar, por isso as funções atuais do Supabase não mudam. As missões dos estabelecimentos usam os mesmos identificadores e recompensas de antes.

## Fuga do portal e portais de Rank maior

A ruptura agora se chama fuga do portal. Ela acontece quando alguém entra em um portal e sai sem derrotar o chefe. O portal que ninguém abriu fecha sozinho enquanto o jogo tem menos de 100 jogadores e também rompe a partir de 100. O evento é ["rift", rank, número do portal] (veja Portais do servidor e ranking), uma vez por portal, depois da última onda. O jogo avisa e deixa entrar em portal de Rank maior, então o validador aceita a vitória e cobra 6 créditos a mais por Rank acima.

O total de jogadores é o número de caçadores criados. A função rank_zero_population (migrate_rank_zero_population.sql) devolve só esse número, a página o lê ao abrir o jogo e o entrega em window.fluxoJogadores. Sem resposta, vale a regra de menos de 100.

As missões cartas, bussola, lanterna, sino, trigo e braseiros são dos moradores Celina, Olavo, Rui, Maíra, Gael e Elian.

Antes de publicar esta versão do jogo, aplique migrate_rank_zero_levels.sql e migrate_rank_zero_population.sql no banco já configurado (feito no banco do Fluxo em 31/12/2026). Sem ela, o validador recusa essas missões e as vitórias em Rank maior. 

## Portais do servidor e ranking

Antes, o navegador inventava os portais, e uma conta adulterada subia de nível em milissegundos. Agora cada vitória ou fuga precisa de um portal aberto pelo servidor.

- `rank_zero_gates` mantém dois portais abertos por Rank e por jogador. Toda resposta de `rank_zero_sync` traz os números em `portals`, a página os repassa em `window.fluxoPortais` e o jogo usa um por portal. Cada número vale uma vez. Sem número disponível, o portal não abre e o jogo avisa que está sem contato.
- Os eventos são `["portal", rank, número, espécies, mini, l, D, N]` e `["rift", rank, número]`. O validador exige tempo mínimo desde a abertura (30, 45, 60, 90, 120 e 150 segundos, de E a S; metade na fuga) e desconta de um saldo de tempo de até uma hora. Os limites são estimativas e devem ser revistos com partidas reais.
- `rank_zero_standing` guarda Rank, nível e XP total. `rank_zero_points` guarda os pontos de cada dia, no horário de Brasília.
- Pontos de caçada: portal 100, fuga contida 60, missão 30 e contrato de caça 5. Portal abaixo do seu Rank vale metade por Rank de diferença. Contam até 10 missões e 10 contratos por dia. Todos começam do zero a cada semana (segunda-feira) e a cada mês, e por isso um novato pode aparecer.
- A lista geral segue o nível, com XP total no desempate. `rank_zero_board('geral' | 'semana' | 'mes')` devolve os 100 primeiros e a posição de quem pergunta. Quem se esconde no perfil aparece como Caçador reservado, sem nome.
- O ranking tem área própria: a página Ranking (`#jogos/rank-zero/ranking`, `/ranking/semana` e `/ranking/mes`) e uma chamada na página inicial com os três primeiros de cada lista. Nada dele aparece no nome do jogador, dentro do jogo. `rank_zero_honors` devolve as medalhas mensais, mostradas na própria página.
- Ritmo suspeito tira a conta da lista até revisão, sem mexer no progresso. Para liberar, rode no painel do Supabase `select rank_zero_review('Nome', true)`.
- O combate ainda roda no navegador. A proteção limita a velocidade dos ganhos falsos, mas não prova que cada luta aconteceu.

Ordem de publicação: `migrate_rank_zero_progress.sql` (pode rodar de novo no banco já configurado), `migrate_rank_zero_ranking.sql` e, logo em seguida, o site. O jogo anterior não conhece os números, então as vitórias em portal dele são recusadas pelo validador novo. `migrate_rank_zero_levels.sql` tem o mesmo validador. A página fica em `src/games/rankzero/Ranking.jsx`, e `node tests/rank-zero-db.mjs` cobre portais, pontos e listas.

## Progressão inicial

Entregar o couro a Kael completa o nível 2 para quem ainda está no primeiro nível. O último exercício da arena completa o nível 3 para quem está no segundo. Falar com Otávio mantém a recompensa própria da missão. Os custos dos níveis 3 a 8 são 1.000, 2.000, 3.500, 5.500, 8.000 e 11.000 XP. Depois, o incremento começa em 3.000 e cresce 100 por nível. Em bancos já configurados, migrate_rank_zero_levels.sql atualiza apenas o validador. Em instalações novas, o mesmo código está em migrate_rank_zero_progress.sql.

## Ladeiras de terra

As 10 ladeiras sobre os rios usam o mesmo gramado do mapa em volta, e a trilha segue a terra da estrada de cada região. A mudança é só de desenho: preços, recompensas, XP, saves e o validador do Supabase não mudam, e nenhuma migração é necessária.

## Vigor das esquivas

Cada Dash (Shift) gasta uma das 3 barrinhas de vigor abaixo do HP. Cada uma volta em 2,5 segundos, uma por vez. O vigor não entra no save: preços, recompensas, XP e o validador do Supabase não mudam, e nenhuma migração é necessária.

## Medalhas dos apoiadores

As medalhas Bronze, Prata e Ouro têm metal facetado e um reflexo de luz a cada quatro segundos, no nome do personagem e na página Apoiador. Com menos movimento no sistema, o reflexo fica parado. O desenho de Medal (Vale.jsx) usa as mesmas coordenadas e cores de medal, em avatar-hooks.mjs no jogo: mude os dois juntos. A mudança é só visual: preços, recompensas, XP, saves e o validador não mudam, e nenhuma migração é necessária.

## Perfil, amigos e conquistas

As páginas `#jogos/rank-zero/perfil`, `/perfil/Nome`, `/amigos` e `/conquistas` ficam em `src/games/rankzero/Social.jsx`. São exclusivas do site: o jogo não muda e nada aqui altera o combate.

- Antes de publicar o site, aplique `supabase/migrate_rank_zero_social.sql`, depois de `migrate_rank_zero_progress.sql` e `migrate_rank_zero_medals.sql`. Sem ela, as páginas avisam que chegam em breve.
- As tabelas ficam fechadas. A página só usa `rank_zero_social`, que identifica os outros jogadores pelo nome do caçador e não devolve e-mail nem id de conta. Recusa e bloqueio não geram aviso.
- As conquistas são calculadas em `rank_zero_feats`, a partir do progresso salvo, e herdam a confiança do validador. Os desenhos ficam em `medalhas.js`.
- As medalhas de caça, uma por bicho, têm três níveis e usam `supabase/migrate_rank_zero_hunts.sql`, aplicada depois de `migrate_rank_zero_social.sql`. Ela redefine `rank_zero_feats`: se reaplicar a migração social, aplique esta de novo. Um gatilho em `rank_zero_progress` lê só os eventos já aceitos pelo validador e soma em `rank_zero_hunts`. Nos portais, o jogo envia o elenco vencido, e o banco recusa criaturas de outro Rank ou em número maior que o declarado. As metas de `hunts`, em `medalhas.js`, são as de `rank_zero_hunt_goals`. As imagens ficam em `public/rank-zero/caca`.
- As capas ficam em `public/rank-zero/capas` e são liberadas por `rank_zero_covers`. As imagens de perfil ficam em `public/rank-zero/retratos`, com os retratos das conversas e criaturas desenhadas pelo próprio jogo. Ao incluir uma imagem, atualize `photos` em `social.js` e `rank_zero_photos` no Supabase.

`node tests/rank-zero-social-db.mjs` testa a migração em um banco isolado e compara as listas do site com as do servidor. Precisa de `@electric-sql/pglite`.

## Cabelos dos apoiadores

Os pacotes Bronze, Prata e Ouro liberam 1, 2 e 3 cortes exclusivos em cada corpo: masculinos 14 a 16 e femininos 11 a 13 (planCut, em profile.js). Eles são exclusivos da assinatura e não são vendidos na loja do Caio. Aparências mostra, no bloco Da sua assinatura, só os que o pacote da conta já liberou, junto com a skin Clima de Verão. Quem não assina não vê esse bloco e conhece os itens na página Apoiador. Eles nunca entram na lista de Criar personagem. Quem já usa um deles continua com ele. A página envia supporter e supportTier ao jogo, que volta ao primeiro corte sem a titularidade. Antes de publicar, execute no banco migrate_rank_zero_medals.sql e depois migrate_rank_zero.sql de novo. A página anterior continua funcionando com os dois. Os retratos da página de apoio ficam em public/rank-zero/cortes. Consulte SUPPORT.md.

## Cabelos na mochila

A mochila do jogo mostra só o corte livre do personagem, os do pacote de apoio e os comprados. Os outros livres ficam em Personalizar. Ao salvar um corte comprado ou de apoiador, `rank_zero_account` guarda o livre de antes em `avatar.start` (`withStart`, em profile.js, repete a regra na demonstração). Execute migrate_rank_zero.sql de novo para ativar esse campo. Sem ele, o jogo mostra o primeiro corte da lista no lugar.

## Armadura do Guardião Errante

O Ateliê vende em ouro a armadura do Guardião, peça por peça: colete 120, ombreiras 90, braceletes 90, capa 70, cintos 60, botas 60, espada 60 e calça 50. Os preços estão em `src/vilaLojas.ts` do jogo e no gasto `guardiao:<peça>` de `migrate_rank_zero_progress.sql` e `migrate_rank_zero_levels.sql`. Recompensas, XP e saves não mudam.

Antes de publicar o site, execute de novo `migrate_rank_zero_progress.sql`. Sem isso o validador recusa o salvamento de quem comprar uma peça. O jogo anterior continua funcionando com o validador novo.

## Skin Clima de Verão dos apoiadores

Criar personagem mostra só o básico: nome, corpo, pele, olhos, cabelo e óculos. Cada skin é um item único, que veste o personagem inteiro, e fica em Aparências e na aba Skins da mochila. Vestir ou tirar salva o campo outfit na hora; na mochila, o jogo avisa a página pela mensagem rz-skin. A lista e a posse das skins ficam em skins e hasSkin, em profile.js.

Qualquer pacote de apoiador libera a skin Clima de Verão (outfit verao) nos dois corpos. Ela é só visual: preços, recompensas, XP e saves não mudam. Ela chega pelo correio (veja Correio), e rank_zero_account recusa salvar o traje sem o resgate ou o pacote. Antes de publicar, execute no banco migrate_rank_zero_medals.sql e depois migrate_rank_zero.sql de novo. A página anterior continua funcionando. Consulte SUPPORT.md.

## Avisos acima do jogador

As mensagens ficam mais longe do nome do jogador. Missões, recompensas e saque são só texto com contorno; "Portal B surgiu", em qualquer Rank, é a única com caixa de fundo. A mudança é só de desenho: preços, recompensas, XP, saves e o validador não mudam, e nenhuma migração é necessária.

## Combo sem arma

Sem arma, os três golpes são soco de direita, chute tornado com a perna direita e chute girando com a esquerda. O dano, o alcance e a duração total do combo são os de antes; só os dois chutes acertam um pouco mais tarde. Preços, recompensas, XP, saves e o validador não mudam, e nenhuma migração é necessária.

## Ritmo dos lobos

Nos campos, os lobos atacam um de cada vez, com 2,2 segundos entre o começo de um ataque e o do próximo, e o aviso antes do bote ficou mais longo. Dano, vida, preços, recompensas, XP, saves e o validador não mudam, e nenhuma migração é necessária.

## Tela de carregamento

Carregamento.jsx cobre a página do clique em Jogar até o primeiro quadro do vale, e volta quando a cena é recriada depois de uma derrota. A barra mostra o avanço real: a jornada da conta, os bytes de game.html e a montagem da cena. A resposta chega comprimida e sem o total, então vite.config.js grava o tamanho do arquivo no build. Gere o site de novo sempre que trocar game.html. Cada losango da barra é um Rank, de E a S.

O fundo é public/rank-zero/carregamento.webp, a arte enviada pelo responsável com os quatro heróis e o título. Ela foi entregue com um CARREGANDO desenhado, apagado por tools/rank-zero/carregamento.py (`python3 tools/rank-zero/carregamento.py original.png public/rank-zero/carregamento.webp`, com Pillow, numpy e scipy), porque a página põe a barra real e as dicas nesse lugar. Em telas em pé, o título da arte não cabe: a página cobre essa parte e escreve o título. As animações usam só transform e opacity, para não travar enquanto o jogo abre, e param quando o sistema pede menos movimento.

A mudança é exclusiva do site: game.html, preços, recompensas, XP, saves e o validador não mudam, e nenhuma migração é necessária.

## Hora do dia nas lojas

Entrar em uma loja, em uma residência ou na boca de uma gruta não muda mais a hora: a noite e a chuva continuam do lado de fora, e a sala fica com a luz das próprias lanternas. A mudança é só de desenho: preços, recompensas, XP, saves e o validador não mudam, e nenhuma migração é necessária.

## Saída do jogo e aviso de salvamento

Com o jogo aberto, Sair do jogo fica na ficha do personagem, ao clicar na foto do jogador. A página só mostra o próprio botão enquanto o jogo carrega, na abertura (onde a foto ainda não aparece) ou quando há erro. Salvar com sucesso não mostra mais mensagem. O aviso no canto inferior esquerdo aparece apenas quando o envio falha ou outra sessão salvou antes. Publique a página e o jogo juntos. O salvamento, preços, recompensas, XP, saves e o validador não mudam, e nenhuma migração é necessária.

## Correio

O ícone da carta, ao lado da mochila, abre as mensagens da conta. Uma mensagem pode levar skins, cortes, Crystal, poções, pão e materiais, e cada presente é resgatado uma vez só. Jogadores não enviam nada uns aos outros.

- **Ordem de publicação:** aplique `supabase/migrate_rank_zero_mail.sql` e depois `supabase/migrate_rank_zero.sql` de novo. Só então publique a página e o jogo, juntos. A página anterior continua funcionando com os dois. Depois de publicar, repita `migrate_rank_zero_mail.sql`, para quem vestiu a skin de verão nesse intervalo.
- **Skin Clima de Verão:** a posse agora é o item `skin:verao` em `owned`, e não mais o pacote. Um gatilho em `rank_zero_supporters` envia a mensagem a cada apoiador novo. Os apoiadores atuais recebem a mensagem na migração, e quem já veste a skin a recebe resgatada.
- **Compras com Crystal** (Caçador das Sombras e cortes 8 e 9) chegam pelo correio. O preço continua em `rank_zero_account`. Cortes pagos com ouro são entregues na hora.
- **Itens de mochila:** o servidor marca o resgate, e o jogo soma os itens no mesmo salvamento em que anota a mensagem (`correio`, na jornada). Se o jogo fechar antes de salvar, a próxima abertura completa a entrega. O validador da jornada não muda. Ouro não pode ser enviado, porque o validador recusaria o saldo.
- Os itens aceitos ficam em `rank_zero_mail_valid` e em `presentes`, no `correio.mjs` do jogo. Mude os dois juntos.

Para enviar um presente, execute no SQL Editor do Supabase. O primeiro valor é um código: repetir o mesmo código não entrega de novo a quem já recebeu. Use `array['*']` para todos os caçadores que já existem. O resultado é o número de contas que receberam.

```sql
select public.rank_zero_gift('natal-2026', array['NomeDoCaçador'], 'Feliz Natal', 'Um presente do vale para você.',
  '[{"id":"potions","n":5},{"id":"crystal","n":30}]');
```

`node tests/rank-zero-mail-db.mjs` testa o correio em um banco isolado. Com o caminho de `correio.mjs` no final, compara também a lista de itens com a do jogo.

## Derrota e retorno para casa

Ao cair em combate, o jogador perde o ouro, as poções e os itens coletados dos bichos do vale que levava e recomeça em casa. Os itens dos portais, os equipamentos e o cofre ficam. Um aviso explica o que se perdeu e o que ficou, e só fecha pelo botão Levantar da cama. O texto fica solto sobre o quarto, sem quadro. O quarto tem uma janela só, que segue a hora do jogo: raio de sol de dia, só aberta à tarde e fechada à noite. O save ganha o campo `fall` até o jogador levantar, que o validador ignora.

Esta versão também corrige a mensagem "O servidor recusou uma recompensa" ao reabrir o jogo. `rank_zero_validate` compara `completed` na ordem em que as missões foram entregues, e o jogo devolvia a lista na ordem do catálogo. Agora ele mantém a ordem do save. Preços, recompensas, XP e o validador não mudam, e nenhuma migração é necessária.

## Desenhos dos cards

Cada janela do jogo tem um emblema, um ramo e um desenho de fundo próprios, no traço dourado do correio. Os desenhos vêm prontos no pacote (`web/desenhos.mjs` e `web/src/desenhos.css`, no projeto do jogo). O fundo é só uma marca d'água, e a força de cada desenho está em `forca`, no `desenhos.mjs`. É só visual: banco, preços, recompensas, XP e saves não mudam. Esta versão inclui o correio, então publique-a depois dele ou junto com ele.

## Selo de criador de conteúdo

Criadores convidados têm um cristal roxo com play ao lado do nome, no jogo, no perfil, na lista de amigos e no ranking. Ele é só visual, não é vendido e pode aparecer junto com a medalha de apoiador. Quem tem o selo vê, na página inicial do jogo, o botão **Estou ao vivo**. Com ele ligado, uma bolinha verde pulsa ao lado do selo enquanto o jogo estiver aberto. Sair do jogo desliga. Se a aba fechar, o aviso vence em até três minutos. Não há link para a live.

Aplique `supabase/migrate_rank_zero_creators.sql` e depois publique a página e o jogo, juntos. Sem a migração, ninguém vê selo e o resto continua igual. Preços, recompensas, XP, saves e o validador não mudam.

Para dar o selo, execute no SQL Editor do Supabase com o @ do Fluxo ou o nome do caçador. O resultado mostra de quem é a conta.

```sql
select public.rank_zero_creator('@nome');
```

Para tirar:

```sql
select public.rank_zero_creator('@nome', false);
```

A página pergunta a `rank_zero_seals` só sobre os nomes que já estão na tela. O desenho fica em `seal` (avatar-hooks.mjs, no jogo) e em `Selo.jsx`: mude os dois juntos. `node tests/rank-zero-creators-db.mjs` testa o banco isolado.
