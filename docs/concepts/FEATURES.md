---
paths:
  - "packages/shared/src/game/features/**"
  - "packages/shared/src/game/marked/**"
  - "apps/web/src/modules/features/**"
  - "apps/web/src/modules/marked/**"
  - "apps/api/src/core/controllers/marked/**"
  - "apps/api/src/core/models/markedShare/**"
  - "apps/api/src/realtime/handlers/marked/**"
  - "apps/api/src/realtime/broadcasts/marked/**"
  - "e2e/tests/marked.spec.ts"
---

# Tags especiais e a Marca

Conceito: tags especiais por ficha e a tag Marcado (Alma de Marcado, chamado, traço compartilhado). Código: `packages/shared/src/game/{features,marked}`, `apps/web/src/modules/{features,marked}`, `apps/api/src/core/controllers/marked`, `apps/api/src/realtime/handlers/marked`.

## Regras

Mecânicas exclusivas que o Mestre liga em uma ficha pelo item "Tags especiais" do menu da ficha na biblioteca (`PUT /characters/:id/features`, coluna `features` do personagem, gravada sem mexer no `updatedAt`). O catálogo é `SPECIAL_FEATURES` (`packages/shared/src/game/features`): cada tag declara rótulo, descrição e bônus de d20; a UI de cada uma é registrada em `FEATURE_SHEET_SLOTS` (`apps/web/src/modules/features`), com slots opcionais `backdrop` (fundo da ficha), `traitsAddon` (acima dos traços) e `traitsSection` (seção na aba Traços). Nova tag = entrada no catálogo + componentes no registro.

- **Alma de Marcado**: uma vez por rodada os Marcados escolhem um traço para compartilhar até o fim da cena (1x por descanso longo); +2 permanente em todos os testes de d20. Implementada como a tag especial `marked` (ver abaixo).

### Marcado (`marked`)

- A seção **Alma de Marcado** só aparece em fichas com a tag; a ficha ganha o selo "Marcado". O símbolo da Marca é a runa Othala (ᛟ); o fundo com o sigilo só aparece enquanto um traço está compartilhado.
- **+2 permanente em todo teste de d20**: atributo, perícia, iniciativa, bloqueios, contra-ataque e o Ataque das habilidades (não entra em Dano, Dano Base, Dado de Vida, Dado de Sanidade nem na subida de nível). `deriveSheet(sheet, { features })` expõe `d20Bonus`; `buildRollSpec(sheet, roll, { features })` soma o termo à expressão (o feed mostra "1d20 + mod + 2"). As perícias exibidas já somam o bônus.
- **Compartilhar traço**: um Marcado (jogador com acesso ou Mestre) escolhe um traço da ficha salva e chama a Marca. Todos os **outros** Marcados recebem o "Chamado da Marca"; qualquer conta com acesso à ficha responde por ela, e o Mestre pode responder por qualquer uma (NPCs). Uma recusa, 60 s sem resposta (`MARKED_ANSWER_TIMEOUT_MS`) ou um Marcado sem ninguém na mesa (nem jogador nem Mestre) fazem falhar. Todos aceitando, o traço (cópia de nome e descrição) aparece na aba Traços de todos os Marcados com o visual da Marca, até quem compartilhou (ou o Mestre) encerrar.
- Só **um** traço da Marca ativo para o grupo (tabela `marked_shares`, uma linha) e só um chamado pendente por vez (em memória no servidor). Tirar a tag ou excluir a ficha cancela o chamado que a envolve e encerra o traço que ela compartilhou.

## Implementação

Tags especiais: módulo `modules/features` é o registro (`FEATURE_SHEET_SLOTS`) da UI de cada tag na ficha (`FeatureSlots` por slot e `FeatureBadges`); a `SheetPage` só monta os slots. A tag Marcado vive em `modules/marked` (`markedSlice`, services de socket `markedRequests`, `MarkedProvider` no layout `(table)` que escuta os eventos `marked:*` e monta o `MarkedProposalModal` global, `MarkedSoulPanel`, `MarkedSharedTrait`, `MarkedBackdrop`). No servidor, `core/controllers/marked` guarda o chamado pendente em memória e o traço ativo em `marked_shares`; é montado em `realtime/broadcasts/marked` com a presença (`isCharacterAttended`) e os handlers ficam em `realtime/handlers/marked`.

## Design

- **Selo de tag** (`FeatureBadges`): caixa com borda, texto 12px em caixa alta e o ícone da tag; o tom (`gold`, `teal`, `ruby`) vem do registro `FEATURE_SHEET_SLOTS` (Marcado é dourado). No cabeçalho da ficha aparecem todas, numa linha acima do nome que só existe quando há tag; na linha da biblioteca no máximo 2 posições, e o excesso vira o selo neutro "+N" (nomes no `title` e em `sr-only`); com a lista mais estreita que `@md` (largura do contêiner, então vale também na barra lateral da Arena) os selos da linha mostram só o ícone (`compact`) e o subtítulo corta com `truncate`, então a linha nunca cresce. Os selos `sm` têm 16px de altura (mesma do texto 12px) e a linha do cabeçalho (selos `md`, `SHEET_TAGS_ROW_CLASSES`) é a mesma no componente e no skeleton, que a mostra quando a última ficha aberta no aparelho tinha tag (dica `t`).
- **Modal "Tags especiais"** (biblioteca, só Mestre): uma caixa `bg-black/30` por tag com checkbox e descrição; com mais de 2 tags no catálogo vira grade de 2 colunas a partir de `sm`.
- **Sigilo da Marca** (`MarkedSigil`): a runa **Othala (ᛟ)** em dourado sobre traço rubi no centro, dentro de um círculo dourado com brilho radial; em volta, anéis rubi e um anel de runas desenhadas em SVG (as fontes não têm o bloco rúnico). Animado: anéis girando devagar em sentidos opostos e o centro respirando.
- **Fundo da Marca** (`MarkedBackdrop`): só existe **enquanto um traço é compartilhado pela Marca** (some quando é encerrado), entrando em fade. Camada `fixed -z-10` atrás da ficha (a `main` é `relative isolate`) com névoa rubi, o sigilo grande à direita e runas subindo. Modo performance e movimento reduzido: sigilo parado, sem runas subindo.
- **Traço da Marca** (`SharedTraitEntry`): acima dos traços próprios, cartão opaco (`bg-void-800` com degradê rubi) dentro de uma borda de 1px com gradiente cônico dourado e rubi girando (`.marked-border`, ângulo animado por `@property --marked-angle`, sem elemento girando, então não aparecem cantos). Sem sigilo de fundo no cartão (a Marca fica só no fundo da página); ícone Othala pequeno, selo "Pela Marca", nome em dourado e "compartilhado por X" com o retrato; sem editar, excluir, mostrar ou reordenar. "Encerrar" só para a ficha de origem e o Mestre (confirmado por `ConfirmDialog`).
- **Texto recolhido** (`ExpandableText`): o fim do texto some por `mask-image`, não por uma camada escura, então combina com qualquer fundo.
- **Alma de Marcado** (`MarkedSoulPanel`): painel primary com regras, caixa de estado (traço ativo, chamado pendente ou nenhum) e o botão mystic "Compartilhar traço" (desabilitado com o motivo em `aria-describedby`).
- **Chamado da Marca** (`MarkedProposalModal`, global no layout da mesa): cartão do traço oferecido com o retrato de quem compartilha, contagem regressiva, lista dos Marcados com o status (Aguardando, Aceitou em teal, Recusou em vermelho) e, nas fichas que a conta responde, "Recusar" e "Aceitar" (mystic, com foco inicial). "Responder depois" fecha e o painel oferece "Responder pedido da Marca". O resultado abre num modal pequeno com o sigilo entrando por `marked-seal` (dourado e girando quando a Marca se une, apagado quando falha).
