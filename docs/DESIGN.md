# Design system

Estilo "Dark Fantasy Glassmorphism". Fontes da verdade:

- Figma `Magista - Design System`, fileKey `dMwecciEK6QoiZN3KpssrT` (páginas: Design System `0:1`, Login `1:73` frame `11:2`, Componentes `29:2`).
- Comportamento e animações: o protótipo original (`LoginScreen.tsx`, `DesignSystemScreen.tsx`) fica fora do repositório, na pasta `Protótipo de Ficha (legado)`; hoje vale o que está no código.

## Tokens (`apps/web/src/core/assets/styles`)

- `tokens/colors.css` e `tokens/effects.css` definem `--magista-*`; `theme.css` mapeia para Tailwind via `@theme inline` (`bg-primary`, `text-label`, `bg-void-900`, `font-serif`...).
- Paleta: Ruby 900 `#5c0b25`, 600 `#c41652`, base `#e42a63`, 400 `#f07a9b` · Teal 900 `#134e4a`, 700 `#0f766e`, 600 `#0d9488`, base `#14b8a6`, 400 `#2dd4bf`, 300 `#5eead4`, 200 `#99f6e4` · Void 1000 `#000`, base `#060203`, 800 `#12040a`, 700 `#1a0610`.
- Semânticos: primary `#da2054`, destructive `#d4183d`, muted-foreground `#b08898`, border `rgba(222,34,90,0.22)`.
- Fontes: Cinzel (`font-serif`) para títulos, labels, valores e botões; Raleway (`font-sans`) para corpo e UI. Carregadas por `next/font` em `app/layout.tsx` como fontes variáveis (um arquivo, todos os pesos).
- Algarismos alinhados (`lnum` no `body`): os da Raleway são de estilo antigo e desalinham em "12/20".
- Raio quase sempre 0; cantos são cortes diagonais via `clip-path`.

## Receitas

- **Glass**: `bg-black/40 border border-white/5 backdrop-blur-sm`, hover `border-primary/30` (500ms). Painel do login: `--magista-clip-panel` + colchetes de canto 2px (`Panel brackets`).
- **Primary container**: `bg-black/60 border-primary/30` + barra esquerda 4px.
- **Inner**: `bg-black/40 + blur, border-border/30`, hover `primary/30` (300ms).
- **Input (`.magista-input`)**: borda de baixo 0.8 (3,5:1, é ela que mostra onde fica o campo) e lados 0.35; hover 0.55; focus borda 0.85 + glow `--magista-glow-input-focus`, sem tirar o contorno global de foco. Placeholder `#b08898` (6,4:1).
- **Botões (`.magista-btn`)**: cortes `--cut` 8/12/16px para SM/MD/LG (32/44/56px), brilho de vidro (`::before`) varre em 700ms no hover. Variante `shape="slant"` é o paralelogramo do login (hover: espaçamento 0.30em → 0.36em, borda clara e glow 36px; o fundo não clareia, porque o texto perderia contraste; active: `scale(.97) translateY(2px)`). Outros: hover lift -2px + glow, active `scale(.95)`.
- **Botões lado a lado em painel estreito** ("Nova cena" e "Nova pasta", "Enviar imagens" e "Nova pasta", "Novo documento" e "Nova pasta"): o rótulo nunca quebra (`whitespace-nowrap`), o botão não encolhe abaixo dele (`shrink-0 grow`; o `overflow` escondido do `.magista-btn` deixaria) e a fila é `flex-wrap`, então quando os dois não cabem numa linha o segundo desce e ocupa a largura toda; o skeleton tem a mesma fila.
- **Menu de ações** (`ActionMenu`, o botão ⋮ das linhas e cartões): abre no clique, nas setas e também no **clique direito** em qualquer ponto da linha ou cartão (a raiz deles leva `{...ACTION_MENU_AREA}`; numa linha dentro de outra, vale a mais interna). Abre para baixo do botão e, quando não cabe até a borda da área com rolagem (ou da tela) e há mais espaço acima, abre para cima, sem nunca criar rolagem nova. Entra rápido, em 120ms (`menu-in`, ou `menu-up-in` quando abre para cima: fade e 4px de deslize; o menu do token da Arena usa a mesma), e some na hora ao fechar.
- **Card interativo**: glow interno 5%, hover borda 60% + glow interno 10% + externo 15%, lift -4px, dado gira 12°.

## Acessibilidade e legibilidade (obrigatório)

Validado com axe-core (WCAG 2.1 AA + best practices): 0 violações no login e em todas as abas da ficha. Toda tela nova segue:

- **Texto**: mínimo 12px (rótulos), 15px para corpo, 16px em campos (evita zoom no iOS). Nada de 6 a 10px.
- **Cor de texto pequeno**: `text-accent-text` (#f58aa8) em vez de `text-primary` (#da2054 dá 4,3:1, reprova AA em texto pequeno). `text-muted-strong` para texto secundário. `primary` fica para bordas, preenchimentos e títulos grandes.
- **Alvos de toque**: mínimo 32px (botões de +/-, checkbox com área clicável do rótulo), 44px para linhas clicáveis e ações principais.
- **Barras de rolagem**: finas, trilho escuro e polegar rubi (`scrollbar-color` global em `base.css`).
- **Desabilitado**: botão, campo ou stepper desabilitado não reage ao hover nem ao clique (variantes com `not-disabled:hover:`/`not-disabled:active:`; a `Checkbox` usa `group-has-enabled/checkbox:`) e usa o cursor padrão (regra global em `base.css`), nunca a mãozinha.
- **Foco**: `:focus-visible` global com contorno de 2px `--magista-ruby-400`. Não remover outline.
- **Semântica**: um `h1` por página; `SectionHeader` renderiza `h2`, itens de lista `h3`. Abas com `Tabs`/`TabPanel` (ARIA tablist, setas, Home/End). Barras de recurso com `role="meter"`. Resultados de rolagem em `aria-live`. Botões só com ícone sempre com `aria-label` ou texto `sr-only`.
- **Criar, editar e excluir sempre via modal**: `Modal` (dialog nativo com `showModal()`: prende o foco, Esc fecha, devolve o foco a quem abriu; foca o primeiro campo ou `[data-autofocus]`). Formulários usam `EditorModal` + `useEntryEditor` (`modules/sheet/hooks`): editam um rascunho, só aplicam ao salvar, validam (erro no campo com `role="alert"` e foco no primeiro inválido) e Enter salva. Modal onde se escreve leva `keepsDraft` (e `dirty` quando a mudança não passa por um campo, como a imagem escolhida): com algo alterado, Esc, o X e o clique fora perguntam "Descartar alterações?" antes; o Cancelar do rodapé fecha na hora. Ficam de fora os de um campo só (nome de pasta ou de imagem) e o Perfil, que salva cada parte na hora. O clique fora só vale se também começou fora (selecionar texto e soltar lá não fecha). `locked` deixa sair só pelo conteúdo (senha gerada, enquanto está na tela). Exclusão sempre confirmada por `ConfirmDialog` (foco inicial em Cancelar; se `onConfirm` devolve uma promessa, o botão fica ocupado e o diálogo não fecha até ela terminar). Nunca usar `alert`/`confirm` do navegador. Valores rápidos (atributos, Vida, Sanidade, Aberturas, carga máxima) continuam editáveis direto na ficha.
- **Movimento**: tudo respeita `prefers-reduced-motion` e o **modo performance** (ver abaixo).
- **Abas só com ícone** (`Tabs iconOnly`, usadas nos painéis da Arena): cada aba mostra só o ícone (ou o retrato redondo, `TabItem.portrait`, nas fichas encaixadas) em alvos de 44px; a barra é uma grade de colunas iguais (`auto-fit`, mínimo 44px): poucas abas preenchem a largura, e quando não cabem numa linha (muitas fichas encaixadas) quebram para outra mantendo a mesma largura, nunca rolam de lado; o rótulo fica em `sr-only` (é o nome acessível) e aparece num `Tooltip` no hover do mouse e no foco pelo teclado (Esc esconde). O `Tooltip` (`shared/components/molecules`) é `aria-hidden`, vai por portal ao `body` como `popover` manual, na camada superior do navegador (aparece também sobre um `Modal` aberto, e nada corta: nem o `overflow` da tablist nem o `backdrop-filter` do painel), fica abaixo do alvo (ou acima, sem espaço) dentro da tela, glass escuro com borda rubi e texto de 12px, e só faz fade.
- **Botão só com ícone** (`IconButton`): o nome acessível é obrigatório e aparece num `Tooltip` no hover do mouse e no foco pelo teclado (some ao clicar ou com Esc). Não use `title` do navegador nesses botões.
- **Avisos na tela** (`Notice`): resposta a uma ação, acima da lista a que se refere; tom `error` (rubi, `role="alert"`) ou `success` (teal; use o `NoticeRegion`, que mantém o `role="status"` sempre montado para o leitor de tela perceber a mudança), com "Fechar aviso" de 32px e, quando dá para repetir, `action` ("Tentar de novo"). O ícone muda junto com a cor.
- **Sigla que se explica** (`HintTrigger`): CA, BP, Desl. e CD abrem o significado no hover, no foco e no toque (o `title` não existe no toque). O texto começa pela sigla e o valor visíveis ("CA 15: Classe de Armadura"), que são o nome acessível.
- **Lista vazia** (`EmptyHint`): o que falta e, em uma frase, para que serve.
- **Confirmações**: a lixeira é só do que exclui; o `ConfirmDialog` recebe `icon` e `tone` (`primary` quando nada se perde, como revelar o mapa).
- **Dica e erro do campo**: o `FormField` liga os dois ao campo por `aria-describedby` (filho direto com o mesmo `id`); campo fora dele faz a ligação à mão.
- **Descrições longas**: `ExpandableText` (RichText com `**negrito**`, parágrafos e "Mostrar mais").

## Modo performance

Para PCs sem placa de vídeo forte. Ligado no Perfil (por aparelho, cookie `magista-perf` = `low`/`full`) ou, sem escolha salva, pelo `prefers-reduced-motion` do sistema. A checkbox mostra o modo em vigor; marcar ou desmarcar grava a escolha explícita (desmarcar com o sistema pedindo movimento reduzido grava `full`, e a escolha passa a valer sobre o sistema neste aparelho). O modo leve (`core/assets/styles/performance.css`): animações e transições no mínimo, sem `backdrop-filter`, sem os brilhos de painel e card (`--magista-glow-*`), sem a varredura dos botões, sem parallax e sem os brilhos ambientes do login. Casos pontuais usam a variante Tailwind `lite:` (ex.: `lite:hidden` nos círculos desfocados da rolagem).

## Acesso rápido (login de teste)

Abaixo do formulário, título "Acesso rápido (teste)" entre dois fios, e dois botões `secondary sm` lado a lado com ícone (`crown` Mestre, `user` Jogador) e rótulo curto; o nome acessível completo ("Entrar como Mestre") vem de um prefixo `sr-only`.

## Retratos

As artes dos personagens são de corpo inteiro com fundo branco, ruins em tamanhos pequenos. Retratos (feed, mesa, barra de resumo, cabeçalho) usam o **avatar** (rosto em círculo, fundo transparente; o token do Roll20 nas fichas importadas) via `characterPortrait()` (de `@magista/shared`), que cai para a arte quando não há avatar, e `Avatar shape="circle"`; a arte completa abre num `<dialog>` nativo pelo botão "Ver arte completa" no cabeçalho da ficha.

## Animações

- Keyframes em `animations.css`: `menu-in`/`menu-up-in` (menus, 120ms), `sf0..sf7` (estilhaços flutuando 2 a 6px), `title-pulse` (logo, 5s, via `drop-shadow`), `crack-fade` (rachaduras, 5.5s).
- Parallax do login (`LoginBackground.hook.ts`): 4 camadas com velocidades `[5, 11, 20, 34]`px, lerp 0.055, deriva automática até o primeiro movimento do mouse, luz radial seguindo o cursor.
- `prefers-reduced-motion` (ou o modo performance) desliga parallax e reduz animações.

## Carregamento (skeletons)

Regra obrigatória (`docs/RULES.md`, cobrada na revisão visual do usuário): todo carregamento de dados da API (e da conexão em tempo real) mostra um **skeleton fiel ao layout final**, nunca texto "Carregando..." solto, spinner, tela vazia, estado vazio falso ("Nenhuma rolagem ainda" antes de o histórico chegar) ou salto de layout ao trocar pelo conteúdo.

- **Fidelidade**: o skeleton mantém a moldura real (painéis, bordas, aba das pastas, alças, menus, cabeçalhos, barras de rolagem) e os textos e controles fixos de verdade (títulos, rótulos, botões com ícone e rótulo, campo de busca com o placeholder, nomes das perícias, regras dos bloqueios e das Aberturas); só o que vem do dado vira placeholder. Seções de tamanho fixo batem ao pixel com o componente pronto.
- **Dicas do aparelho**: cookie `magista-hints` (`SkeletonHintsProvider` em `modules/shell/providers`; o layout `(table)` lê no servidor com `cookies()`, então o **primeiro HTML** já sai no formato certo; os componentes leem com `useSkeletonHint(chave)` e gravam com `useSkeletonHintActions().setHint`). Partes, cada uma validada pelo módulo dono: `r` Arena (quantos tokens a bandeja tinha e o tamanho do nome da cena, 0 sem cena), `s` sessão (papel e tamanho do login), `l` biblioteca (árvore do Mestre ou lista do jogador: tamanho de nomes e logins dos selos, classe e nível, contagem das pastas, pastas abertas), `p` quantas pessoas online, `f` feed (para os últimos cartões: cada linha de resultado com tamanho do rótulo, quantidade de dados, modificador e natural; tamanho das notas; tamanho de nome, título e subtítulo; se foi rolado pelo Mestre, é crítico, é imagem do showcase ou documento do Jornal), `j` Jornal (quantas linhas o primeiro nível da árvore tinha), `a` se a última ficha tinha arte, `t` se tinha tag especial. Nunca ids, nomes, logins ou segredos; apagado no logout e quando a sessão fica anônima. Se o registro não couber no cookie, as maiores partes são descartadas primeiro, preservando a que está sendo gravada (`fitHints`). Sem dica, o skeleton não afirma o papel (títulos viram placeholder).
- **Átomo `Skeleton`** (pulsa só em opacidade, `skeleton-pulse`, sem brilho; parado com movimento reduzido): `text` é uma barra dimensionada pela tipografia ao redor (dentro das mesmas classes de texto do valor real; em contêiner flex, envolva num `span`); `glyphs` desenha texto invisível (`skeletonSample(tamanho)` ou o texto fixo real), reproduzindo largura e quebra; `inline`, `block`, `bar` e `circle` para caixas.
- **Moléculas e reuso**: `AvatarSkeleton` (tamanho e anel do `Avatar`), `ButtonSkeleton` (o próprio botão em versão inerte: variante, ícone e rótulo reais), `StepperSkeleton`, `SkeletonRegion` (`aria-busy` e só o rótulo num `role="status"` escondido; aninhado usa `announce={false}`). Componentes reais com estado de espera: `PresencePanel` (`loadingRows`) e `RollFeed` (`loading`, cartões no formato do `RollCard`, com a moldura da variante, dourada no crítico e teal na subida de nível, e os rótulos fixos reais "Crítico", "rolado pelo Mestre" e "Mostrar mais"; lista não focável); o skeleton da página reutiliza os dois com `nested`. Controles reais que precisam aparecer (campo de busca) vão dentro de um contêiner `inert`; nada dentro do skeleton recebe foco pelo Tab. Texto de exemplo cortado usa `text-clip` (sem reticências visíveis). Títulos dentro do skeleton não são `h2`/`h3`.
- **Estabilidade do componente real**: se algo do componente muda de tamanho durante o carregamento, o componente reserva o espaço (status da conexão com a largura do maior rótulo; lista do feed com `scrollbar-gutter: stable`).
- **Garantia**: na revisão visual, segura-se a API (`holdApi` de `e2e/support/hold.ts` ou `page.route`) e compara-se o skeleton com a tela pronta (prints e `getBoundingClientRect()` das seções, em 390, 1024 e 1440px, Mestre e jogador). Não há teste e2e de medidas: o e2e fica nas funcionalidades. Ao mudar a moldura de um componente, atualize o skeleton dele junto.

## Telas de erro

- **Página que quebra**: `app/(table)/error.tsx` mostra o `RouteError` ("Tentar de novo" e "Ir para a mesa") sem derrubar a conexão nem os rascunhos de ficha, que ficam no layout; `global-error.tsx` cobre uma falha no layout raiz e `not-found.tsx` o endereço que não existe. As três usam o `PageNotice`, o mesmo do servidor fora do ar (`SessionGate`).
- **Parte que quebra**: `ErrorBoundary` (molecule) já vem dentro do `FloatingWindow` e do `TabPanel` e em volta do mapa da Arena: só aquela janela, aba ou mapa vira o aviso "Esta parte não abriu", com "Tentar de novo". Janela ou painel novo que não use esses dois ganha o próprio `ErrorBoundary`.

## Design por conceito

O visual de cada feature (ficha, Marca, biblioteca, imagens, Arena, turnos, Mapa Mundi, efeitos) fica no doc do conceito em `docs/concepts/` (índice no `CLAUDE.md`). Mapa Figma → código: `docs/reference/FIGMA.md`.
