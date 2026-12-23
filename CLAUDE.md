# Magista RPG

Aplicação fullstack da mesa de RPG Magista: fichas dos jogadores, chat e rolagens em tempo real. Substitui a ficha customizada do Roll20 (importação do Roll20 em `docs/reference/MIGRATION.md`).

Monorepo npm workspaces, Node 24 (`nvm use`):

- `apps/web`: Next 16 (App Router), React 19, Tailwind v4, Zustand 5, socket.io-client
- `apps/api`: Express 5, Socket.IO 4, Prisma 7 (Postgres), JWT em cookie httpOnly
- `packages/shared`: schemas Zod, regras do jogo, tipos e contratos (envelope, eventos de socket) usados pelos dois lados
- `e2e`: testes ponta a ponta com Playwright + axe (usa as contas do seed, nunca as fichas reais)

## Comandos (na raiz)

- `npm run db:up` sobe o Postgres (docker, porta 5434), o storage de imagens SeaweedFS (porta 8333, só localhost) e o Mailpit, que segura os e-mails do dev (http://localhost:8025) · `npm run db:migrate` · `npm run db:seed`
- `npm run dev` sobe api (:3333) e web (:3000)
- `npm run version:bump` sobe a versão do app (web): os assets do app são baixados de novo pelos aparelhos na próxima abertura (as imagens da biblioteca continuam em cache)
- `npm run lint` · `npm run typecheck` · `npm test` (unitários: shared, api, web) · `npm run test:db` (models contra um Postgres descartável no container do dev) · `npm run test:e2e` (precisa de `npm run dev` e do seed) · `npm run format`
- `npm run import:roll20 -- "<pasta>" [--force] [--only "<nome>"] [--account "<login>"] [--emails <arquivo>]` importa exports do Roll20 (`--emails` traz linhas `login,e-mail` das contas que vão ser criadas, `--only` só os personagens com esse nome, `--account` liga as fichas a essa conta de jogador em vez de uma conta com o nome do personagem) · `npm run import:roll20-pages -- "<pasta-pages>" [--only 2,12] [--folders nomes.json] [--folders-template] [--force]` importa as páginas (mapas, tamanho e pastas) como cenas da Arena · `npm run account:password -- "<login>" [senha]` define/gera senha
- Produção no PC do Mestre (Docker, túnel HTTPS do playit, dados separados do dev; ver `docs/reference/DEPLOY.md`): `npm run prod:init -- <https://endereço>` · `prod:up` · `prod:down` · `prod:status` · `prod:logs` · `prod:backup` · `prod:restore -- <pasta>` · `prod:update` · `prod:cli -- <comando>` (ex.: `account:create-gm "Mestre" "<e-mail>"`, `import:roll20`)
- `npm run account:create-gm -- "<login>" "<e-mail>" [senha]` cria uma conta de Mestre (o seed só existe no dev) · `npm run account:emails -- <arquivo> [--dry-run]` preenche o e-mail de contas existentes (linhas `login,e-mail`) e manda os links de confirmação
- `npm run storage:dump -- "<pasta>"` · `npm run storage:restore -- "<pasta>"` backup das imagens · `npm run media:migrate-local -- "<pasta>"` sobe a antiga `MEDIA_DIR` uma vez · `npm run media:assets` move as imagens antigas para assets (WebP, miniatura, sem duplicatas), que entram na biblioteca de imagens
- Antes de concluir qualquer tarefa: lint + typecheck + test verdes; mudou fluxo de usuário, rode também `npm run test:e2e`.

## Fluxo de uma demanda

1. **Plano:** leia o doc de conceito da área e liste o que muda. Decisão de regra do jogo, permissão ou escopo é do usuário: pergunte antes.
2. **Branch:** uma por demanda (`feat/`, `fix/`, `perf/`, `docs/`, `chore/`), nunca direto na `main`, salvo quando o usuário pedir.
3. **Código com testes**, de dentro para fora (shared, model, controller, rota, web), com o doc do conceito atualizado junto.
4. **Verificações:** lint, typecheck e testes verdes.
5. **Crítica de design, só quando a tela muda:** rode a skill `impeccable` (critique e audit) na tela alterada, corrija o que for claro e liste o resto para o usuário. O estilo do `docs/DESIGN.md` não muda sem ele pedir. Sem a skill no ambiente, avise.
6. **Validação do usuário, só quando a tela muda:** diga o que mudou e como conferir, e espere o ok dele antes dos revisores. O visual é decisão dele.
7. **Revisores em paralelo** (seção abaixo), correção dos achados confirmados, verificações de novo e `--mark`.
8. **Commit** no padrão do `docs/RULES.md`.
9. **PR:** antes de cada push que abre ou atualiza o PR, rode a skill `pr-review` na branch inteira contra a base, mostre os achados e corrija os aprovados. Push e PR só quando o usuário pedir; merge e deploy são dele.

## Revisão automática ao concluir uma demanda

Um hook `Stop` (`.claude/hooks/review-gate.sh`, registrado em `.claude/settings.json`) bloqueia o encerramento sempre que o conteúdo do repositório, commitado ou não, difere do que já foi marcado como revisado. Commitar depois da revisão não pede outra; commitar antes não escapa dela. Só a continuação imediata após o bloqueio é liberada, para não entrar em loop; ao terminar de novo sem `--mark`, bloqueia outra vez. Se a tela mudou e o usuário ainda não validou, peça a validação e encerre sem marcar. Nos outros casos, lance **em paralelo** os agentes `security-reviewer` (auditoria de segurança, só leitura), `quality-reviewer` (lint, typecheck, unitários e revisão de código), `performance-reviewer` (renders, memória e GPU, consultas e tempo real sob demanda alta, e se o modo performance é respeitado) e `regression-reviewer` (e2e, mapa de impacto, contratos e testes comparados com a base; é o único que roda o e2e, porque os specs dividem o mesmo banco), definidos em `.claude/agents/`, passando a eles a base da revisão (o hook informa qual), o contexto da demanda, o pedido do usuário, os arquivos alterados e os docs de conceito tocados (pelo índice abaixo). Corrija os achados confirmados, rode as verificações de novo e marque o estado como revisado com `.claude/hooks/review-gate.sh --mark`. O resumo final ao usuário traz o veredito de cada revisor. A revisão de design (acessibilidade visual, skeletons fiéis, qualidade do design) é feita pelo próprio usuário no navegador: não há agente para isso (o `impeccable` só faz uma primeira passada, antes dele). Trocar de branch ou dar pull também muda o conteúdo: se já estava revisado, diga isso em uma linha e marque. Os últimos estados revisados ficam em `.claude/.review-state` (fora do git).

## Regras e contexto

Núcleo, sempre carregado:

@docs/ARCH.md
@docs/RULES.md
@docs/DESIGN.md

## Índice de conceitos (ler sob demanda)

Cada feature tem **um** doc com regra, implementação e design juntos. O frontmatter `paths:` de cada doc lista os arquivos da área, e `.claude/rules/<conceito>.md` é um symlink para o doc: ao ler um arquivo da área, o doc entra sozinho no contexto. Ao planejar antes de abrir código, leia o doc da área pelo índice. Mudou o comportamento de uma área: atualize o doc dela na mesma entrega (arquivos novos fora dos `paths`: amplie os globs; área nova: doc em `docs/concepts/`, linha aqui e o symlink). Nunca use `@import` dentro desses docs nem em `.claude/rules` (o import é carregado em toda sessão).

- `docs/concepts/GAME.md`: atributos, classes, perícias, combate, subida de nível, rolagens, feed, animação de dados, ping de traço/item, latência (`shared/game/{catalog,rules,dice,rolls}`, `controllers/roll`, `modules/table`).
- `docs/concepts/SHEET.md`: ficha, autosave e conflitos, imagens do personagem, inventário e traços, popout, perfil (`modules/{sheet,profile}`, `controllers/character`).
- `docs/concepts/FEATURES.md`: tags especiais e a Marca (`modules/{features,marked}`, `controllers/marked`).
- `docs/concepts/LIBRARY.md`: acesso por papel, contas, e-mail e recuperação de senha, biblioteca de fichas, pastas e `FolderTree`, as mesmas nas quatro árvores: fichas, cenas, imagens e Jornal (`modules/library`, `shared/tree` e `shared/components` na web, `controllers/{library,account,accountEmail,folderActions}`, `models/folderTree`).
- `docs/concepts/IMAGES.md`: biblioteca de imagens, assets, `LibraryImageField`, showcase (`modules/{images,showcase}`, `controllers/{imageLibrary,mediaAsset,showcase}`, `services/media`).
- `docs/concepts/JOURNAL.md`: Jornal (documentos da sessão), pastas, quem vê e revelar (`modules/journal`, `controllers/journal`, `models/journal*`).
- `docs/concepts/ARENA.md`: Arena base: cenas, tabuleiro, tokens, seleção, menu, painéis, janelas de ficha, vida e sanidade, Dano ou cura, renderer, assets e versão (`modules/arena`, `controllers/arena`).
- `docs/concepts/ARENA-TURNS.md`: ordem de turnos e iniciativa (`controllers/arenaTurn`, `useArenaTurns`, `ArenaTurnWindow`).
- `docs/concepts/ARENA-WORLD.md`: Mapa Mundi, névoa, token do grupo, transição pelas nuvens (`controllers/arenaWorld`, `shared/game/worldMap`, `useArenaWorld`).
- `docs/concepts/VFX.md`: criar ou ajustar efeitos e animações da Arena (registro, kit de energia e fluido, boas práticas, receitas); `docs/concepts/VFX-CATALOG.md`: descrição visual de cada efeito e Ultimate (só ao mexer naquele efeito).
- `docs/reference/API.md`: todas as rotas (com quem pode usar) e eventos de socket (`routes`, `realtime/{handlers,broadcasts}`). `docs/reference/SECURITY.md`: auth, sessão, permissões, API pública, socket. `docs/reference/MIGRATION.md`: Roll20 → schema. `docs/reference/DEPLOY.md`: Docker de produção, proxy, variáveis. `docs/reference/FIGMA.md`: nó do Figma → componente.
