# Cobrança do futebol

Painel do responsável em TypeScript, Node.js 26.15.0 LTS e Fastify/EJS. Aplicação
e sessões usam MySQL 8.4/InnoDB com Drizzle/mysql2. Web e worker compartilham a
mesma imagem Docker, com processos separados. Requisitos vigentes na
[spec #1](https://github.com/DevDouglasFigueiredo/cobranca-futebol/issues/1).

Os tickets #5 e #6 entregam autenticação, cadastro de mensalistas, configuração
e consulta de mensalidades por competência. Esta configuração usa dados fictícios, não realiza envios e não altera
o ambiente da prova Evolution.

## Desenvolvimento com Compose e HTTPS local

Pré-requisitos: Docker com Compose, OpenSSL, shell POSIX e navegador. Execute na
raiz do repositório. Não é necessário instalar Node no host para usar Compose.

```sh
sh scripts/setup-dev.sh
docker compose up -d --build
docker compose ps -a
docker compose run --rm web npm run account -- provision
```

O primeiro comando gera `.env` com senhas e segredo de sessão aleatórios, ajusta
UID/GID e gera certificados em `.local/tls/`. Arquivos existentes são preservados.
Se preferir configuração manual, copie `.env.example` para `.env` e preencha os
três segredos com valores diferentes de `openssl rand -hex 32`.

Importe **somente `.local/tls/ca.pem`** como autoridade confiável nas configurações
de certificados do navegador de desenvolvimento. Não importe nem compartilhe
`ca-key.pem` ou `key.pem`. A aplicação fica em **https://localhost:3443**. O comando
de provisionamento solicita e-mail, senha oculta e confirmação; use uma identidade
fictícia, por exemplo `responsavel@example.test`, sem reutilizar senha pessoal.

O certificado do servidor vale 90 dias e a autoridade local, 365 dias. Para renovar,
pare o web, mova a pasta `.local/tls` para local privado de backup e execute
`sh scripts/local-tls.sh`; importe a nova autoridade e reinicie o web. Remova a
autoridade antiga da confiança do navegador quando não for mais necessária.
Não desabilite validação TLS nem remova Secure dos cookies.

Somente a porta HTTPS está publicada, em loopback. MySQL permanece na rede Docker.
O serviço `migrate` termina com código zero antes de iniciar web/worker. Não apague
o volume para resolver erro de migração. Para observar a operação:

```sh
docker compose logs --tail=100 web worker migrate
docker compose restart web
docker compose stop
docker compose up -d
```

Conta e sessões persistem no volume `mysql-data`; reiniciar o web não encerra
sessões válidas. `docker compose down` preserva dados; `down -v` apaga o banco.
Esta stack de desenvolvimento não deve ser usada como ativação de produção.

## Conta e recuperação

```sh
docker compose run --rm web npm run account -- provision
docker compose run --rm web npm run account -- recover
```

Provisionamento só permite uma conta. Recuperação pede o e-mail já cadastrado e
uma nova senha; invalida todas as sessões anteriores. Login aceita e-mail sem
diferenciar maiúsculas e ignora espaços nas extremidades do e-mail. Senha preserva
espaços e usa Argon2id. Novas senhas devem conter de 6 a 18 caracteres, pelo menos
uma letra maiúscula e um número (0 a 9). Não é obrigatório usar símbolo. Senhas
já cadastradas continuam válidas até serem recuperadas; o login não reaplica a
política de criação, evitando bloquear contas existentes. Não passe senhas em argumentos,
variáveis de comando ou pipes; comandos administrativos exigem terminal interativo.

Sessão expira oito horas após login, sem renovação. “Sair desta sessão” preserva
outras sessões. Login limita dez tentativas por IP em quinze minutos; o contador
em memória reinicia com o web. O painel ainda não confia em cabeçalhos de proxy.
O túnel e a validação de produção pertencem ao #16.

## Migrações e testes

Para desenvolvimento fora da imagem, use Node 26.15.0 (`nvm use`) e `npm ci`.
O Node do host não é necessário para operar a stack Compose.

```sh
npm ci
npm run typecheck
npm run db:generate
docker compose -f compose.test.yaml up -d --wait
npm test
docker compose -f compose.test.yaml down
```

`db:generate` gera SQL e snapshots para revisão; não usa `push` no banco. Migrações
SQL ficam em `backend/db/migrations`. Para aplicar uma nova migração na stack:

```sh
docker compose stop web worker
docker compose build
docker compose run --rm migrate
docker compose up -d
```

Não aplique migrações simultâneas. DDL MySQL não oferece rollback transacional
completo; revise SQL antes de aplicar. As tabelas da aplicação devem usar InnoDB.

Testes usam `node:test`, MySQL real descartável em `127.0.0.1:33079/cobranca_test`,
identidades fictícias e relógio controlado para expiração. A suíte apaga somente
dados desse banco de teste e rejeita configuração fora de localhost ou com outro
nome de banco. O MySQL de teste usa tmpfs e perde dados ao ser removido. Os testes
de integração exigem os certificados gerados por `setup-dev.sh` e fazem chamadas
HTTPS reais, validando a autoridade local. Nenhuma conexão Evolution é necessária.

O `npm run test:unit` testa regras e templates em isolamento. A integração cobre
provisionamento, recuperação, CSRF, cookies, expiração, persistência após reinício,
logout por sessão e gravações concorrentes contra uma sessão revogada. Confira
também login/erro/logout pelo navegador em tela estreita e larga, usando teclado.

`REAL_SENDS_ENABLED=false` é imposto pelo Compose e exigido na inicialização de
web/worker. O worker limpa sessões expiradas e recupera mensalidades ausentes na inicialização
e a cada minuto. A imagem final não inclui ferramentas de desenvolvimento. Um
override restrito de esbuild corrige a dependência transitiva antiga do Drizzle
Kit; validar geração de migrações ao atualizar essa ferramenta.


## Mensalistas e competências

Após entrar, abra “Mensalistas e mensalidades”. Configure início da operação,
valor, vencimento, chave Pix e recebedor. O início aceita mês atual ou futuro e
fica fixo após a primeira mensalidade. Padrões são R$ 100 e dia 10. Alterações de
valor e vencimento valem para competências futuras. Dias inexistentes usam o
último dia do mês.

Cadastre nome e WhatsApp com DDI e DDD. Marque sua própria participação como
responsável. Entrada padrão ocorre no próximo mês, respeitando o início da
operação. A opção de incluir no mês atual gera obrigação integral. A lista mantém
ordem de cadastro. Edição atualiza o contato imediatamente e o nome nas próximas
competências. Desativação preserva obrigações existentes e encerra participação
para competências futuras. Consulte meses anteriores no filtro de competência.

Mudanças de chave Pix são auditadas. O serviço e o worker preservam mensalidades
existentes e recuperam meses ausentes sem criar dívida anterior ao início.
Aplicar a migração do #6 antes de atualizar web e worker conforme os comandos de
migração acima. Dados de autenticação existentes são preservados.
