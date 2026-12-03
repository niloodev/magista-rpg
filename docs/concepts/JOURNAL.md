---
paths:
  - "apps/web/src/modules/journal/**"
  - "apps/web/src/app/(table)/mesa/jornal/**"
  - "apps/api/src/core/controllers/journal/**"
  - "apps/api/src/core/models/journalDocument/**"
  - "apps/api/src/core/models/journalFolder/**"
  - "apps/api/src/routes/journal/**"
  - "apps/api/src/realtime/handlers/journal/**"
  - "packages/shared/src/schemas/journal/**"
  - "e2e/tests/journal.spec.ts"
  - "e2e/support/journal.ts"
---

# Jornal (documentos da sessão)

Conceito: os documentos que os jogadores encontram na sessão (cartas, mapas, anotações), como os handouts do Roll20. O Mestre organiza em pastas, escolhe quem vê cada documento e pode revelá-lo em destaque. Código: `apps/web/src/modules/journal`, `apps/api/src/core/controllers/journal`, `apps/api/src/core/models/journal{Document,Folder}`, `apps/api/src/routes/journal`, `apps/api/src/realtime/handlers/journal`, `packages/shared/src/schemas/journal`.

## Regras

- **Documento**: título (até 80), uma imagem opcional da biblioteca de imagens (uso `journal`, os mesmos limites do mapa), o texto que os jogadores leem e as **Notas do Mestre** (só o Mestre vê). Texto simples com parágrafos (linha em branco) e `**negrito**`, como o `RichText`; até 20000 caracteres cada.
- **Pastas** aninhadas com ordem manual (a mesma regra das cenas); só o Mestre cria, renomeia, move e exclui (excluir sobe o conteúdo para a pasta de cima).
- **Quem vê**: por documento, **todos os jogadores** (vale também para contas criadas depois) e/ou as contas escolhidas ("Quem vê" no menu do documento). Sem ninguém, só o Mestre vê.
- **Revelar** (como o showcase): o Mestre escolhe **toda a mesa** ou alguns jogadores; o documento abre em destaque para quem está online, em qualquer tela da mesa, e fica um cartão no feed (só para quem recebeu) para abrir de novo. Revelar **dá acesso**: à mesa toda liga "todos os jogadores"; a alguns, soma as contas ao acesso. Revelar nunca tira acesso de ninguém. Quem estava offline já encontra o documento no Jornal.
- **Jogador**: só lê o que vê; a árvore dele mostra só as pastas que têm algum documento visível (o nome de uma pasta pode dar spoiler) e não arrasta nem tem menus. As Notas do Mestre nunca vão para o jogador.
- A imagem do documento conta como uso na biblioteca de imagens ("Documento X do Jornal"), então não pode ser excluída enquanto o documento a usa; excluir o documento não apaga a imagem.

## Implementação

Banco: `journal_folders` (model `journalFolder`, cópia da ordem de `arenaSceneFolder`), `journal_documents` (`imageKey`, `body`, `gmNotes`, `sharedWithAll`, `folderId`, `position`) e `journal_access` (`documentId`, `accountId`, como `character_access`). O model `journalDocument` lê o acesso junto (`accountIds`) e mede a imagem pelo asset (`displayKey`, largura e altura); `setAccess` e `grant` travam a linha (`FOR UPDATE`) e devolvem quem via antes. As consultas de uso da biblioteca (`mediaAsset`: `USE_COUNTS`, `countReferences`, `listUsages`, `removeUnused`, `replaceKey`) incluem `journal_documents.imageKey` (índice próprio).

Controller `core/controllers/journal` (`createJournalController`): `list` (o Mestre recebe tudo com `sharedWithAll` e `accountIds`; o jogador, `listVisibleFor` e as pastas podadas por `visibleJournalFolders` do shared), `get` (recusa com "Documento não encontrado" quem não vê, por `canSeeJournalDocument`), `create`, `update`, `setImageFromAsset` (liga pelo `imageAssets.link`, checa `imageFitsUse(asset, "journal")` e solta a anterior), `removeImage`, `setAccess` (só contas `PLAYER`), `remove`, `move`, pastas e `reveal`. Toda mudança devolve `{ value, change }`: `change` diz quem precisa recarregar (`all` quando o documento era ou ficou visível a todos; senão as contas de antes e de depois; criar documento ou pasta só avisa o Mestre; mover e renomear pasta avisam a mesa) e o quê (`documentIds` dos documentos mudados e `tree` quando a árvore muda: nome, imagem, lugar, acesso ou pasta; editar só o texto não mexe na árvore). A lista da árvore (`list`, `listVisibleFor`) lê só os campos de resumo (`SUMMARY_SELECT`, sem texto nem notas), e a existência de um documento é checada por `exists`. DTO por papel em `journal.utils` (`toJournalSummary`, `toJournalDocument`; `gmNotes` só para o Mestre). O cartão do feed (`journalCard`) é `kind: "journal"` com `document: { documentId, thumbUrl }`.

Entradas: rotas `routes/journal` (`sendJournalChange` responde só o `value` e chama `broadcastJournalChanged`), handler `realtime/handlers/journal` para `journal:reveal` (gate das rolagens, ack com o documento revelado). Em `realtime.ts`: `broadcastJournalChanged` manda `journal:changed` (`{ documentIds, tree }`) para `table:main` (com `all`) ou para `table:gm` e as salas `account:<id>`; mudar o acesso ou excluir um documento restringe ou tira do histórico do feed os cartões de revelação dele (`restrictJournalCards`, sobre `restrictJournalHistory` de `realtime.utils`), para quem perdeu o acesso não ler o título ao recarregar; `broadcastJournalReveal` manda `journal:open` à audiência sem o Mestre (`except(table:gm)`), depois o `journal:changed` e o cartão por `publishToTable` (o `roll:history` de cada jogador já é filtrado pela audiência).

Web, módulo `modules/journal`: `journalSlice` (árvore com número de carga, que ignora respostas atrasadas, e objetos reaproveitados quando nada mudou; pastas abertas salvas no `localStorage`; janelas abertas na Arena, a pilha para a frente e um lugar fixo por janela em `windowSlots`; e o documento em destaque), services `journalRequests` (HTTP e `revealJournalDocument` pelo socket), hooks `useJournalLoader` (carrega a árvore), `useJournalSync` (uma vez por página, na `JournalPage` e no `JournalWindows` da Arena, então a Arena fica em dia com qualquer aba aberta: carrega, recarrega a árvore quando `tree` vem no evento, juntando mudanças próximas em `JOURNAL_RELOAD_DEBOUNCE_MS`, e ao reconectar), `useJournalDocument` (um documento: recarrega só quando o id dele vem no evento e ao reconectar; com a cópia da revelação, não busca de novo ao abrir) e `useJournalRowsHint` (dica `j` do skeleton). Organisms: `JournalTree` (sobre o `FolderTree` de `modules/library`, com `readOnly` para o jogador), `JournalDocumentDialog` (criar e editar: título, `LibraryImageField` com `use="journal"`, texto e notas), `JournalAudienceDialog` (modo `access` ou `reveal`, com a `AccountChecklist`), `JournalFolderDialog`, `JournalReader` e `JournalDocumentView` (a imagem abre o `ShowcaseViewer` local por `journalImageShowcase`), `JournalWindows` (`FloatingWindow` por documento na Arena, até 4, cada uma no seu lugar da cascata enquanto aberta, posição salva por documento), `JournalSpotlight` (o destaque, carregado sob demanda pelo provider só quando abre), `JournalArenaTab` e os skeletons `JournalSidebarSkeleton` e `JournalPageSkeleton`. O `JournalReader` mostra o erro ("Documento não encontrado" e "Tentar de novo") também quando um documento aberto deixa de ser visível. O `JournalRevealProvider` fica no layout `(table)` (fora das janelas `/janela/`) e abre o destaque no `journal:open`; o `RollCard` abre o destaque pelo cartão. Página `JournalPage` na rota `/mesa/jornal`.

## Design

- **Na `/mesa`**: link "Jornal" (secondary sm, ícone `book-open-text`, rótulo `max-sm:sr-only`) para todos, depois de "Arena" (o skeleton tem a cópia).
- **Página `/mesa/jornal`** (`JournalPage`): o `h2` "Documentos" da árvore fica em `sr-only` (as linhas são `h3`); cabeçalho com "Mesa", o `h1` "Jornal", a descrição e "Voltar para a mesa"; abaixo, a árvore (22rem a partir de `lg`) e o leitor à direita (glass, fixo ao rolar), que sem documento mostra "Escolha um documento para ler.". Abaixo de `lg` o leitor toma o lugar da árvore e tem o ghost "Voltar ao Jornal".
- **Árvore** (`JournalTree`): para o Mestre, "Novo documento" (primary) e "Nova pasta" lado a lado; linhas `JournalRow` (miniatura quadrada 40px da imagem ou o ícone `book-open-text`, título em Cinzel e, só para o Mestre, quem vê: "Todos" ou "N jogadores" em teal com `users`, "Só você" com `lock`). O documento aberto no leitor fica dourado. Menu do documento: Abrir, Editar, Quem vê, Revelar, Excluir; da pasta: Novo documento aqui, Nova pasta aqui, Renomear, Excluir. Vazio: texto diferente para Mestre e jogador.
- **Documento** (`JournalDocumentView`): título em Cinzel dourado (só no leitor da página; nas janelas e no destaque ele está na barra de título), a imagem inteira no xadrez na proporção dela com a faixa "Ver imagem inteira" (abre o visualizador com zoom), o texto em 15px e, para o Mestre, a caixa dourada "Notas do Mestre" com `crown`.
- **Formulário** (`JournalDocumentDialog`, `Modal lg`): Título, Imagem (`LibraryImageField` paisagem), Texto (com a dica do negrito) e Notas do Mestre ("Só você vê."). Editar carrega o documento com skeleton dos campos.
- **Quem vê / Revelar** (`JournalAudienceDialog`, `Modal md`): caixa `bg-black/30` com a checkbox teal ("Todos os jogadores", com a dica de contas futuras; ou "Toda a mesa" no Revelar) e, desmarcada, a `AccountChecklist`. No Revelar, a linha teal com `key-round`: "Revelar também dá acesso ao documento (quem já via continua vendo).".
- **Destaque** (`JournalSpotlight`, `Modal lg`): o título do documento, "Revelado pelo Mestre" na descrição, o documento e, na Arena, o ghost "Abrir em janela" ao lado de "Fechar".
- **Arena**: aba "Jornal" (`book-open-text`) na barra lateral, para Mestre e jogadores, logo depois de Fichas; abrir um documento cria uma janela flutuante "Documento: X" (mínimo 340×320, 520px de largura padrão, entre os painéis e em cascata).
- **Cartão no feed**: título em dourado com `book-open-text`, subtítulo "Documento revelado à mesa" (ou "a alguns jogadores") e o botão "Abrir documento" com a miniatura; sem "rolado pelo Mestre". A dica `f` do feed marca o cartão de documento (`FEED_FLAG_DOCUMENT`) e o skeleton reserva a linha do botão.
- **Skeletons**: a árvore desenha tantas linhas quantas o primeiro nível tinha na última visita (dica `j`, padrão 3), com alça, linha de quem vê e menu só para o Mestre; o leitor tem título, moldura da imagem e linhas de texto.

## Importação do Roll20

Os handouts do Roll20 entram pelo `import:roll20-journal` (pastas, imagem pela biblioteca na pasta "Jornal" e quem vê, com os jogadores do Roll20 ligados às contas por `--player`); detalhes em `docs/reference/MIGRATION.md`. Em produção foram importados os 43 documentos de "005 - Documentos" (2026-12-02).

## Backlog

- Converter o texto em HTML dos handouts (`notes` e `gmnotes`) para texto simples com `**negrito**` quando um export trouxer texto.
