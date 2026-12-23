---
paths:
  - "apps/api/src/realtime/broadcasts/characters/**"
  - "apps/web/src/modules/sheet/**"
  - "apps/web/src/modules/profile/**"
  - "apps/web/src/core/services/windows/**"
  - "apps/web/src/core/services/performance/**"
  - "apps/api/src/core/controllers/character/**"
  - "apps/api/src/core/models/character/**"
  - "apps/api/src/routes/characters/**"
  - "packages/shared/src/schemas/character/**"
  - "e2e/tests/sheet.spec.ts"
  - "e2e/tests/sheet-reorder.spec.ts"
  - "e2e/tests/window.spec.ts"
  - "e2e/tests/profile.spec.ts"
  - "e2e/tests/modals.spec.ts"
---

# Ficha do personagem

Conceito: tela da ficha, autosave e conflitos, imagens do personagem, inventário e traços, ficha em janela (popout), variantes da `SheetPage`, perfil e modo performance (preferência). Código: `apps/web/src/modules/sheet`, `modules/profile`, `core/services/windows`, `apps/api/src/core/controllers/character`, `packages/shared/src/schemas/character`. Regras de cálculo em `docs/concepts/GAME.md`; mapeamento do Roll20 em `docs/reference/MIGRATION.md`.

## Layout

Cabeçalho (identidade) → barra de resumo sempre fixa no topo (Vida e Sanidade atuais; na ficha larga também CA, BP, deslocamento e Aberturas) → abas Ficha · Habilidades · Inventário · Traços (· Rolagens abaixo de `xl`) → feed de rolagens fixo à direita em `xl`. Cada rolagem própria toca a animação de dados antes de aparecer no feed.

- **Dano ou cura** (`QuickResource` e `ResourceChangeDialog`): o botão dourado de espadas ao lado do número (ou, na ficha estreita, o próprio valor na barra) abre um modal pequeno com o campo "Quanto" já em foco, atalhos 1, 5 e 10 e os botões "Dano" (também no Enter) e "Cura", cada um com o valor que vai ficar embaixo ("fica 7"). A conta é a mesma da Arena (`applyResourceChange`: o dano para em 0, a cura no máximo). O valor exato se acerta ali ou no +/- da barra larga.
- **Ficha estreita** (menos de 45rem de contêiner: celular e janelas da Arena): cabeçalho em uma linha (retrato de 64px, nome, fatos em texto corrido e as ações no menu ⋮), barra de resumo de altura fixa com Vida e Sanidade, e as abas presas logo abaixo dela (`SHEET_SUMMARY_CLASSES` e `SHEET_TABS_CLASSES`, os mesmos no skeleton). CA, BP e deslocamento rolam com a página.
- **Sem dado repetido**: valores atuais ficam só na barra de resumo; "Principal" traz os máximos (`ResourceMax`), as rolagens e a CA dos itens. As Aberturas se ajustam na barra (ficha larga) ou no painel Combate (ficha estreita), nunca nos dois.

## Salvamento e conflitos

- Salvamento da ficha: autosave com debounce, um salvamento por vez (`flush`), sempre enviando o `updatedAt` de base. Se o servidor tem versão mais nova (Mestre editou ou subiu o nível), o cliente aplica os campos do Mestre (`mergeGmOnlyFields`) sobre o rascunho local e tenta de novo uma vez. Atualizações remotas com edição pendente fazem o mesmo merge em vez de serem descartadas; na aba do Mestre o rascunho dele é mantido inteiro (só a versão de base é atualizada). Se o conflito se repetir, o salvamento falha com "tentar de novo" em vez de ficar preso. O salvamento é o serviço `flushSheet` e a reconciliação, `saveWithReconcile` (`flushSheet.utils.ts`). Dano e cura da Arena chegam pelo evento `character:resources`: a ficha aberta aplica a vida e a sanidade se estiver na versão que ele mudou (`previousUpdatedAt`) e senão busca a ficha de novo. Ao sair da tela, uma ficha sem nada por salvar é solta do store (`releaseSheet`), então reabrir, ou "Tentar de novo" depois de um erro, começa limpo.
- Nada se perde ao sair (`SheetDraftsProvider`, no layout `(table)`, vale para todas as fichas da aba, mesmo já fechadas): com edição pendente, fechar ou recarregar a aba pede confirmação (`beforeunload`) e dispara o salvamento na hora; esconder a aba também. O salvamento usa `keepalive` (termina mesmo com a página fechada) enquanto o corpo cabe no limite do navegador (`KEEPALIVE_MAX_BYTES`); acima disso vai como requisição normal. Sempre que a mesa conecta, o que ficou pendente é reenviado; a ficha aberta também busca a versão remota. Se a conta perdeu a ficha (excluída ou sem acesso), o rascunho é descartado, porque nunca poderia ser salvo.
- `flush` devolve se o rascunho chegou ao servidor. Rolar, mostrar na mesa, subir de nível e compartilhar a Marca param com aviso quando não chegou, em vez de usar valores antigos.
- Se uma versão mais nova de outra pessoa chega antes da resposta do próprio salvamento, a versão mais nova fica (com a Vida e a Sanidade dela, salvo se foram editadas de novo) e a ficha é buscada de novo.

## Inventário e Traços

- Item: nome, quantidade, CA (bônus), peso em gramas, descrição. Peso atual = soma dos pesos dos itens, sem multiplicar pela quantidade (decisão do mestre, igual ao Roll20). Peso máximo é manual.
- Traços: nome + descrição; passivos e narrativos, podem ter limites ("1x por descanso longo").
- Mostrar na mesa (ping): ver `docs/concepts/GAME.md`.
- **Listas da ficha** (habilidades, Reino Interior, inventário, traços): `SortableList` com alça "Reordenar X" à esquerda de cada item, teclado (espaço, setas, espaço; Esc cancela) e anúncios em português.

## Imagens do personagem

### Regras

Duas imagens distintas, enviadas pelo Mestre (na criação da ficha ou pelo modal "Imagens"):

- **Avatar**: rosto em círculo (o token do Roll20). Usado nos retratos pequenos (biblioteca, feed, cabeçalho) e, no futuro, como token na Arena.
- **Arte**: arte completa do personagem, aberta em "Ver arte completa".

- **Token isométrico** (opcional): variante do avatar só para a Arena, uma imagem com fundo transparente em qualquer proporção (mobs e monstros). No modal "Imagens" o Mestre escolhe o **formato do token** da ficha: avatar redondo ou isométrico (só com a imagem enviada). Criar a ficha já com o token isométrico escolhe esse formato. No mesmo modal, "Mostrar nome do token no mapa" decide se os tokens da ficha mostram o nome aos jogadores: vem **desmarcado em fichas novas** (mobs entram sem nome) e marcado nas que já existiam; mudar aplica também aos tokens da ficha que já estão no mapa, e cada token ainda pode mudar em "Configurar".

Sem avatar, os retratos usam a arte. Guardadas no storage como assets compartilhados: cada imagem existe uma vez só (pelo conteúdo), regravada em WebP e com uma miniatura de 256 px usada nos retratos pequenos (`avatarKey`/`artKey` no banco; o DTO traz `avatarUrl`/`artUrl` e as miniaturas `avatarThumbUrl`/`artThumbUrl`).

### Implementação

Imagens: o Mestre envia **avatar** (rosto, retratos e futuro token da Arena) e **arte** (corpo inteiro) pelo `NameDialog` de criar ficha e pelo organism `CharacterImagesDialog` (`modules/library`, aberto pelo menu da ficha na biblioteca e pelo botão "Imagens" do cabeçalho da ficha). Toda imagem enviada (avatar, arte, mapa de cena, imagem de NPC, importadores) vira um **asset** compartilhado (`core/controllers/mediaAsset`, `imageAssets.ingest`): o hash sha256 dos bytes identifica a imagem (tabela `media_assets`, model `mediaAsset`), então o mesmo arquivo enviado de novo reaproveita o asset sem duplicar; uma imagem nova é regravada em WebP (`optimizeMap`) e ganha uma miniatura WebP de até 256 px (`makeThumbnail`), em `media/<assetId>/full.<ext>` e `media/<assetId>/thumb.webp`. As colunas `avatarKey`, `artKey`, `mapKey` e `imageKey` guardam a chave do asset; a URL da miniatura sai da própria chave (`thumbUrlOf`), sem consulta extra, e os DTOs trazem `avatarThumbUrl`/`artThumbUrl`, `mapThumbUrl` e `imageThumbUrl`. Retratos pequenos usam `characterPortrait` (shared: miniatura do avatar, avatar, miniatura da arte, arte). Trocar, remover ou excluir solta a imagem (`imageAssets.release`): o asset continua na biblioteca de imagens (só o Mestre o apaga, e só sem uso). Chaves antigas (`characters/...`, `arena/...`, `legacy/...`) continuam servidas até `npm run media:assets`, que as move para assets (com o nome do primeiro uso). A gravação da chave não mexe no `updatedAt` da ficha (sem conflito no autosave); a mudança chega aos outros pelo evento `character:images`, aplicado por `applyLibraryImages` e `applySheetImages`.

### Design

- **Nova ficha**: o modal ganha os campos Avatar e Arte (opcionais) abaixo de nome e pasta. Se um envio falhar, a ficha fica criada e o modal "Imagens" abre com o erro.
- **Modal "Imagens"** (`CharacterImagesDialog`): uma caixa `bg-black/30` por imagem com o campo e a descrição do uso; nada é enviado até "Salvar imagens". Aberto pelo item "Imagens" do menu da ficha (biblioteca) e pelo botão `secondary sm` "Imagens" no cabeçalho da ficha, só para o Mestre (o skeleton do cabeçalho do Mestre tem o mesmo botão).

## Erros à vista

Falha ao salvar ou ao rolar aparece no `SheetAlerts`, preso à base da área visível (o clique que falhou pode estar longe do topo): salvar traz "Tentar de novo", rolar traz "Fechar aviso". A ficha que não carrega mostra "Tentar de novo" e o caminho de volta (na janela, "Fechar janela"). O título da aba do navegador vira "Nome · Magista".

## Ficha em janela (popout)

Janelas (popout): `core/services/windows` (`openPopout({ kind, id })`, registro `POPOUT_ROUTES`) abre uma tela numa janela própria do navegador, nomeada por item (abrir de novo foca a mesma janela; com popup bloqueado cai para nova aba). Hoje só a ficha: rota `(table)/janela/ficha/[characterId]` com `SheetPage variant="window"` (sem "Voltar para a mesa" nem o botão de janela; `SheetSkeleton` e `RouteSkeleton` seguem a variante). Botão `PopoutButton` (`modules/shell/components`) na barra de status da ficha e em cada linha da biblioteca. Cada janela tem socket e `CLIENT_ID` próprios, então edições aparecem nas outras pelo `character:updated`. Novos tipos de janela entram em `POPOUT_ROUTES`. Dentro da Arena a ficha também abre em janelas flutuantes (ver "Fichas na Arena" abaixo).

Botão ghost "Abrir em janela" (ícone `picture-in-picture-2`) à direita da barra de status da ficha, e um botão de ícone 36px (mesmo visual do gatilho do `ActionMenu`, nome "Abrir ficha de X em janela") em cada linha da biblioteca, antes do menu, quando a lista tem pelo menos `@md` de largura (contêiner: some no celular, onde a janela seria só outra aba, e na barra lateral da Arena, onde o clique na linha já abre a ficha e o espaço fica para a classe e o nível). Os skeletons têm as cópias inertes (`ButtonSkeleton` e `PopoutSkeleton`). A janela mostra a ficha sem "Voltar para a mesa" e sem o botão de janela, com o mesmo respiro lateral da página (a barra de resumo usa `-mx-4`); a barra de status mantém a altura (`min-h-9`) nas duas variantes.

## Perfil

Perfil: módulo `modules/profile` (organism `ProfileDialog`, aberto pelo botão "Perfil" do cabeçalho da `/mesa`: conta, e-mail com `fetchAccountEmail`, `changeEmail` e `resendEmailConfirmation`, troca de senha com `changePassword` e modo performance). Modo performance: preferência por aparelho no cookie `magista-perf` (`core/services/performance`, `writePerfMode`), lida no `app/layout.tsx` para pôr `data-perf` no `<html>` já no HTML do servidor; o CSS do modo leve está em `core/assets/styles/performance.css` (variante Tailwind `lite:`) e a lógica JS usa `usePrefersReducedMotion`/`prefersReducedMotion` (`shared/hooks`), que somam o modo escolhido ao `prefers-reduced-motion` do sistema.

Botão "Perfil" (`secondary sm`, ícone `user`) ao lado de "Sair" no cabeçalho da `/mesa` (o skeleton tem o mesmo par de botões). Abre um `Modal` com quatro seções em caixas `bg-black/40`: Conta (login e papel), E-mail (endereço atual e, se houver, o novo à espera, cada um com o estado em teal "Confirmado" ou dourado "Aguardando confirmação"; "Reenviar link" enquanto algo espera; novo e-mail e senha para trocar; skeleton das linhas ao abrir e "Tentar de novo" se não carregar; regras em `docs/concepts/LIBRARY.md`), Trocar senha (atual, nova, confirmar; erro no campo, erro do servidor em `role="alert"` com foco de volta na senha atual, sucesso em `role="status"` teal) e Desempenho (checkbox "Modo performance" com dica).
