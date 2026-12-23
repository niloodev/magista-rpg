---
paths:
  - "apps/web/src/modules/library/**"
  - "apps/web/src/shared/tree/**"
  - "apps/web/src/shared/components/organisms/{FolderTree,TreeSearchResults}/**"
  - "apps/web/src/shared/components/molecules/{FolderRow,FolderRowSkeleton,RowControlsSkeleton,DropIndicator,DragPreview}/**"
  - "apps/web/src/shared/hooks/useStoredFolders/**"
  - "apps/api/src/core/controllers/library/**"
  - "apps/api/src/core/controllers/account/**"
  - "apps/api/src/core/controllers/folderActions/**"
  - "apps/api/src/core/models/folder/**"
  - "apps/api/src/core/models/folderTree/**"
  - "apps/api/src/core/models/account/**"
  - "apps/api/src/core/controllers/accountEmail/**"
  - "apps/api/src/realtime/broadcasts/libraries/**"
  - "apps/api/src/routes/folders/**"
  - "apps/api/src/routes/library/**"
  - "apps/api/src/routes/accounts/**"
  - "packages/shared/src/schemas/library/**"
  - "packages/shared/src/schemas/account/**"
  - "e2e/tests/library.spec.ts"
---

# Biblioteca de fichas, pastas e contas

Conceito: acesso por papel, contas e liberação de fichas, biblioteca com pastas e arrastar e soltar (`FolderTree`, também usado por cenas e imagens). Código: `apps/web/src/modules/library`, `apps/api/src/core/controllers/{library,account,accountEmail}`, `apps/api/src/core/models/{folder*,account*}`.

## Regras (acesso)

- **Jogador** (`PLAYER`): entra com o login da conta + senha (contas importadas usam o nome do personagem como login). Pode ter **várias fichas**: abre, edita e rola com as que o Mestre liberou para a conta. Vê suas fichas em lista, com busca. Não cria nem exclui fichas.
- **Mestre** (`GM`): conta própria; vê todas as fichas e o chat. Na biblioteca de fichas (`/mesa`) organiza tudo em **pastas aninhadas** (árvore com drag and drop: reordenar, mover para dentro de pastas, tirar para a raiz), cria e exclui fichas, cria contas de jogador e libera o **acesso** de cada ficha para uma ou mais contas (acesso N:N, tabela `character_access`).
- **E-mail da conta**: obrigatório em toda conta nova (modal de contas, `account:create-gm`, `import:roll20` com `--emails`) e único. Só vale para recuperar a senha depois de confirmado pelo link; sem confirmar, a pessoa entra normalmente e vê o aviso no Perfil, onde troca o e-mail (com a senha) ou pede outro link. Não dá para remover. A coluna aceita vazio só por causa das contas antigas: `account:emails -- <arquivo>` as preenche a partir de linhas `login,e-mail`, sem mexer em senha, fichas ou acessos (confere a lista inteira antes de gravar; `--dry-run` só confere; rodar de novo reenvia o link a quem ainda não confirmou).
- Ordem manual: pastas e fichas guardam `position` dentro da pasta-pai; as listas da ficha (habilidades, Reino Interior, inventário, traços) também podem ser reordenadas por drag and drop pelo jogador e pelo Mestre.

## Implementação

Pastas na API: as quatro árvores (fichas, cenas, imagens e Jornal) usam a mesma implementação. `models/folderTree` (`createFolderTree`) recebe as tabelas e cuida de listar, criar, renomear, excluir e mover, com as pastas travadas durante a mudança; a ordem é gravada por SQL, sem mexer no `updatedAt` das fichas (a versão usada nos conflitos). `controllers/folderActions` (`createFolderActions`) cuida de papel, validação e recusas, e cada controller passa as próprias mensagens e como mover o seu item. Mudou aqui: rode `npm run test:db`.

Pastas na web: as regras da árvore (índice, mover, busca, id de arrasto) ficam em `shared/tree`, as peças visuais em `shared/components` (`FolderTree`, `TreeSearchResults`, `FolderRow`, `DropIndicator`, `DragPreview` e os skeletons das linhas) e as pastas abertas de cada aparelho em `useStoredFolders` (`shared/hooks`). Quando recarregar fica com cada módulo, porque a regra muda (espera, dado recente).

Biblioteca de fichas: módulo `modules/library` (organism `CharacterLibrary` na `/mesa`, `FolderTree` com dnd-kit para o Mestre, lista plana para o jogador e para a busca; `librarySlice` com dados, busca e pastas expandidas, salvas por visitante no `localStorage`). Movimentos são otimistas (`applyMove`, mesma regra do servidor) e desfeitos se a API recusar. Ficha: o `sheetSlice` guarda as fichas abertas na aba por id (`sheets[characterId]`, cada uma com carregamento, rascunho e autosave próprios; respostas de uma ficha que não foi aberta são ignoradas), e a `SheetPage` lê só a entrada do seu id, então trocar de ficha vai direto ao skeleton. Posição e pasta das fichas são gravadas por SQL direto, sem mexer no `updatedAt` usado na concorrência do autosave. Listas da ficha usam o organism genérico `shared/components/organisms/SortableList`.

Recuperação de senha e e-mail: controller `accountEmail` (API), service `core/services/mail` (SMTP; no dev cai no Mailpit, http://localhost:8025), páginas `/esqueci-senha`, `/redefinir-senha` e `/confirmar-email` em `modules/auth` (`AuthScreen` + `AuthPanel`, a moldura do login com logo menor e título) e `EmailForm` no Perfil. Segurança do fluxo: `docs/reference/SECURITY.md`.

## Design

- **Árvore do Mestre** (`FolderTree` de `shared/components/organisms`, a mesma das cenas, das imagens e do Jornal): linhas compactas. Pasta (`FolderRow`) tem uma **aba** em cima (corte diagonal teal); aberta, o conteúdo fica num corpo com borda teal logo abaixo, indentado, como uma pasta aberta. Ficha (`CharacterRow`): token, nome (Cinzel, cor fixa, sem mudar no hover), classe · nível, selos teal das contas com acesso e menu de ações (`ActionMenu`, padrão WAI-ARIA menu).
- **Arrastar**: alça (`grip-vertical`) para teclado; com o mouse a linha inteira arrasta. No meio de uma pasta o item entra (realce teal), nas bordas aparece a linha de inserção (`DropIndicator`) antes/depois; segurar sobre pasta fechada a abre. A linha "Todas as fichas" no topo vira zona "solte aqui para tirar da pasta". Pelo teclado as setas pulam entre essas posições. A prévia (`DragPreview`) vai num portal no `body` (o `backdrop-blur` dos painéis desalinharia elementos `fixed`). Movimento travado no eixo vertical.
- Jogador e resultados de busca: lista plana de `CharacterRow` (a busca mostra o caminho da pasta).
- **Navegação da mesa** (cabeçalho da `/mesa`): no celular é uma linha inteira de botões iguais de 56px, ícone sobre rótulo; a partir de `sm`, botões pequenos lado a lado. A Arena só tem destaque rubi a partir de 1024px, onde ela abre.
- **Nova senha de um jogador** (Contas, só Mestre): a chave ao lado da conta pede confirmação e mostra a senha gerada na mesma caixa da conta criada, uma única vez (o modal só fecha por "Ok, anotei"). O jogador com e-mail confirmado recebe um aviso, sem a senha: ele a pede ao Mestre. Contas de Mestre não têm a chave: a delas troca no Perfil, por e-mail ou pela linha de comando.
- **Busca nas árvores** (`TreeSearchResults`, usado por Mapas e Jornal): com texto no campo, a árvore dá lugar a uma lista plana em ordem alfabética, com a mesma linha do item e a pasta dele embaixo; nada se arrasta durante a busca (`searchLeaves`).
