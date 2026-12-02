# Magista RPG

Aplicação fullstack da mesa de RPG Magista: fichas dos jogadores, chat e rolagens em tempo real. Substitui a ficha customizada do Roll20 (dados serão importados depois, ver `docs/MIGRATION.md`).

Monorepo npm workspaces, Node 24 (`nvm use`):

- `apps/web`: Next 16 (App Router), React 19, Tailwind v4, Zustand 5, socket.io-client
- `apps/api`: Express 5, Socket.IO 4, Prisma 7 (Postgres), JWT em cookie httpOnly
- `packages/shared`: schemas Zod, regras do jogo, tipos e contratos (envelope, eventos de socket) usados pelos dois lados
- `e2e`: testes ponta a ponta com Playwright + axe (usa as contas do seed, nunca as fichas reais)

## Comandos (na raiz)

- `npm run db:up` sobe o Postgres (docker, porta 5434) e o storage de imagens SeaweedFS (porta 8333, só localhost) · `npm run db:migrate` · `npm run db:seed`
- `npm run dev` sobe api (:3333) e web (:3000)
- `npm run version:bump` sobe a versão do app (web): todos os assets e mídias são baixados de novo pelos aparelhos na próxima abertura
- `npm run lint` · `npm run typecheck` · `npm test` (unitários: shared, api, web) · `npm run test:e2e` (precisa de `npm run dev` e do seed) · `npm run format`
- `npm run import:roll20 -- "<pasta>" [--force] [--only "<nome>"] [--account "<login>"]` importa exports do Roll20 (`--only` só os personagens com esse nome, `--account` liga as fichas a essa conta de jogador em vez de uma conta com o nome do personagem) · `npm run import:roll20-pages -- "<pasta-pages>" [--only 2,12] [--folders nomes.json] [--folders-template] [--force]` importa as páginas (mapas, tamanho e pastas) como cenas da Arena · `npm run account:password -- "<login>" [senha]` define/gera senha
- Produção no PC do Mestre (Docker, túnel HTTPS do playit, dados separados do dev; ver `docs/DEPLOY.md`): `npm run prod:init -- <https://endereço>` · `prod:up` · `prod:down` · `prod:status` · `prod:logs` · `prod:backup` · `prod:restore -- <pasta>` · `prod:update` · `prod:cli -- <comando>` (ex.: `account:create-gm "Mestre"`, `import:roll20`)
- `npm run account:create-gm -- "<login>" [senha]` cria uma conta de Mestre (o seed só existe no dev)
- `npm run storage:dump -- "<pasta>"` · `npm run storage:restore -- "<pasta>"` backup das imagens · `npm run media:migrate-local -- "<pasta>"` sobe a antiga `MEDIA_DIR` uma vez · `npm run media:assets` move as imagens antigas para assets (WebP, miniatura, sem duplicatas), que entram na biblioteca de imagens
- Antes de concluir qualquer tarefa: lint + typecheck + test verdes; mudou fluxo de usuário, rode também `npm run test:e2e`.

## Revisão automática ao concluir uma demanda

Um hook `Stop` (`.claude/hooks/review-gate.sh`, registrado em `.claude/settings.json`) bloqueia o encerramento sempre que há mudanças de código ainda não marcadas como revisadas (só libera a continuação imediata após o bloqueio, para não entrar em loop; ao terminar de novo sem `--mark`, bloqueia outra vez). Nesse caso, lance **em paralelo** os agentes `security-reviewer` (auditoria de segurança, só leitura), `quality-reviewer` (lint, typecheck, unitários, e2e e revisão de código) e `performance-reviewer` (renders, memória e GPU, consultas e tempo real sob demanda alta, e se o modo performance é respeitado), definidos em `.claude/agents/`, passando a eles o contexto da demanda, o pedido do usuário e os arquivos alterados. Corrija os achados confirmados, rode as verificações de novo e marque o estado como revisado com `.claude/hooks/review-gate.sh --mark`. O resumo final ao usuário traz o veredito de cada revisor. A revisão de design (acessibilidade visual, skeletons fiéis, qualidade do design) é feita pelo próprio usuário no navegador: não há agente para isso. O estado revisado fica em `.claude/.review-state` (fora do git).

## Regras e contexto

@docs/ARCH.md
@docs/RULES.md
@docs/DOMAIN.md
@docs/DESIGN.md

Ler sob demanda: `docs/MIGRATION.md` (mapa Roll20 → schema) ao mexer na ficha ou em importação; `docs/SECURITY.md` ao mexer em auth, sessão, permissões, API pública ou socket; `docs/VFX.md` (boas práticas de animação, o kit de energia e fluido e as receitas de visual) ao criar ou ajustar qualquer animação da Arena; `docs/DEPLOY.md` ao mexer no deploy, no Docker de produção, no proxy ou nas variáveis.
