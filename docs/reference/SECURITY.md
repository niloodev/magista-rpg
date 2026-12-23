---
paths:
  - "apps/api/src/middlewares/**"
  - "apps/api/src/core/controllers/auth/**"
  - "apps/api/src/core/services/auth/**"
  - "apps/api/src/core/controllers/accountEmail/**"
  - "apps/api/src/core/models/accountToken/**"
  - "apps/api/src/core/services/mail/**"
  - "apps/api/src/cli/setEmails/**"
  - "apps/api/src/cli/cli.utils.ts"
  - "apps/api/src/core/services/env/**"
  - "apps/api/src/realtime/realtime.auth.ts"
  - "apps/api/src/realtime/realtime.ts"
  - "apps/api/src/routes/auth/**"
  - "apps/api/src/cli/setPassword/**"
  - "apps/api/src/cli/createGm/**"
  - "packages/shared/src/schemas/auth/**"
  - "apps/web/src/modules/auth/**"
  - "e2e/tests/auth.spec.ts"
  - "e2e/tests/password-reset.spec.ts"
---

# Segurança

Auditoria feita em 2026-11-14 (branch `feat/character-sheet`). Ler ao mexer em autenticação, sessão, permissões, rotas públicas ou socket.

## Controles

- **Força bruta e password spraying no login**: 10 falhas por IP + login e 30 falhas por IP a cada 15 min (429); limite geral de 600 req/min por IP (onde: `middlewares/rateLimit`)
- **Troca de senha por quem pegou a sessão**: `PUT /auth/password` exige a senha atual (argon2), 5 falhas por conta a cada 15 min (429); nova senha com mínimo de 10 e diferente da atual; ao trocar, `sessionVersion` sobe (todas as outras sessões caem), os sockets da conta são derrubados (`disconnectAccount`) e só a aba que trocou recebe um cookie novo; resposta com `Cache-Control: no-store` (onde: `auth.changePassword`, `middlewares/rateLimit`)
- **Recuperação de senha por e-mail**: token de 32 bytes aleatórios, só o sha256 no banco (`account_tokens`), um vivo por conta e tipo (pedir outro anula o anterior), apagado no uso (dois usos ao mesmo tempo: só um vale); vale 30 min (senha) ou 24 h (e-mail). O token vai no fragmento da URL (`#token=`), que não chega a servidor, log nem `Referer`, e o link sai do `WEB_ORIGIN`, nunca do `Host`. Só e-mail confirmado recebe link de senha; a confirmação pede um clique, para leitores de e-mail que abrem links não gastarem o token. Redefinir sobe o `sessionVersion`, derruba os sockets e avisa por e-mail; trocar a senha (no Perfil, pelo link ou pelo CLI) anula os links de senha e qualquer troca de e-mail pendente, para quem descobriu a senha não retomar a conta depois; só a primeira confirmação do e-mail da própria conta continua valendo (`revokeAccountLinks`). O link de senha só vale se ainda for o e-mail confirmado. A página tira o token da barra de endereço e do histórico ao abrir e o guarda só em memória (`useLinkToken`) (onde: `accountEmail`, models `accountToken` e `account`)
- **Enumeração de contas pela recuperação**: `POST /auth/password/forgot` responde sempre a mesma mensagem e faz a busca e o envio em segundo plano, então nem o tempo revela a conta; o limite de 5 pedidos por e-mail a cada 15 min conta também e-mails que não existem (onde: `accountEmail.requestPasswordReset`, `middlewares/rateLimit`)
- **Troca de e-mail por quem pegou a sessão**: exige a senha atual (5 falhas por conta a cada 15 min, somadas às da troca de senha); o e-mail antigo continua valendo até o novo ser confirmado e recebe um aviso já no pedido e outro na troca (onde: `accountEmail.changeEmail`)
- **Privacidade do e-mail**: nunca entra no `IAccount` (sessão, presença, lista de contas do Mestre); só a própria conta lê o seu em `GET /auth/email` (onde: model `account`, `toContact`)
- **SMTP**: em produção sempre com TLS (`SMTP_SECURE` ou STARTTLS obrigatório); textos dos e-mails escapados no HTML; falha de envio vai para o log sem endereços (`describeMailError`) (onde: `core/services/mail`)
- **Enumeração de contas pelo tempo**: Login inexistente também executa argon2 (`verifyAgainstDummy`); mensagem de erro única (onde: `core/controllers/auth`)
- **Senhas**: argon2id; senhas geradas com `crypto.randomInt`; nunca retornadas nem logadas (onde: `core/services/auth`)
- **Roubo ou reuso de sessão**: JWT HS256 fixado, cookie httpOnly + SameSite=Lax, `Secure` obrigatório em produção; `sessionVersion` revoga tudo no logout e na troca de senha (onde: `core/services/auth`, `env`)
- **Papel ou conta desatualizados no token**: Papel e existência da conta lidos do banco a cada requisição e conexão de socket; se o banco falha, a resposta é 503 (ou `unavailable` no socket) sem apagar o cookie: só sessão inválida de verdade dá 401 (onde: `requireAuth`, `realtime.auth`)
- **Acesso a ficha alheia**: Jogador só lê, escreve e rola com fichas liberadas para a conta (`character_access`, consultado no banco a cada requisição por `canAccessCharacter`); Mestre todas. Ao mudar ou excluir acesso, os sockets da conta saem da sala `character:<id>` na hora (`syncCharacterAccess`) (onde: controllers, `realtime.ts`)
- **Biblioteca e contas**: Pastas, ordem, criar/renomear/excluir ficha, acesso e contas são só do Mestre (checado no controller, 403 para jogador); acesso só aceita contas `PLAYER` existentes; mover pasta para dentro dela mesma ou de descendente é recusado; senha de conta nova (gerada ou digitada, mínimo 10) volta uma única vez com `Cache-Control: no-store` (onde: `character`, `library`, `account`)
- **Jogador inflando nível, máximos ou atuais**: `touchesGmOnlyFields` recusa (403) mudança de classe, nível e máximos; subir o atual acima do máximo é recusado (`raisesAboveMaximum`; o que o Mestre já deixou acima pode ficar ou baixar); subida de nível só pelo Mestre e rolada no servidor (onde: `character`, `roll.levelUp`)
- **Salvamento antigo desfazendo outro (corrida)**: Concorrência otimista: PUT exige `baseUpdatedAt`, gravação condicional (`updateMany where updatedAt`), 409 em conflito; o cliente mescla os campos do Mestre e tenta de novo (onde: `character`, model `updateSheet`, `SheetPage.hook`)
- **Rolagem forjada**: Dados rolados no servidor a partir da ficha salva; cliente só diz o que rolar (onde: `roll`)
- **Flood de rolagens**: 6 rolagens a cada 5s por conta (somando todos os sockets dela) (onde: `realtime/handlers/rolls`)
- **Arena: mexer no que não controla**: Jogador só vê a cena ativa sem tokens ocultos e só move tokens das fichas liberadas para a conta (acesso lido no banco a cada movimento); NPC, token oculto ou de outra cena respondem "não encontrado" ou "não controla". Jogador cria só tokens de fichas liberadas para a conta (acesso lido no banco), só na cena ativa e sempre visíveis (NPC só Mestre, ficha alheia responde `ownSheetsOnly` 403), e remove só tokens visíveis da cena ativa que controla (lote com qualquer token alheio é recusado inteiro). Editar e ocultar tokens, cenas, mapas e a cena ativa: só Mestre, checado no controller. Eventos de token oculto ou de cena em preparo vão só para `table:gm` (onde: `core/controllers/arena`, `realtime.ts`)
- **Flood de movimento na Arena**: 12 mensagens de movimento por segundo por conta (com ack de erro; não há prévia ao vivo durante o arraste), cada uma com até 50 tokens sem repetir; num grupo misto só os tokens que a conta controla são gravados, o resto volta em `refused`; posição validada entre 0 e 20000 (onde: `realtime/handlers/arena`)
- **Arena: status e Aplicar mudança**: Vida e sanidade não entram no `IArenaToken`: o `GET /arena` filtra `statuses` por `canSeeTokenStatus` (Mestre, acesso à ficha, contas do token ou público) e `statusAccess` vai só ao Mestre; `arena:status` sai só para as salas autorizadas (`statusEmits`), quem perde a permissão recebe `status: null`, e `arena:character-status` exclui `table:gm` e `character:<id>`. `arena:apply` (qualquer conta, decisão do Mestre): 6 a cada 5 s por conta, até 100 tokens sem repetir, valor de 1 a 999, efeito só do catálogo; o jogador só atinge tokens visíveis da cena ativa e só usa como atacante um token que controla (acesso lido no banco); escrita com trava de linha e o resultado limitado a `SHEET_LIMITS.resource`, então a ficha nunca fica inválida. Permissões de status (`PATCH /arena/tokens`) só Mestre, contas validadas como `PLAYER` (onde: `core/controllers/arena`, `realtime.utils`, `realtime/handlers/arena`)
- **WebSocket de outro site**: `allowRequest` aceita só `WEB_ORIGIN`; CORS restrito com credenciais (onde: `realtime.ts`, `app.ts`)
- **Upload de mapa ou imagem de NPC**: Só Mestre (recusado antes de ler o corpo); mapa até 60 MB (regravado em WebP pelo `sharp`, com limite de pixels), imagem de token até 8 MB, tipo pela assinatura (PNG, JPEG, WEBP, GIF); guardados como assets `media/<uuid>/full.<ext>` e `thumb.webp` (um por conteúdo, pelo sha256), que ficam na biblioteca de imagens até o Mestre excluí-los (recusado enquanto algo aponta para eles e por alguns segundos depois de uma imagem ser ligada a algo, `LINK_GRACE_SECONDS`) (onde: `routes/arena`, `core/services/media`)
- **CSRF**: API só aceita JSON (corpo de formulário não é lido), exceto o upload de imagens (multipart sempre em `PUT`, inclusive `PUT /images` da biblioteca, que formulário de outro site não faz e o CORS barra) e cookie SameSite=Lax (onde: `app.ts`)
- **Biblioteca de imagens**: Só Mestre em todas as rotas `/images` (papel checado no controller; o envio recusa antes de ler o corpo); envio de até 60 MB com tipo pela assinatura e limite de lado e pixels antes do `sharp`; o nome do arquivo vira só o nome exibido (sem caminho, até 80 caracteres); `folderId` e ids validados por Zod; usar uma imagem da biblioteca (`.../asset`) checa o limite do uso (`imageFitsUse`) e, no token, que é NPC; excluir recusa imagem em uso (onde: `core/controllers/imageLibrary`, `routes/images`)
- **Showcase vazando para quem não devia**: Só o Mestre mostra e encerra (`showcase:show`/`stop`, gate das rolagens); contas da audiência validadas como `PLAYER`; `showcase:open`, `showcase:close` e o cartão do feed vão só para `table:main` ou para `table:gm` e as salas `account:<id>` escolhidas; o `roll:history` de cada jogador é filtrado (`historyFor`); `showcase:active` só ao Mestre; sem título, o cartão diz "Imagem do Mestre" (o nome do arquivo nunca vai aos jogadores, só a URL com UUID) (onde: `core/controllers/showcase`, `realtime.ts`)
- **Jornal vazando para quem não devia**: Só o Mestre cria, edita, move, libera, revela e exclui (checado no controller, 403); acesso e revelação só aceitam contas `PLAYER` existentes; o jogador lê só documentos liberados para todos ou para a conta (consultado no banco a cada requisição, 404 para os outros), as Notas do Mestre nunca entram no DTO do jogador, e a árvore dele só traz as pastas que têm algum documento visível (`visibleJournalFolders`). `journal:open` e o cartão vão só às salas escolhidas (nunca a quem não recebeu acesso); `journal:changed` não leva dados, só pede o fetch (que é filtrado). Revelar usa o gate das rolagens (onde: `core/controllers/journal`, `realtime.ts`, `realtime/handlers/journal`)
- **Cookie do modo performance**: `magista-perf` só guarda `low` ou `full` (qualquer outro valor é ignorado no servidor), sem `httpOnly` de propósito; não dá permissão nenhuma (onde: `core/services/performance`, `app/layout.tsx`)
- **Vazamento pelo cookie de dicas de layout**: `magista-hints` (base64url, sem `httpOnly` de propósito, lido no servidor para desenhar o skeleton certo) guarda só papel, **tamanhos** de login e nomes, números de classe/nível/pastas e quantidades; nunca ids, nomes, logins ou segredos. Validado no servidor (valor acima de 3000 caracteres é ignorado; só o objeto já validado vai para o cliente) e limitado ao ler, não dá permissão nenhuma (o papel real vem do `/auth/me`), apagado no logout e quando a sessão fica anônima (onde: `modules/shell/providers/SkeletonHintsProvider`)
- **XSS**: React escapa tudo; nenhum `dangerouslySetInnerHTML`; texto rico (`**negrito**`) montado como texto puro (onde: `RichText`)
- **Entrada inválida**: Zod em todas as entradas (login, ficha, rolagem, subida de nível, env); ids validados como UUID antes do banco; corpo JSON limitado a 1 MB; formulários da web validam com os mesmos schemas e limites (`SHEET_LIMITS`) (onde: shared + controllers)
- **Vazamento em erros**: Handler final responde mensagem genérica; erros 4xx (404 da mídia, 413) sem stack no log; detalhes de 5xx só no log do servidor (onde: `errorHandler`)
- **Cabeçalhos**: `helmet` na API (CORP `same-site`; só `/media` é `cross-origin`); nosniff, X-Frame-Options DENY, Referrer-Policy e Permissions-Policy no site (onde: `app.ts`, `next.config.ts`)
- **Path traversal na mídia**: `/media/*` só serve chaves no formato gerado pela API (`isMediaKey`: `characters/<uuid>/<avatar|art>-<uuid>.<ext>` ou `legacy/...`, `arena/maps|tokens/...` e os assets `media/<uuid>/full.<ext>` e `media/<uuid>/thumb.webp`); importador e CLIs recusam links simbólicos (onde: `core/services/media`)
- **Sessões após reset de conta**: `sessionVersion` incrementado no logout, na troca de senha e no `upsertAccount` (seed e import) (onde: models `account`)
- **e2e apagando dados reais**: e2e só roda contra API local (`E2E_ALLOW_REMOTE=1` só em ambiente de teste) e só reseta o personagem do seed (onde: `e2e/support/env.ts`)
- **Dados viciados em produção**: `DEV_FORCED_D20` ignorado quando `NODE_ENV=production` (onde: `roll.ts`)
- **Acesso rápido sem senha**: `POST /auth/quick-login` só é registrada com `DEV_QUICK_LOGIN=true` e só aceita chamadas de loopback (127.0.0.1/::1); `npm start` força `NODE_ENV=production`; o env recusa subir em produção com ele ligado e o controller ainda checa `NODE_ENV`; só entra nas contas de seed e confere o papel (onde: `auth.ts`, `env.schemas.ts`)

## Pontos conhecidos (aceitos por enquanto)

- **Troca de conta em outra aba do mesmo navegador**: ao voltar de uma queda, a aba confere de quem é a sessão antes de reenviar rascunhos, mas uma edição feita nos instantes antes dessa resposta ainda pode sair com a conta nova. O servidor aplica sempre as permissões da conta logada. Aceito: segurar o envio faria perder edição.

- **Rascunho de ficha na memória depois de sair**: uma edição que não conseguiu ser salva fica na memória da aba até alguém entrar. Só a conta que a escreveu a recebe de volta; com outra conta ela é descartada. Não vai para o armazenamento do navegador nem aparece na tela.

- **Imagens da biblioteca ficam públicas por UUID até serem excluídas**: assets não são mais apagados sozinhos quando nada aponta para eles (a biblioteca guarda tudo o que foi enviado); como qualquer mídia, servem sem login por URL com UUID não adivinhável. Só o Mestre envia, então nenhum jogador enche o disco. Aceito: é o que a biblioteca pede; o Mestre exclui o que não quer mais.

- **Aplicar mudança revela o valor aplicado**: o `arena:effect` mostra à mesa a quantidade de dano ou cura (para a animação), nunca o status; e o jogador descobre se um token visível tem vida ou sanidade definida pelo erro "Este token não tem vida definida". Aceito: o valor aplicado é o que a própria mesa declarou.

- **Chamado da Marca**: só um chamado pendente por vez para o grupo (decisão de jogo). Um jogador com acesso a um Marcado pode propor e cancelar em sequência e prender o chamado, limitado pelo mesmo gate das rolagens (6 ações a cada 5 s por conta); afeta só o próprio grupo e o Mestre pode encerrar ou tirar a tag.

- **Névoa do Mapa Mundi é só visual**: a imagem do Mapa Mundi é fixa no app (`/arena/world-map.jpg`, pública como qualquer arquivo do `public/`) e a máscara da névoa vai para todos os jogadores (eles desenham as nuvens). Um jogador curioso consegue abrir a imagem inteira. Aceito: a imagem fixa no código foi pedido do Mestre; segredo de verdade continua nas cenas (mídia com UUID). Só o Mestre pinta a névoa e põe o mundo no ar (checado no controller `arenaWorld`); o jogador só move o token do grupo, e só com o Mapa Mundi no ar. Frequência: o pincel (`arena:world-paint`, só Mestre) tem gate próprio de 24 lotes por segundo por conta, até 64 pontos por lote, e o movimento do grupo (`arena:world-move`) usa o mesmo gate do movimento de tokens. Com o mundo no ar o jogador recebe `activeSceneId: null` (a cena guardada só o Mestre conhece).

- **Mapas de todas as cenas para qualquer conta**: `GET /arena/maps` devolve as URLs (sem nomes) dos mapas de todas as cenas, inclusive as fora do ar, para a tela de carregamento pôr tudo no cache e as trocas de mapa serem suaves. Aceito pela mesa (regra de negócio): ver um mapa antes não é segredo; tokens, nomes e névoa das cenas continuam só com o Mestre.

- **Mídia pública**: avatar e arte não exigem login; as URLs têm UUID (não adivinháveis) e mudam a cada envio.
- **Upload de imagens**: só o Mestre (`PUT`/`DELETE /characters/:id/images/:kind`, `PUT /images` da biblioteca com até 60 MB, papel checado na rota antes de ler o arquivo e de novo no controller); um arquivo de até 8 MB em memória; o tipo vem da assinatura dos bytes (PNG, JPEG, WEBP, GIF; SVG nunca), nunca do nome ou do mimetype; servido com `nosniff`, `Content-Security-Policy: default-src 'none'; sandbox`. O storage (SeaweedFS) escuta só em 127.0.0.1 e só a API tem a credencial.
- **Histórico de rolagens em memória**: some quando a API reinicia; vai para o banco junto com o chat.
- **Sem CSP no site**: o Next usa scripts inline; uma Content-Security-Policy com nonce fica para depois do deploy.
- **Produção no PC do Mestre** (`docs/reference/DEPLOY.md`): o túnel do playit repassa o TLS cru e o Caddy o termina no `127.0.0.1:443` com certificado Let's Encrypt (TLS-ALPN); site e API na mesma origem (API em `/api`), então o cookie `Secure` e `SameSite=Lax` e o `WEB_ORIGIN` do socket valem sem CORS entre sites. Caddy, banco e storage só escutam no localhost (a LAN não passa por fora do túnel); segredos aleatórios no `.env.production` (gitignored, `prod:init`); containers sem root. `TRUST_PROXY=1` e o Caddy sem `trusted_proxies`: um `X-Forwarded-For` mandado pelo cliente é descartado, então o IP não é forjável, mas todos os jogadores aparecem com o IP do agente do playit e dividem os limites por IP (o IP real só viria com PROXY protocol).
- **Dependências de desenvolvimento**: `npm audit` aponta 7 avisos moderados no `minimatch` usado pelo typescript-eslint (só lint, não vai para produção). Produção (`npm audit --omit=dev`, 2026-12-22): 4 altas, todas pela CLI do Prisma: `effect` (ReDoS em `Schema.TemplateLiteral`, puxado pelo `@prisma/config`) e `mysql2` (a API usa Postgres); a CLI só roda em generate, migração e seed, não recebe entrada de usuário e o runtime da API não usa nenhum dos dois. A correção do npm rebaixa o Prisma para a 6 (quebra); acompanhar a próxima versão do Prisma.
- **Limites em memória**: o limitador de tentativas e o de rolagens vivem no processo; com mais de uma instância da API, trocar por um store compartilhado (ex.: Redis).

- **Socket aberto após reset de senha pelo CLI**: o `setPassword` revoga as sessões HTTP, mas um socket já conectado só cai quando reconectar (o logout pela tela derruba na hora). Revalidar a conta a cada `roll:request` se isso virar problema.
- **Campos livres para o jogador**: atributos, bônus de CA dos itens e Aberturas são editáveis pelo jogador, como no Roll20. Classe, nível e máximos são só do Mestre.
- **E-mail já em uso é dito a quem está logado**: ao trocar o próprio e-mail, um jogador descobre se aquele endereço é de outra conta (sem saber qual), com no máximo 5 tentativas a cada 15 min e a senha atual. Aceito: sem o aviso a pessoa esperaria um link que nunca chega.
- **Pedir links em nome de outro**: quem souber o e-mail confirmado de alguém pode mandar até 5 links de redefinição a cada 15 min para a caixa dela (e anular o link anterior), mas nunca vê o link.
- **Bloquear o "esqueci a senha" de todos**: em produção todos dividem o IP do túnel, então 60 pedidos em 15 min travam novos pedidos de link para a mesa inteira. Quem já tem o link não é afetado (limite próprio de 300 por IP) e o Mestre ainda troca a senha pelo CLI.
- **E-mail digitado errado pelo Mestre**: quem receber o link por engano consegue confirmar o endereço e depois redefinir a senha daquela conta. Aceito: exigir login para confirmar atrapalharia quem abre o link em outro aparelho. O Mestre confere a lista com `account:emails --dry-run`, que destaca a troca de e-mail já confirmado, e corrige gravando o endereço certo, o que anula o link errado.
- **`account:password` não avisa por e-mail**: é o Mestre quem troca, na linha de comando; os links de senha pendentes são anulados.
- **Senha por argumento no CLI**: `account:password -- "<login>" <senha>` deixa a senha no histórico do shell; prefira a senha gerada.
- **Edição simultânea fora dos campos do Mestre**: quando Mestre e jogador editam a mesma ficha ao mesmo tempo, a aba do jogador aplica os campos do Mestre (classe, nível e máximos) sobre o rascunho e a aba do Mestre mantém o rascunho dele; nos demais campos vence o último a salvar. O servidor checa a versão antes das permissões (409 antes de 403) e grava ancorado na versão lida do banco.

## Checklist para mudanças

1. Rota nova: quem pode usar? Checar no controller e documentar na lista de rotas em `docs/reference/API.md`.
2. Entrada nova: schema Zod no shared, validado no controller.
3. Evento de socket novo: tipado em `contracts/socket.events.ts`, autorização no handler, pensar em limite de frequência.
4. Env nova: schema em `core/services/env` + `.env.example` + tabela do README.
5. Teste unitário do controller (inclusive o caminho negado) e, se for fluxo de usuário, spec e2e.
