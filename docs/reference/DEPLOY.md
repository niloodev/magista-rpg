---
paths:
  - "deploy/**"
  - "scripts/prod/**"
  - "docker-compose*.yml"
  - "**/Dockerfile*"
  - ".env.production.example"
  - ".dockerignore"
---

# Produção no PC do Mestre

A mesa roda no PC do Mestre, só quando ele quer, exposta pelo túnel HTTPS do playit.gg. Tudo roda no Docker, com dados próprios: o banco e as imagens de produção ficam em volumes separados dos de desenvolvimento, então o seed e o e2e nunca tocam nas fichas reais.

```
navegador --https--> playit.gg (repassa o TLS cru) --> agente do playit (container, rede do host) --> 127.0.0.1:443 Caddy (certificado Let's Encrypt)
                                           /api/*  (sem o /api) -> api:3333 (HTTP, /api/media e o socket em /api/socket.io)
                                           resto                -> web:3000 (Next standalone)
api -> db (Postgres 17) e storage (SeaweedFS), na rede interna do compose
```

- **Origem única:** site e API ficam no mesmo endereço do túnel. A API fica atrás do prefixo `/api`, porque ela tem `/arena` e a web também.
- **Build sem domínio:** a web é compilada com `NEXT_PUBLIC_API_URL=/api`, então trocar o domínio do túnel é só mudar o `WEB_ORIGIN` no `.env.production`.
- **HTTPS:** o playit não termina o TLS: o túnel HTTPS repassa a conexão criptografada crua. Quem termina é o Caddy, com um certificado Let's Encrypt do `SITE_DOMAIN`, emitido e renovado sozinho pelo desafio TLS-ALPN (que passa pelo próprio túnel na 443, sem precisar da porta 80) e guardado no volume `caddy-data`. O cookie de sessão é `Secure` (a API não sobe em produção sem isso), então o acesso é sempre pelo `https://`; o `http://` do domínio não existe.
- **Portas:** o Caddy, o banco e o storage só escutam no `127.0.0.1` do PC. O banco e o storage ficam abertos ali para o backup e os comandos.

Arquivos: `docker-compose.prod.yml` (projeto `magista-prod`, com o agente do playit), `apps/api/Dockerfile`, `apps/web/Dockerfile`, `deploy/Caddyfile`, `scripts/prod/*.sh` e `.env.production` (gitignored, criado pelo `prod:init`).

## Primeira vez

Precisa de Docker com Compose, `openssl` e o Node 24 (`nvm use`) para os comandos de linha.

1. **Criar o env:** `npm run prod:init -- https://<endereço-do-túnel>` cria o `.env.production` com senhas e segredos aleatórios. Guarde uma cópia dele junto dos backups: sem ele, o banco restaurado não abre.
2. **Túnel:** no painel do playit, crie um agente do tipo Docker e ponha a chave dele em `PLAYIT_SECRET_KEY` no `.env.production` (o agente roda como o serviço `playit` do compose, com a rede do host, e liga e desliga junto com a mesa). O túnel HTTPS do domínio aponta para esse agente, em `127.0.0.1` com HTTP `80` e HTTPS `443` (`PROD_HTTP_PORT` e `PROD_HTTPS_PORT`). O agente do Windows não serve: ele não alcança as portas que o WSL repassa. Na primeira subida o Caddy pede o certificado assim que o túnel responde (`npm run prod:logs -- caddy` mostra "certificate obtained successfully"); o HTTP do domínio redireciona para o HTTPS.
3. **E-mail:** preencha `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` e `MAIL_FROM` no `.env.production` com os dados de qualquer provedor SMTP. Porta 587 usa STARTTLS (`SMTP_SECURE=false`); porta 465 usa `SMTP_SECURE=true`. Valores com espaço, `<`, `>`, `$` ou `#` vão entre aspas simples, porque os scripts leem o arquivo como shell: `MAIL_FROM='Magista <mesa@exemplo.com>'`. Sem `SMTP_HOST` a mesa funciona, mas ninguém confirma e-mail nem recupera a senha sozinho (a API avisa no log ao subir).
4. **Subir:** `npm run prod:up` compila as imagens, aplica as migrações e sobe tudo. Termina dizendo "Mesa no ar".
5. **Conta do Mestre:** `npm run prod:cli -- account:create-gm "Mestre" "mestre@exemplo.com"` mostra a senha gerada uma vez só.
6. **Importar o Roll20:**
   - Fichas e contas: `npm run prod:cli -- import:roll20 "<pasta 002 - Players>" --emails emails.csv`, que mostra as senhas das contas.
   - Mapas: `npm run prod:cli -- import:roll20-pages "<pasta pages>"`.
7. **Entrar:** abra o endereço do túnel e entre com a conta do Mestre.

## E-mail das contas que já existem

Contas criadas antes da recuperação por e-mail não têm endereço. Com o SMTP configurado e a mesa atualizada (`npm run prod:update`):

1. Crie um `emails.csv` (fora do git) com uma linha `login,e-mail` por conta. O login pode ter vírgula: vale a última da linha.
2. Faça um backup: `npm run prod:backup`.
3. Confira sem gravar: `npm run prod:cli -- account:emails emails.csv --dry-run`. Ele também lista quem ficou de fora.
4. Grave e envie os links: `npm run prod:cli -- account:emails emails.csv`. Qualquer erro na lista (login desconhecido, e-mail repetido) impede a gravação inteira. Senhas, fichas e acessos não mudam.

Se algum link não sair, resolva o envio e rode a mesma lista de novo: quem já confirmou fica como está e os outros recebem um link novo. O link vale 24 h; depois disso cada jogador pede outro no Perfil.

## Dia a dia

| Comando                                      | O que faz                                                                                                                                                                   |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run prod:up`                            | Liga a mesa (e recompila se o código mudou)                                                                                                                                 |
| `npm run prod:down`                          | Desliga a mesa. Os dados ficam nos volumes                                                                                                                                  |
| `npm run prod:status` · `npm run prod:logs`  | Estado dos containers · logs ao vivo (`npm run prod:logs -- api` só da API)                                                                                                 |
| `npm run prod:backup`                        | Banco (`db.dump`) e imagens (`storage/`) numa pasta datada em `BACKUP_DIR` (padrão `backups/`), guardando as `BACKUP_KEEP` mais novas                                       |
| `npm run prod:restore -- <pasta>`            | Substitui tudo pelo backup, pedindo confirmação e guardando antes os dados atuais                                                                                           |
| `npm run prod:update`                        | Sobe a versão do app (os aparelhos baixam os assets de novo), faz backup se a mesa estiver ligada, recompila e reinicia                                                     |
| `npm run prod:cli -- <comando> [argumentos]` | Roda um comando da API contra a produção: `account:create-gm`, `account:password`, `account:emails`, `import:roll20`, `import:roll20-pages`, `media:assets`, `storage:dump` |

Os containers usam `restart: unless-stopped`: desligados pelo `prod:down`, ficam desligados. Se o Docker ou o PC reiniciarem com a mesa ligada, ela volta sozinha. Para que ela volte depois de reiniciar o PC, o Docker precisa iniciar com o sistema.

O `prod:restore` desliga a mesa, guarda os dados atuais em `<data>_antes-do-restore` e carrega o backup num banco à parte. A troca só acontece se tudo entrou; se algo falhar antes, o banco da produção não muda e a mesa volta como estava (se estava desligada, só o banco e o storage ficam ligados). Todas as sessões e links de e-mail caem: cada um entra de novo, para uma sessão encerrada depois do backup não voltar a valer. Backups anteriores a uma migração servem: as que faltam são aplicadas ao religar. As imagens são só acrescentadas, nunca apagadas.

As pastas de backup só podem ser lidas pelo usuário que rodou o comando (elas têm e-mails e hashes de senha). Um backup interrompido não deixa pasta pela metade.

Para o `BACKUP_DIR` ficar fora do WSL (outro disco, uma pasta sincronizada), use um caminho como `/mnt/d/Magista/backups`. Em discos do Windows a restrição de leitura acima pode não valer: proteja a pasta pelo próprio Windows.

## IP real e `TRUST_PROXY`

Como o playit repassa o TLS cru, ele não consegue acrescentar o `X-Forwarded-For`: para o Caddy, toda conexão vem do agente do playit. Então `TRUST_PROXY=1` (a API confia só no Caddy, que descarta qualquer `X-Forwarded-For` vindo de fora) e todos os jogadores aparecem com o mesmo IP, dividindo o limite de tentativas de login de navegadores novos (30 falhas por IP a cada 15 min). Quem já entrou tem limite próprio: 600 requisições por minuto por conta, 3000 para as imagens e contagem de login por navegador. Para separar também os visitantes, o caminho é ligar o PROXY protocol no túnel (se o plano do playit oferecer) e o `proxy_protocol` no Caddy, ou ajustar o limite geral.
