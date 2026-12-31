# Rank Zero — instrução permanente para Claude e demais agentes

Enquanto o responsável mantiver os dois projetos, toda alteração do jogo deve gerar commits correspondentes nos dois repositórios da organização mirandadecarvalhomeister-cell no GitHub.

1. Antes de editar, confira o status e busque a main de RANK-ZERO-AWAKENING e de fluxo. Compare o histórico e preserve o trabalho local e as novidades vindas de qualquer um dos dois. Nunca force o push.
2. A fonte jogável fica em RANK-ZERO-AWAKENING/web. Execute npm ci, npm run build e npm test com Node 22. Mantenha os adaptadores de avatar, progressão e sincronização. Não edite manualmente os HTML gerados.
3. Copie web/Jogar Rank Zero.html para fluxo/public/rank-zero/game.html sem mudar os bytes. Confira SHA-256, sincronize os arquivos correspondentes de tools/rank-zero, o bestiário e as notas de versão. Para alterações exclusivas do site, registre a compatibilidade na documentação do jogo.
4. Em fluxo, leia RANK-ZERO.md. Mantenha os preços, recompensas e a curva de XP iguais no cliente e nos dois scripts do validador Supabase. Teste migrações com banco isolado e rode testes e build do site. Confira criação, retomada de progresso e carregamento da versão atual sem cache antigo.
5. Confira os diffs e faça commit e push nos dois repositórios para cada atualização do jogo conforme as permissões concedidas. Registre a revisão do jogo no commit de fluxo. Nunca inclua chaves, .env ou saves pessoais. Avise se um dos envios ficar pendente.
6. GitHub e produção são etapas distintas. Quando a publicação estiver autorizada, aplique as migrações compatíveis necessárias no Supabase do Fluxo e publique o dist do Fluxo pelo Cloudflare Pages (fluxosocial, branch main) a partir da raiz do site com as functions. Verifique https://vibefluxo.com/#jogos/rank-zero e compare o SHA-256 servido em /rank-zero/game.html com o do build. Informe as duas revisões e o estado real da publicação.
