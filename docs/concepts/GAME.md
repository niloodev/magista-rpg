---
paths:
  - "packages/shared/src/game/catalog/**"
  - "packages/shared/src/game/rules/**"
  - "packages/shared/src/game/dice/**"
  - "packages/shared/src/game/rolls/**"
  - "apps/api/src/core/controllers/roll/**"
  - "apps/api/src/core/services/dice/**"
  - "apps/api/src/realtime/handlers/rolls/**"
  - "apps/api/src/realtime/broadcasts/feed/**"
  - "apps/api/src/realtime/handlers/presence/**"
  - "apps/web/src/modules/table/**"
  - "e2e/tests/rolls.spec.ts"
  - "e2e/tests/ping.spec.ts"
  - "e2e/tests/levelup.spec.ts"
---

# Regras do jogo, rolagens e mesa

Conceito: atributos, classes, perícias, combate, subida de nível, rolagens (servidor, crítico, revelação), feed, animação de dados, ping de traço/item e latência. Código: `packages/shared/src/game/{catalog,rules,dice,rolls}`, `apps/api/src/core/controllers/roll`, `apps/api/src/realtime/handlers/roll*`, `apps/web/src/modules/table`.

Extraído da ficha Roll20 atual (`index.html` da pasta `Protótipo de Ficha (legado)`, fora do repositório) e das notas de classes. Base adaptada de D&D 5e.

Implementação (fonte da verdade no código): `packages/shared/src/game/` com `catalog` (classes, perícias, tabelas), `rules` (`deriveSheet` calcula todos os valores derivados), `dice` (parser e rolagem) e `rolls` (`buildRollSpec`, um tipo de rolagem por botão da ficha). O schema da ficha é `characterSheetSchema` (versão 1) em `packages/shared/src/schemas/character`. Valores derivados nunca são salvos. A importação dos 7 personagens reais conferiu CA, proficiência, Dano Base, deslocamento, dado de vida, peso, mods, CDs e as 21 perícias com o Roll20, sem diferenças.

## Atributos

FOR, CON, DES, INT, SAB, CAR (chaves `for`, `con`, `des`, `int`, `sab`, `car`).

- Valor vazio conta como 10.
- **Modificador** = `trunc((valor - 10) / 2)` (9 → 0, 7 → -1). Difere do D&D (`floor`) de propósito: decisão do mestre, manter igual ao Roll20.
- **CD do atributo** = `10 + mod (+ proficiência se marcado proficiente)`.
- Teste de atributo: `1d20 + mod` (não soma proficiência).

## Progressão

- Nível 1 a 99. **Proficiência** = `clamp(ceil(nível / 2), 1, 10)`.
- Tabelas de classe cobrem níveis 1 a 12; acima disso o Dano Base mantém o último dado e soma +1 fixo por nível.

## Classes

Sem Classe, Arcanista, Vanguardista, Caçador, Médium, Rúnico, Liturgista, Fadador, Executor, Trilhador.

| Classe       | CA base | Desloc. (normal / bônus) | Dado de Vida | Atributos proficientes típicos |
| ------------ | ------- | ------------------------ | ------------ | ------------------------------ |
| Sem Classe   | 7       | 8m / 8m                  | 4 + 1d2      | nenhum                         |
| Arcanista    | 9       | 8m / 8m                  | 4 + 1d2      | INT, SAB                       |
| Vanguardista | 12      | 7m / 8m                  | 8 + 1d4      | FOR, CON                       |
| Caçador      | 10      | 9m / 12m                 | 6 + 1d3      | DES, SAB                       |
| Médium       | 9       | 8m / 8m                  | 5 + 1d3      | SAB, CAR                       |
| Rúnico       | 10      | 8m / 8m                  | 6 + 1d3      | INT, CON                       |
| Liturgista   | 9       | 8m / 10m                 | 5 + 1d3      | CAR, SAB                       |
| Fadador      | 10      | 9m / 12m                 | 5 + 1d3      | SAB, INT                       |
| Executor     | 11      | 10m / 12m                | 6 + 1d3      | DES, FOR                       |
| Trilhador    | 10      | 12m / 14m                | 6 + 1d3      | DES, SAB                       |

- **CA** = CA base da classe + soma da CA dos itens do inventário.
- **Dado de Vida** = valor da tabela ± mod de CON. Vida e Sanidade **atuais** são editadas por jogador e Mestre (nunca acima do máximo para o jogador); os **máximos** só pelo Mestre, normalmente pela subida de nível.
- **Dado de Sanidade** = `13 + 1d7 + mod SAB`.
- **Iniciativa** = `1d20 + mod DES` (vai para a ordem de turno).

### Dano Base por nível (1 a 12)

| Classe                     | 1                    | 2     | 3     | 4             | 5      | 6      | 7              | 8      | 9      | 10               | 11     | 12      |
| -------------------------- | -------------------- | ----- | ----- | ------------- | ------ | ------ | -------------- | ------ | ------ | ---------------- | ------ | ------- |
| Sem Classe                 | 1d4                  | 1d4   | 1d4   | 1d6           | 1d6    | 1d6    | 1d8            | 1d8    | 1d8    | 1d10             | 1d10   | 1d10    |
| Arcanista                  | 1d6                  | 1d6   | 1d6+1 | 1d8+1         | 1d8+2  | 1d8+3  | 1d10+3         | 1d10+4 | 1d10+6 | 1d12+6           | 1d20+8 | 1d20+10 |
| Vanguardista               | 1d4+3                | 1d4+4 | 1d4+5 | 1d4+6         | 1d4+7  | 1d6+8  | 1d8+9          | 1d8+10 | 1d8+11 | 1d8+12           | 1d8+13 | 1d8+14  |
| Caçador                    | 2d8                  | 2d8   | 2d8+1 | 2d8+2         | 1d12+2 | 1d12+3 | 1d12+4         | 1d12+5 | 1d12+6 | 1d12+7           | 1d12+8 | 1d12+9  |
| Médium, Rúnico, Liturgista | 1d4                  | 1d4   | 1d4+1 | 1d4+1         | 1d6    | 1d6    | 1d6+1          | 1d6+1  | 1d6+1  | 1d6+2            | 1d6+2  | 1d6+3   |
| Fadador                    | 1d4+2 (níveis 1 a 3) |       |       | 1d6+2 (4 a 6) |        |        | 1d8+2 (7 a 9)  |        |        | 1d10+2 (10 a 12) |        |         |
| Executor                   | 2d8                  | 2d10  | 2d12  | 3d8           | 3d10   | 3d12   | 4d8            | 4d10   | 4d12   | 5d8              | 5d10   | 5d12    |
| Trilhador                  | 1d8+4 (níveis 1 a 6) |       |       |               |        |        | 1d8+5 (7 a 12) |        |        |                  |        |         |

## Subida de nível (só o Mestre)

- Feita pelo modal "Subir de nível" da ficha (para jogadores, no lugar do botão há o texto "O Mestre sobe o nível."). O servidor rola **Dado de Vida** (tabela da classe ± mod CON) e **Dado de Sanidade** (`13 + 1d7 + mod SAB`), soma os resultados na Vida máxima e na Sanidade máxima (e opcionalmente nas atuais) e sobe o nível em 1 (máximo 99). Regras em `buildLevelUpSpec` / `applyLevelUp` (shared), endpoint `POST /characters/:id/level-up`.
- **Campos só do Mestre**: classe, nível, Vida máxima e Sanidade máxima. O servidor recusa (403) qualquer salvamento de jogador que altere esses campos (`touchesGmOnlyFields`).

## Perícias (21)

Valor = mod do atributo + (proficiência se marcada). Teste: `1d20 + valor`.

- **FOR**: Atletismo
- **DES**: Acrobacia, Furtividade, Prestidigitação
- **INT**: Arcanismo, Simbologia, Engenharia, História, Investigação, Religião, Medicina
- **SAB**: Natureza, Adestramento, Intuição, Reconhecer (chave `identificar`), Percepção, Sobrevivência
- **CAR**: Atuação, Enganação, Intimidação, Persuasão

## Habilidades e Reino Interior

Listas com a mesma estrutura: nome, atributo de ataque, dado de dano, dano fixo, atributo de dano, flag "soma Dano Base", flag "soma proficiência no ataque", descrição.

- Ataque = `1d20 [+ mod do atributo de ataque] [+ proficiência]`.
- **Crítico** (20 natural no dado do Ataque): o Dano sai com o valor **máximo possível** (cada dado somado no maior lado, dado subtraído em 1), marcado como "Máximo" no feed e na animação. Regra em `rollSpecRows` (shared).
- Dano = `dado [+ Dano Base] [+ dano fixo] [+ mod do atributo de dano]`.
- Devem ser recalculados quando atributos, nível ou classe mudarem (o Roll20 não fazia isso).
- Formato de texto das habilidades (guia de estilo): `[Alcance: X, efeito/dano, ATRIBUTO, CD opcional]` seguido de descrição curta.

## Combate: bloqueios e Aberturas

- **Bloqueio Firme (CON)**: `1d20 + mod CON`. Sucesso: reduz dano em `floor((nível + CON) / 2)`. Extremo (+20): reduz em `CON + nível` (CON é o valor bruto). Falha: dano normal.
- **Bloqueio Desviante (DES)**: `1d20 + mod DES`. Sucesso: esquiva total. Extremo (+17): esquiva + 1 Abertura. Falha: dano normal, desvantagem em DES e ataques contra você com vantagem no próximo turno.
- **Bloqueio Agressivo (CON)**: `1d20 + mod CON`. Sucesso: anula o dano. Extremo (+17): anula + 2 Aberturas. Falha: 150% do dano e desvantagem em todos os dados no próximo turno.
- **Aberturas** (contador ≥ 0) são gastas em: +1 no dado de ataque (1), ignorar CA do inimigo (1), Contra-ataque (1; teste `1d20 + mod FOR`, resultado natural < 5 perde todas), Gasto avançado (4: dano dobrado e ignora CA no turno). Todo gasto aparece no painel de rolagens: o Contra-ataque pela própria rolagem e os outros como um cartão "Abertura" (ping `kind: "opening"`, o `id` é a chave da ação) com o efeito e "Gastou N Abertura(s) · restam X", lido da ficha salva depois do gasto; o botão vira "Na mesa" por alguns segundos, como o "Mostrar" dos traços.

## Alinhamentos e Caminhos

- Alinhamentos: Arcana (matéria/elementos), Anima (alma/emoção), Lux (criação), Nox (destruição).
- Caminhos do Meio: Onírico (Arcana+Anima), Entropia (Lux+Nox), Vodu (Arcana+Nox), Bênção (Anima+Lux), Anátema (Anima+Nox, valor legado `Morte`), Talismã (Arcana+Lux, valor legado `Vida`).
- **Alma de Marcado**: ver `docs/concepts/FEATURES.md`.

## Rolagens (servidor e tempo real)

- Rolagens acontecem no servidor a partir da ficha salva (`buildRollSpec` + `rollSpecRows` do shared, que maximiza o dano no crítico); o cliente só diz o que rolar. Pings usam `buildPingSpec` e viram um cartão do feed sem linhas de dados (`kind` `trait`, `item` ou `opening`). A web salva pendências (`flush`) antes de rolar.
- Quem rola recebe o resultado na hora pelo ack (para tocar a animação `DiceRollOverlay`); a mesa toda (inclusive quem rolou) só recebe `roll:result` depois de `ROLL_REVEAL_DELAY_MS` (fases rolling + adding de `ROLL_PHASES_MS`, no shared), para ninguém ver o resultado antes da animação.

## Mostrar na mesa (ping de traço e item)

- **Mostrar na mesa** (ping): jogador com acesso ou Mestre manda um traço ou item da ficha salva para o histórico de rolagens; a mesa toda vê um cartão com nome, descrição e, no item, Qtd., peso e CA.
- **Mostrar na mesa**: traços e itens têm o botão ghost "Mostrar" (`PingButton`, ícone `send`; vira "Na mesa" com `check` teal por alguns segundos). O cartão no feed usa a moldura normal, ícone do tipo, subtítulo "Traço" ou "Item" e as notas (resumo do item e descrição), sem linhas de dados.

## Crítico (20 natural): visual

Tema dourado sólido (`--magista-gold-*`, `text-gold-*`), **sem efeitos de iluminação** (nada de raios, faíscas, brilho pulsante, shimmer ou varredura de luz; foram removidos por ficarem com aspecto bugado). Na animação: hexágono com borda dourada, total em `text-gold-300` com entrada `crit-slam`, texto "Crítico! · 20 natural". No feed: cartão com borda e fundo dourados, selo "Crítico" e hexágono dourado. O Dano de um ataque crítico sai no máximo e ganha o rótulo dourado "Máximo" (feed e animação). Subida de nível usa variante teal no feed.

## Animação de dados

- Dice Roll Popup do protótipo implementado em `modules/table/components/organisms/DiceRollOverlay`: hexágono, fase Rolling (números girando a cada 50ms + runa flutuando, 1800ms), Adding (dados + modificador, 1200ms) e Result (total com brilho, 2600ms, outras linhas como Dano abaixo, 20/1 natural destacado). Esc ou clique fecham. Keyframes `pulse-breath`, `float-rune`, `flash-out`, `pop-in`, `slide-down-in`. Com movimento reduzido abre direto no resultado.
- Entrada e saída da rolagem: o backdrop só faz fade (`overlay-in`/`overlay-out`) e o conteúdo entra com `dice-in` (sobe 16px e cresce de 0,9, 420ms, `--magista-ease-pop`) e sai com `dice-out` (desce 8px e encolhe para 0,96, 260ms); o root marca `data-state="open" | "closing"` e só desmonta depois da saída (`FADE_OUT_MS`, a mesma duração passada ao CSS por `--dice-out-ms`). Só `transform` e `opacity` animam.
- Futuras: menu de dados (opacity 0 → 1 + translateY 8 → 0 em 300ms).

## Ping (latência)

Ao lado de "Mesa conectada" (barra de status da ficha e barra superior da Arena, a partir de `md`), o `LatencyBadge` (`modules/table/components/molecules`) mostra o tempo de ida e volta até o servidor em texto 12px com números tabulares: teal até 120 ms, dourado até 300 ms e vermelho acima. A largura de "000 ms" fica sempre reservada (sem salto quando a primeira medida chega, e o skeleton não precisa de cópia); fora de "conectada" não mostra número. Não é anunciado (muda a cada 5 s); o valor fica no `title` e no texto acessível "Ping: 42 ms".
