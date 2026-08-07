# Deploy e CI/CD

## Servidor

Baseline recomendado para provider externo:

- Linux com 2 vCPU e 4 GB de RAM.
- 20 GB ou mais de disco.
- Docker e Compose.
- portas 80/443 públicas;
- porta 22 restrita sempre que possível.

Não é necessário GPU.

## Preparação

```bash
sudo mkdir -p /opt/price-flyers
sudo chown deploy:deploy /opt/price-flyers
git clone <repository> /opt/price-flyers
cd /opt/price-flyers
cp .env.example .env
mkdir -p data/flyers data/backups
sudo chown -R 1000:1000 data/flyers
```

Preencha `.env`, gere a senha do Caddy e mantenha o arquivo com permissão `600`. Em `.env`, coloque o hash bcrypt entre aspas simples para preservar os caracteres `$`:

```env
BASIC_AUTH_HASH='$2a$14$...'
APP_HOST=precos.seudominio.com
APP_ORIGIN=https://precos.seudominio.com
```

O UID `1000` é o usuário `node` da imagem da API. Se o servidor usa outro mapeamento, ajuste a propriedade da pasta persistente sem torná-la gravável por todos.

## Persistência

- PostgreSQL: volume nomeado, exportado por `pg_dump`.
- Folhetos: `./data/flyers:/data/flyers`.
- Backups: `./data/backups`.
- TLS: volume do Caddy.

O backup local não protege contra perda total do servidor. Copie periodicamente `data/backups` para outra máquina.

## GitHub Actions

O pipeline executa CI em pull requests e CI/CD em `main`.

Segredos necessários:

- `DEPLOY_HOST`
- `DEPLOY_USER`
- `DEPLOY_SSH_KEY`
- `DEPLOY_KNOWN_HOSTS`

Variável do repositório:

- `DEPLOY_PATH`, por exemplo `/opt/price-flyers`.

O usuário SSH precisa apenas acessar o clone e executar Docker. O repositório no servidor usa uma deploy key somente leitura.

## Deploy

O workflow chama:

```bash
./scripts/deploy.sh <commit-sha>
```

O script:

1. bloqueia concorrência;
2. valida o SHA;
3. cria backup da versão atual;
4. faz checkout do SHA exato;
5. constrói imagens;
6. executa migrations;
7. sobe o Compose;
8. aguarda healthcheck.

No primeiro deploy não há banco anterior e o backup é corretamente ignorado.

Migrations destrutivas exigem procedimento específico e não devem ser aplicadas automaticamente.

## Segurança

- Não use um self-hosted runner no mesmo servidor público se workflows não forem totalmente confiáveis.
- Proteja `main` e exija CI verde.
- Fixe permissões mínimas do `GITHUB_TOKEN`.
- Não armazene `.env` no GitHub.
- A CI usa mocks; `GEMINI_API_KEY` só existe no servidor.
- A aplicação inteira fica atrás do Basic Auth do Caddy; API e PostgreSQL não publicam portas.
- Configure orçamento do GitHub Actions com interrupção ao atingir o limite gratuito.

## Restauração

Liste backups:

```bash
ls -1 data/backups
```

Restaure explicitamente:

```bash
./scripts/restore.sh data/backups/20260807-120000 --yes
```

O restore sobrescreve banco e pasta de folhetos e precisa ser ensaiado antes de produção.

Durante a restauração, API e web são interrompidas e reiniciadas automaticamente. A pasta anterior de folhetos é mantida com sufixo `before-restore` para recuperação manual.
