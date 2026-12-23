---
paths:
  - "apps/web/src/modules/images/**"
  - "apps/web/src/modules/showcase/**"
  - "apps/api/src/core/controllers/imageLibrary/**"
  - "apps/api/src/core/controllers/mediaAsset/**"
  - "apps/api/src/core/controllers/showcase/**"
  - "apps/api/src/core/models/mediaAsset/**"
  - "apps/api/src/core/models/mediaFolder/**"
  - "apps/api/src/core/services/media/**"
  - "apps/api/src/routes/images/**"
  - "apps/api/src/routes/media/**"
  - "apps/api/src/realtime/handlers/showcase/**"
  - "apps/api/src/realtime/broadcasts/showcase/**"
  - "apps/api/src/cli/mediaAssets/**"
  - "apps/api/src/cli/storage/**"
  - "packages/shared/src/schemas/media/**"
  - "packages/shared/src/schemas/showcase/**"
  - "e2e/tests/images.spec.ts"
  - "e2e/tests/images-library.spec.ts"
  - "e2e/tests/images-picker.spec.ts"
  - "e2e/tests/showcase.spec.ts"
---

# Biblioteca de imagens, assets e showcase

Conceito: todo upload vira asset da biblioteca do Mestre (dedupe, WebP, miniatura, versão de exibição), pastas de imagens, seletor e `LibraryImageField`, showcase. Código: `apps/web/src/modules/{images,showcase}`, `apps/api/src/core/controllers/{imageLibrary,mediaAsset,showcase}`, `apps/api/src/core/services/media`, `apps/api/src/realtime/handlers/showcase`.

## Regras

- **Só o Mestre**. Toda imagem enviada à mesa (avatar, arte, token isométrico, mapa, imagem de NPC, importadores, ou enviada direto à biblioteca) fica na biblioteca, uma vez só pelo conteúdo (o mesmo arquivo de novo avisa que já estava lá). Abre pela página **Imagens** (botão no cabeçalho da `/mesa`, rota `/mesa/imagens`) e pela aba **Imagens** da barra lateral da Arena.
- **Pastas** aninhadas com ordem manual (como as cenas). Enviar direto à biblioteca põe a imagem no topo da pasta aberta com o nome do arquivo; o que é enviado por ficha, cena ou token entra na raiz com o nome de contexto ("Talis · avatar", "Cripta · mapa").
- **Renomear, mover e excluir**. Uma imagem em uso (por ficha, cena ou token) não pode ser excluída: o aviso lista onde ela está. Trocar ou remover a imagem de uma ficha, cena ou token não apaga a imagem da biblioteca.
- **Documentos do Jornal** também usam imagens da biblioteca (uso `journal`, mesmos limites do mapa) e contam como uso (`docs/concepts/JOURNAL.md`).
- **Escolher da biblioteca**: todo lugar que aceita envio de imagem tem "Escolher da biblioteca" (busca, pastas e envio dentro do próprio seletor). Imagens grandes demais para o uso aparecem bloqueadas com o motivo (token até 4096 px de lado, avatar, arte e token isométrico até 8192 px, mapa até 16384 px e 64 megapixels). Na Arena, arrastar uma imagem para o mapa (ou "Colocar no mapa") cria um token avulso com ela.
- **Mostrar aos jogadores (showcase)**: o Mestre mostra uma imagem em tela cheia para **toda a mesa** ou para **contas escolhidas**, com um título opcional (sem título, o nome do arquivo não aparece). Cada jogador fecha a sua; o Mestre pode **parar para todos**. Fica um cartão no feed (só para quem viu) para abrir de novo; quem entra depois não recebe a tela cheia. Uma imagem por vez: mostrar outra fecha a anterior.

## Implementação

Biblioteca de imagens: todo asset é uma imagem da biblioteca do Mestre (colunas `name`, `folderId` e `position` em `media_assets`, pastas em `media_folders`, model `mediaFolder` com a mesma regra de ordem das cenas); uploads novos entram no topo da pasta (trava `IMAGE_ORDER_LOCK`), os de ficha, cena e token na raiz com nome de contexto (`contextImageName`). `imageAssets.release` não apaga mais assets (só chaves antigas sem uso): a imagem só sai pela biblioteca (`imageAssets.discard`, recusado com uso, listado por `mediaAsset.listUsages`). Controller `core/controllers/imageLibrary`, rotas `routes/images`, evento `images:changed` (para `table:gm`, após qualquer mudança e após uploads de ficha, cena e token). Na web, módulo `modules/images`: `imagesSlice` (`imageLibrary`), hooks `useImageLibrary` (carrega e ouve `images:changed`), `useImageUploads` (fila com 3 envios e progresso por `apiUpload`, XHR em `core/services/http`), `useImageActions` e `useImageUsages`; organisms `ImageBrowser` (explorador em grade, lotes de `IMAGE_GRID_BATCH` por `IntersectionObserver`, miniaturas `lazy`), `ImageDetailsPanel`, `ImageLibraryTree` (aba "Imagens" da Arena, sobre o `FolderTree`), `ImagePickerDialog` carregado sob demanda por `ImagePicker` (importe pela unidade `@/modules/images/components/organisms/ImagePicker` para não trazer o resto do módulo) e a página `ImageLibraryPage` (`/mesa/imagens`). Todo formulário que recebe imagem (nova ficha, "Imagens" da ficha, nova cena, trocar mapa, token avulso, "Configurar" do NPC) usa o `LibraryImageField` (biblioteca primeiro: "Escolher imagem" abre o seletor; um arquivo solto no campo vai para a biblioteca, na pasta que o seletor usou por último, e já é escolhido), e salvar só liga a imagem pelas rotas `.../asset`; soltar arquivos no mapa e a aba Imagens criam tokens com imagens da biblioteca. Imagens grandes ganham uma versão de exibição (`media/<id>/display.webp`, até 2560 px, coluna `displayKey`, `displayUrl` no DTO) usada no painel de detalhes e no showcase; o trabalho pesado de imagem roda um por vez no servidor (`createLimiter` em `core/services/media`). Uma imagem não pode ser excluída por `LINK_GRACE_SECONDS` depois de ser ligada (`mediaAsset.link`), nem enquanto é mostrada. Limites por uso em `IMAGE_USE_LIMITS` (shared).

Showcase: o Mestre mostra uma imagem da biblioteca em tela cheia para a mesa ou contas escolhidas. Controller `core/controllers/showcase` (um ativo por vez, em memória), handlers em `realtime/handlers/showcase`; eventos `showcase:show`/`showcase:stop` (cliente, com ack) e `showcase:open`, `showcase:close` e `showcase:active` (servidor; o último só ao Mestre, também ao conectar). O cartão `kind: "showcase"` entra no histórico com a audiência (`recentRolls` guarda `accountIds`; `historyFor` filtra o `roll:history` do jogador). Na web, módulo `modules/showcase`: `showcaseSlice`, `ShowcaseProvider` no layout `(table)` (não abre nas janelas `/janela/`), `ShowcaseViewer` (dialog nativo com zoom e arraste), `ShowcaseDialog` e `ShowcasePill` (Mestre); o `RollCard` reabre a imagem pelo cartão.

## Design

- **Página `/mesa/imagens`** (`ImageLibraryPage`, só Mestre): cabeçalho com "Mestre da mesa", o `h1` e o link "Voltar para a mesa" (secondary sm); abaixo, o explorador (`ImageBrowser`) e, à direita a partir de `lg` (22rem, fixo ao rolar), os detalhes (`ImageDetailsPanel`). Abaixo de 1024px, tocar numa imagem abre os mesmos detalhes num modal (fechar limpa a seleção). Botão "Imagens" (secondary sm, ícone `images`) no cabeçalho da `/mesa`, antes de "Perfil", só para o Mestre (o skeleton tem a cópia).
- **Explorador**: busca ("Buscar imagem..."), "Enviar imagens" (primary) e "Nova pasta"; a trilha das pastas em Cinzel (a atual em dourado) ou "N imagens encontradas" na busca; filtros em pílulas Todas, Em uso, Sem uso; a fila de envio (barra fina do rubi ao dourado, teal enviada, dourado "Já estava na biblioteca", vermelho com o motivo); e a grade (`auto-fill`, mínimo 9,5rem): pastas com a aba teal, depois as imagens. Arrastar arquivos sobre o explorador cobre com a moldura tracejada rubi "Solte para enviar para X". A grade desenha 60 por vez e o resto quando o fim aparece; miniaturas WebP de 256 px, `loading="lazy"`.
- **Cartão da imagem** (`ImageTile`): miniatura quadrada inteira sobre o xadrez escuro, nome em Cinzel e tamanho em px em números tabulares; selo teal "Em uso" no canto; menu no outro canto. Selecionada: borda e nome dourados. No seletor, a que não cabe no uso fica apagada e mostra o motivo no lugar do tamanho. Ctrl/Cmd soma à seleção (página), e a barra flutuante dourada oferece "Mover" e "Limpar seleção".
- **Detalhes**: a imagem inteira (a versão de exibição de 2560 px nas grandes, nunca o original de um mapa enorme; miniatura desfocada até carregar), nome em dourado com o lápis de renomear, "Mostrar aos jogadores" (primary md, largura total), dimensões, tamanho, formato, data e pasta, "Usada em" (lista com ícone do uso, skeleton enquanto carrega) e "Abrir original", "Mover", "Excluir".
- **Excluir**: `ImageDeleteDialog` com foco em Cancelar; em uso, o texto explica e lista os usos, e "Excluir" fica desabilitado.
- **Seletor** (`ImagePickerDialog`, `Modal xl` de 1120px): o mesmo explorador; clique escolhe, duplo clique usa; o rodapé mostra o nome e o tamanho da escolhida e "Usar imagem".
- **Campo de imagem dos formulários** (`LibraryImageField`, biblioteca primeiro): caixa tracejada rubi fraca com a prévia no formato final à esquerda, o nome da imagem em Cinzel, "Todas as imagens › pasta · 1.920 × 1.080 px", o secondary "Escolher imagem" (ou "Trocar imagem", ícone `images`) e o ghost "Remover" (ou "Desfazer" quando a salva será removida, com o nome riscado), e "ou arraste um arquivo aqui". Soltar um arquivo realça em teal ("Solte para enviar à biblioteca"), mostra "Enviando para a biblioteca · 42%" com a barra do rubi ao dourado e escolhe a imagem ao chegar (a não ser que o Mestre tenha escolhido outra nesse meio tempo); enquanto envia, o botão de salvar do formulário fica carregando e não salva; a dica do uso fica embaixo e o erro em `role="alert"`. Substitui o `ImageField` em nova ficha, "Imagens" da ficha, cenas, token avulso e "Configurar".
- **Aba Imagens da Arena** (`ImageLibraryTree`): "Enviar imagens" e "Nova pasta" lado a lado, a dica de arrastar para o mapa, a busca (lista plana) e a árvore (`FolderTree`) com linhas `ImageRow` (miniatura quadrada 40px no xadrez, nome, "Em uso" e tamanho), 60 por pasta e o ghost "Mostrar mais imagens". Clicar no nome abre "Mostrar aos jogadores"; arrastar para o mapa vira a prévia do token. O skeleton da aba tem a cópia dos botões, da dica e da busca.
- **Mostrar aos jogadores** (`ShowcaseDialog`, `Modal md`): prévia 16:9 no xadrez, "Título (opcional)" com a dica, caixa `bg-black/30` com a checkbox teal "Toda a mesa" e, desmarcada, a `AccountChecklist` dos jogadores.
- **Visualizador** (`ShowcaseViewer`): dialog nativo em tela cheia, fundo preto com brilho rubi no centro, a imagem inteira (entra com `dice-in`), cabeçalho em degradê com "Mostrada pelo Mestre" em micro dourado e o título em Cinzel dourado; botões de 44px Afastar, Aproximar, Ajustar (escondidos no celular) e Fechar (foco inicial). Roda, pinça, arrastar, duplo clique e as teclas + - 0; Esc fecha.
- **Pílula do Mestre** (`ShowcasePill`): fixa embaixo no centro, glass com borda dourada: miniatura, "Mostrando" e o título, ghost "Ver de novo" e "Parar para todos".
- **Cartão no feed**: título em dourado com o ícone `presentation`, a miniatura 16:9 no xadrez com a faixa "Ver imagem" (abre o visualizador de novo); sem "rolado pelo Mestre". A dica `f` do skeleton marca o cartão de imagem.

### Campo de imagem genérico (legado)

- **Campo de imagem genérico** (`shared/components/molecules/ImageField`, hoje sem uso: os formulários do Mestre usam o `LibraryImageField` da biblioteca de imagens, descrito na seção dela): prévia à esquerda no formato final (círculo com anel rubi para o avatar, retângulo alto com `object-contain` para a arte, ícone `image` quando vazio), à direita uma zona tracejada que é o `label` do `input type=file` (clicar ou arrastar; realce teal ao arrastar; foco visível pelo `:focus-visible` do input), dica "PNG, JPG, WEBP ou GIF, até 8 MB." e botão ghost "Remover" (nome acessível com o campo). Remover a imagem salva troca a dica por "Será removida ao salvar." com o botão ghost "Desfazer". Arquivo que o navegador não decodifica é descartado na hora com o erro de tipo (antes de enviar), e imagem salva que não carrega volta ao ícone. Erro do campo em `role="alert"`.
