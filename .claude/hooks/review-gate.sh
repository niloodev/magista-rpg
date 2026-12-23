#!/usr/bin/env bash
set -euo pipefail

ROOT="$(git -C "$(dirname "$0")" rev-parse --show-toplevel 2>/dev/null)" || exit 0
STATE_FILE="$ROOT/.claude/.review-state"
MAX_STATES=50
cd "$ROOT"

current_tree() (
  tmp="$(mktemp -d)" || exit 1
  trap 'rm -rf "$tmp"' EXIT
  objects="$(realpath "$(git rev-parse --git-path objects)")" || exit 1
  index="$(git rev-parse --git-path index)" || exit 1
  if [ -f "$index" ]; then cp "$index" "$tmp/index" || exit 1; fi
  mkdir "$tmp/objects" || exit 1
  export GIT_INDEX_FILE="$tmp/index"
  export GIT_OBJECT_DIRECTORY="$tmp/objects"
  export GIT_ALTERNATE_OBJECT_DIRECTORIES="$objects"
  git add -A -- . >/dev/null 2>&1 || exit 1
  git rm -q --cached --ignore-unmatch -- .claude/.review-state || exit 1
  git write-tree || exit 1
)

review_base() {
  local head
  while read -r _ head; do
    if printf '%s' "$head" | grep -Eq '^[0-9a-f]{40,64}$' && git merge-base --is-ancestor "$head" HEAD 2>/dev/null; then
      printf '%s' "${head:0:10}"
      return
    fi
  done < <(cat "$STATE_FILE" 2>/dev/null)
  head="$(git merge-base HEAD origin/main 2>/dev/null || true)"
  printf '%s' "${head:0:10}"
}

mark() {
  local head states
  head="$(git rev-parse --verify -q HEAD || echo none)"
  states="$(printf '%s %s\n' "$1" "$head"; grep -E '^[0-9a-f]{40,64} ' "$STATE_FILE" 2>/dev/null | grep -v "^$1 " || true)"
  printf '%s\n' "$states" | head -n "$MAX_STATES" > "$STATE_FILE"
}

if [ "${1:-}" = "--mark" ]; then
  if ! TREE="$(current_tree)"; then
    echo "Não marcado: o git não conseguiu ler todos os arquivos. Rode git add -A --dry-run para ver qual." >&2
    exit 1
  fi
  mark "$TREE"
  echo "Estado atual marcado como revisado."
  exit 0
fi

INPUT="$(cat || true)"
if printf '%s' "$INPUT" | grep -Eq '"stop_hook_active"[[:space:]]*:[[:space:]]*true'; then
  exit 0
fi

if ! CURRENT="$(current_tree)"; then
  cat <<'JSON'
{"decision":"block","reason":"A trava de revisão não conseguiu ler todos os arquivos do repositório, então não sabe se há mudança sem revisão. Rode `git add -A --dry-run` para ver qual arquivo falha (sem permissão de leitura ou pasta com repositório git vazio) e conte ao usuário."}
JSON
  exit 0
fi

if [ -f "$STATE_FILE" ]; then
  if grep -q "^$CURRENT " "$STATE_FILE"; then exit 0; fi
elif [ -z "$(git status --porcelain)" ] && [ -z "$(git log --oneline -1 HEAD --not --remotes 2>/dev/null)" ]; then
  mark "$CURRENT"
  exit 0
fi

BASE="$(review_base)"
BASE="${BASE:-HEAD}"

cat <<JSON
{"decision":"block","reason":"Revisão obrigatória antes de concluir: há mudanças de código ainda não revisadas, commitadas ou não. Base da revisão: \`${BASE}\` (veja \`git diff ${BASE}\` e \`git status --short\`). Se os revisores desta mudança já estão rodando, encerre sem marcar e espere o resultado. Se a mudança altera a tela e o usuário ainda não a validou nesta conversa, NÃO lance os revisores: rode antes a crítica com a skill \`impeccable\` se ainda não rodou, diga o que mudou e como conferir, peça a validação e encerre sem marcar. Se ele já validou, ou se nada muda na tela, lance AGORA, em paralelo (na mesma mensagem), os agentes \`security-reviewer\`, \`quality-reviewer\`, \`performance-reviewer\` e \`regression-reviewer\` com a ferramenta Agent. No prompt de cada um, informe a base \`${BASE}\` e descreva a demanda (inclusive o pedido do usuário), os arquivos alterados, os docs de conceito tocados (índice do CLAUDE.md) e o que merece atenção (eles começam sem o contexto desta conversa). Quando os quatro responderem: corrija os achados confirmados que forem da demanda atual, rode de novo lint, typecheck e testes, e então rode \`.claude/hooks/review-gate.sh --mark\`. No resumo final para o usuário, inclua o veredito de cada revisor e o que foi corrigido ou ficou pendente. Se a diferença não é código desta demanda (só conversa, docs triviais, número da versão, troca de branch ou pull de algo já revisado), explique isso em uma linha e rode \`.claude/hooks/review-gate.sh --mark\` sem lançar os agentes."}
JSON
