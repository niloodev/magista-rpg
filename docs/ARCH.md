# Arquitetura

Adaptada de [niloodev/vee](https://github.com/niloodev/vee) (`docs/ARCH.md`): MVC + Atomic Design, independente de stack. O vee não tem backend de rede; aqui o mesmo MVC vive em `apps/api`, e a web consome a API.

## Camadas e regra de dependência

Dependências apontam sempre para baixo. Nunca importe de uma camada acima.

**Web (`apps/web/src`)**

```
app/                 ENTRY: rotas Next finas (page.tsx só renderiza a page do módulo)
modules/<feature>/   FEATURE: fatia vertical (components, hooks, services, store, providers)
core/                INFRA da UI: services (http, socket), providers globais, estilos/tokens
shared/              FOLHA: componentes atômicos reutilizáveis, hooks, conferência de arquivos (`files`), regras da árvore de pastas (`tree`), endereços das páginas (`routes`), catálogo de efeitos (`arenaEffects`) e tipos genéricos (não importa modules)
```

- `core/providers/providers.tsx` é o único arquivo de `core` que pode importar `modules`.
- Um módulo pode importar outro módulo apenas pelos barrels públicos (ex.: `@/modules/shell/store`) e só os que vêm **antes** dele nesta ordem: `shell`, `auth`, `marked`, `features`, `showcase`, `profile`, `images`, `journal`, `library`, `table`, `sheet`, `arena`, `loading`. O ESLint cobra (`apps/web/eslint.layers.mjs`; módulo novo entra na lista). Precisou de algo de cima? O que é comum desce para `shared` (ou para o `shell`, quando depende do store ou do socket).
- `modules/shell/store/appSlice` compõe os slices de todos os módulos e por isso importa os `store` de cima; nada mais do `shell` faz isso.
- `modules/loading` tem o `RouteSkeleton`, que escolhe o skeleton da página que está abrindo.

**API (`apps/api/src`)**

```
routes/<recurso>/    ENTRY HTTP: chama o controller e traduz o envelope em status (mapa ERROR_STATUS em *.constants)
cli/<comando>/       ENTRY de linha de comando (importRoll20, importRoll20Pages, mediaAssets, setEmails, setPassword, storage): lê argumentos e chama controllers (storage fala direto com o service de mídia: dump, restore, migrate-local)
realtime/            ENTRY Socket.IO: auth do handshake, o que chega em handlers/<dominio>/ e o que sai em broadcasts/<assunto>/ (emitter guarda o servidor)
core/controllers/    borda do domínio: valida (Zod do shared), chama models por interface, devolve envelope (exceção: mediaAsset é um orquestrador interno de model + service de mídia, sem envelope, usado pelos outros controllers e pela CLI via `@/core/controllers/mediaAsset`)
core/models/         acesso a dados (Prisma) + mapeamento linha ↔ DTO (*.utils.ts); mediaAsset e mediaFolder são a biblioteca de imagens; accountToken guarda os links de uso único dos e-mails
core/services/       infra: database (Prisma), auth (argon2/JWT), env (Zod), mail (SMTP com nodemailer e os textos dos e-mails), media (storage S3 local, SeaweedFS: mediaStorage + characterImages + arenaImages + assetFiles com optimizeMap e makeThumbnail, servido em /media), roll20 (conversão pura do export), dice (`serverRandomInt`, o dado do servidor das rolagens e da iniciativa)
middlewares/         requireAuth (sessão + papel lidos do banco), rateLimit (login, senha, e-mails e API), sameOrigin (recusa alteração vinda de outro site), errorHandler
```

Fluxo: `route → controller → model → services/database`. Routes e handlers nunca tocam Prisma.

Produção (`docs/reference/DEPLOY.md`): um Caddy na frente põe a API em `/api` (tirando o prefixo) e a web no resto, na mesma origem; a web é compilada com `NEXT_PUBLIC_API_URL=/api` e o socket conecta na própria origem em `/api/socket.io` (`socketTarget` em `core/services/socket`; no dev a URL absoluta segue igual). A web sai como Next `standalone`.

Rotas HTTP e eventos de socket, com quem pode usar cada um: `docs/reference/API.md`.

Sessão: JWT HS256 em cookie httpOnly com `{ sub, ver }`; `ver` é o `sessionVersion` da conta, incrementado no logout e na troca de senha, o que invalida todos os tokens emitidos. Detalhes em `docs/reference/SECURITY.md`.

**Shared (`packages/shared/src`)**: `schemas/<entidade>/` (Zod é a fonte da verdade; tipos via `z.infer`) e `contracts/` (envelope `ControllerResult`, eventos de socket tipados). Regras puras do jogo entram aqui (ex.: modificador, proficiência) para rodar igual no front e no back.

## Envelope e erros

```ts
type ControllerResult<T, E extends string> = { message: string; payload: T } | { error: E };
```

- Cada controller tem `<x>.errors.ts` com o catálogo (mensagens em PT, exibíveis ao usuário) e `type XError`.
- Teste de falha: `isErrorResult(result)` (de `@magista/shared`).
- A API responde sempre nesse formato; a web (`apiRequest`) devolve o mesmo envelope.
- Services de feature na web: os de ação (login, rolagem) retornam `{ ok: true } | { ok: false; error }` e atualizam o store; os de dados (`fetchCharacter`, `saveSheet`, `levelUp`...) devolvem o envelope `ControllerResult` e quem atualiza o store é o hook da página.
- Salvamento da ficha (autosave, `flush`, reconciliação de conflitos): `docs/concepts/SHEET.md`.

## Anatomia de unidade (componente, hook, service, slice, model, controller)

Toda unidade é uma pasta e só é acessada pelo seu `index.ts`.

| Arquivo          | Papel                                                                                                                   |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `X.tsx`          | View: só marcação; desestrutura o retorno do hook. `export function X`, nunca default (exceto arquivos de rota do Next) |
| `X.hook.ts`      | Lógica: um `useX()` que retorna dados, flags e handlers                                                                 |
| `X.types.ts`     | `XProps`, `XHookProps`, tipos locais                                                                                    |
| `X.constants.ts` | Valores fixos: mapas de classes por variante, textos, tempos, polígonos                                                 |
| `X.utils.ts`     | Funções puras auxiliares                                                                                                |
| `X.context.tsx`  | Context + provider + accessor com guarda (stores)                                                                       |
| `X.test.ts`      | Testes (Vitest) ao lado da unidade                                                                                      |
| `subcomponents/` | Filhos usados só por este pai, mesma anatomia, com barrel próprio                                                       |
| `parts/`         | Partes de uma unidade grande (controller, serviço, hook), usadas só por ela, cada uma na sua pasta                      |
| `index.ts`       | API pública: `export * from "./X"; export type ...`                                                                     |

Nomes: componentes/pages/providers em `PascalCase/`; hooks, services e slices em `camelCase/`; arquivos de domínio em minúsculo (`account.ts`, `account.types.ts`). Interfaces de domínio com prefixo `I` (`IAccount`, `IAccountModels`, `IAuthController`), constantes em `UPPER_SNAKE`, catálogos `xErrors`, slices `createXSlice` e `defaultXState`.

## Atomic Design (web)

- `atoms`: burros, guiados por props (Button, Input, Icon, Text, Divider).
- `molecules`: composições pequenas, podem ter hook (FormField, PasswordField, Panel).
- `organisms`: regiões inteiras de tela (LoginPanel, LoginBackground, PresencePanel, SessionGate).
- `pages`: compõem organisms, providers e estado; chamadas pelo `app/`.
- UI genérica vai em `shared/components/<nível>`; UI de uma feature em `modules/<f>/components/<nível>`. Cada nível usado tem barrel (não é preciso criar níveis vazios).
- O Figma (página 🧩 Componentes) já está organizado nesses níveis; ver `docs/reference/FIGMA.md` para o mapa nó → componente.

## Estado (web)

Zustand 5 com slices: cada feature tem `store/<x>Slice/` (`XState`, `XActions`, `defaultXState`, `createXSlice`). `modules/shell/store/appSlice` combina todos em `createAppStore()` e expõe `useApp(selector)` via context (store criado uma vez por montagem, nada de singleton global). Dados assíncronos ficam como `{ status: LoadStatus, data }`. Ao trocar de conta ou sair, `setSession` volta todos os slices ao padrão (`appSlice.utils`): slice novo entra lá também; só sobra o rascunho de ficha ainda não salvo, que só a conta que o escreveu recebe de volta. Só um 401 encerra a sessão na web (`ApiResult.status`); API fora do ar mostra "Tentar de novo" (`SessionGate`) e a mesa tenta reconectar sozinha. Depois de uma queda, a mesa confere de quem é a sessão antes de se dar por conectada: se outra conta entrou por outra aba, a página recomeça com ela. Respostas que chegam depois da troca são recusadas (`currentAccountId`).

Na web existe um único socket por aba, criado por `modules/table/providers/TableSocketProvider` (layout `(table)`) e lido com `useTableSocket()` (`modules/shell/realtime`, com os textos e tempos comuns das respostas).

Cada feature (estado, services, eventos e telas) está descrita no doc do seu conceito; o índice está no `CLAUDE.md`.

## Tempo real

- Socket.IO autenticado pelo mesmo cookie de sessão (`realtime/realtime.auth.ts`). Só o transporte `websocket` é aceito, no cliente e no servidor.
- Eventos tipados em `packages/shared/src/contracts/socket.events.ts` (`ServerToClientEvents`, `ClientToServerEvents`, `SocketData`). Todo evento novo nasce ali.
- Salas: `table:main` (mesa), `table:gm` (Mestre), `character:<id>` (sockets de todas as contas com acesso à ficha; entram ao conectar e são sincronizados por `syncCharacterAccess` quando o acesso muda ou a ficha é excluída) e `account:<id>` (para derrubar sockets no logout e avisar a conta).
- Handshake só aceito da origem `WEB_ORIGIN`; cada socket tem limite de rolagens (6 a cada 5s).
- Handlers em `realtime/handlers/<dominio>/` chamam controllers, nunca models.
- Lista completa de eventos e destinos: `docs/reference/API.md`. Rolagens (servidor, ack, revelação): `docs/concepts/GAME.md`.

## Testes

- **Unitários (Vitest)**: arquivo `X.test.ts` ao lado da unidade em `packages/shared`, `apps/api` e `apps/web` (funções puras, controllers com dependências falsas, slices do store).
- **Models no Postgres (Vitest)**: `X.db.test.ts` ao lado do model, só com `npm run test:db` (precisa de `npm run db:up`). Recria do zero o banco `magista_test` no Postgres do dev e aplica as migrações; recusa qualquer banco que não seja local e terminado em `_test`. Mudou SQL cru ou a ordem das pastas: rode.
- **E2E (Playwright + axe)**: workspace `e2e/`, um spec por fluxo de funcionalidade (`auth`, `password-reset`, `sheet`, `sheet-reorder`, `library`, `access`, `images`, `window`, `modals`, `rolls`, `ping`, `profile`, `levelup`, `marked`, `arena`, `arena-gm`, `arena-tokens`, `arena-sheets`, `arena-token-status`, `arena-token-figure`, `arena-player-tokens`, `arena-turns`, `arena-world`, `errors`, `sheet-effects`, `images-library`, `images-picker`, `showcase`, `journal`, `a11y`; dois projetos no `playwright.config.ts`: `arena`, com WebGL por SwiftShader, só para os specs que abrem a Arena, e `telas`, sem GPU, para os outros; spec novo que abrir a Arena entra em `WEBGL_SPECS`); nada de medir layout ou skeleton no e2e (isso fica com a revisão visual do usuário). O `global-setup` reseta a ficha do personagem de teste do seed via API. Rolagens determinísticas no e2e: interceptar o WebSocket (`routeWebSocket`) em vez de depender da sorte. Specs que abrem uma segunda conta com `browser.newContext()` importam o `test` de `e2e/support/test.ts`, que fecha esses contextos ao fim de cada teste (senão as páginas antigas seguem vivas e pesam no resto da suíte). `holdApi` (`e2e/support/hold.ts`) segura requisições quando um teste precisa de um estado intermediário (e serve para ver skeletons ao conferir o visual).

- **CI (GitHub Actions, `.github/workflows/ci.yml`)**: em todo PR e push na `main`, sem segredos: formatação, lint, typecheck e unitários; models no Postgres; e build da API e da web. O e2e não roda lá (precisa das fichas importadas e leva perto de meia hora): quem o roda é o `regression-reviewer`, na máquina do dev.

## Definition of Done

- Pasta por unidade, acesso só pelo `index`.
- View sem estado, efeito ou handler inline com lógica.
- Tipos em `.types`, valores fixos em `.constants`.
- Imports com alias `@/` e por barrel; relativo só dentro da própria pasta.
- Controller valida com schema do shared, chama model pela interface, devolve envelope com erro do catálogo.
- Entry (rota, handler) fino.
- Regra de dependência respeitada.
- Todo carregamento da API com skeleton fiel ao componente (`docs/RULES.md`), validado na revisão visual do usuário.
- `npm run lint`, `npm run typecheck`, `npm test` verdes (e `npm run test:e2e` quando o fluxo de usuário mudou).

## Anti-padrões

Pastas técnicas globais (`utils/` solto, `helpers/`), store singleton global, view ou route acessando persistência, tipos escritos separados da validação, lógica de regra do jogo duplicada entre web e api.
