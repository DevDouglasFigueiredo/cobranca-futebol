# Cobrança do futebol

Painel do responsável em TypeScript, Node.js 26.15.0 LTS e Fastify/EJS. Aplicação
e sessões usam MySQL 8.4/InnoDB com Drizzle/mysql2. Web e worker compartilham a
mesma imagem Docker, com processos separados. Requisitos vigentes na
[spec #1](https://github.com/DevDouglasFigueiredo/cobranca-futebol/issues/1).

O painel autenticado administra o cadastro e a pausa individual de cobranças.
Cobranças e conferências pertencem ao fluxo do WhatsApp. O Compose local simula envios.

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

`REAL_SENDS_ENABLED=false` é imposto pelo Compose de desenvolvimento. As tentativas locais ficam registradas como simuladas. O worker limpa sessões expiradas e recupera mensalidades ausentes na inicialização
e a cada minuto. A imagem final não inclui ferramentas de desenvolvimento. Um
override restrito de esbuild corrige a dependência transitiva antiga do Drizzle
Kit; validar geração de migrações ao atualizar essa ferramenta.

Para receber o botão “Já paguei” na prova, configure `EVO_WEBHOOK_INSTANCE` e
`EVO_WEBHOOK_SECRET` (segredo aleatório de pelo menos 32 caracteres). Na Evolution
da mesma instância, configure `MESSAGES_UPSERT` para
`http://web:3444/webhooks/evolution`, com cabeçalho `x-webhook-secret` contendo
esse segredo. A Evolution precisa alcançar `web` pela rede privada do Compose.
A porta 3444 não é publicada no host nem pelo túnel do painel. Sem essas duas
variáveis, o receptor não inicia. O clique só é aceito do telefone atual para
a mensalidade vigente; conferências abertas seguem até decisão do responsável.
Mantenha `REAL_SENDS_ENABLED=false` no desenvolvimento. A prova com envios reais
exige a lista explícita de contatos e grupo de teste já prevista no transporte.


## Cadastro de mensalistas

Após o login, abra **Cadastro de mensalistas**. Informe nome e telefone com DDI
e DDD. E-mail é opcional. Edite o cadastro para atualizar o contato. A ação
**Remover** pede confirmação e retira o jogador da lista de cobranças.
Em cada cadastro ativo, **Pausar cobrança** interrompe somente as cobranças
automáticas daquele mensalista. **Retomar cobrança** libera os próximos horários,
sem recuperar os perdidos. Avisos de pagamento e conferências continuam ativos.
Não há pausa geral.

O fluxo financeiro continua pelo WhatsApp. Veja o [ADR 0012](docs/adr/0012-painel-exclusivo-para-cadastro.md).
Cobranças e novos avisos de pagamento abrangem somente o mês vigente; mensalidades não pagas encerram na virada, com histórico preservado. Veja o [ADR 0013](docs/adr/0013-cobranca-somente-da-competencia-vigente.md).

Para configurar o worker em uma instalação nova, o operador pode aplicar um
arquivo JSON local com `docker compose exec -T worker node dist/backend/members/configure.js < configuracao.json`.
Guarde o arquivo fora do Git. Campos: `startMonth` (AAAA-MM), `amount` (ex.
"100,00"), `dueDay` (ex. "10"), `pixKey` e `receiver`. Instalações já
configuradas continuam usando os dados persistidos. O cadastro independe dessa etapa.

A agenda usa 9h por padrão e 9h, 15h e 20h para mensalidade vigente vencida.
Para alterar horários, envie JSON ao comando local `docker compose exec -T worker npm run schedule < agenda.json`.
Exemplo: `{"standard":["09:00"],"overdue":["09:00","15:00","20:00"]}`.
Horários são de America/Sao_Paulo e passam a valer para os próximos disparos.
Conferências ainda abertas após 24 horas geram um lembrete privado consolidado
ao responsável às 9h de America/Sao_Paulo, no máximo um por dia. Se o worker
perder esse horário, aguarda o dia seguinte; conferências de meses anteriores
continuam no lembrete até a decisão.

Para pedir nova lista da posição atual de uma competência com mensalidades, use
`docker compose exec -T worker npm run list:resend -- AAAA-MM`, por exemplo
`docker compose exec -T worker npm run list:resend -- 2027-01`. O comando
enfileira a publicação e informa o número da tarefa; entrega no WhatsApp ocorre
depois, pelo worker. Pode ser usado para competência histórica. Cada execução
válida pede uma nova lista. Tarefas antigas e resultados incertos permanecem no
histórico, sem repetição automática de versões superadas.
