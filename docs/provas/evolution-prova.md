# Prova de conexão da Evolution

Veja o [tutorial para parear o celular e testar mensagens](tutorial-evolution-celular.md).

No [ticket #3](https://github.com/DevDouglasFigueiredo/cobranca-futebol/issues/3), validamos a comunicação privada e em grupo e a reconexão no [servidor inventariado](evolution-inventario-servidor.md). A prova começou com MySQL e passou para [PostgreSQL](../adr/0008-postgresql-evolution.md).

## Ambiente isolado

A configuração está em [infra/evolution-prova/compose.yaml](../../infra/evolution-prova/compose.yaml). O projeto Compose `cobranca-futebol-prova` usa rede própria e três volumes persistentes, para PostgreSQL, Redis e instâncias da Evolution. Não compartilha banco ou credenciais com a aplicação. Não executa o painel, worker, agendamentos ou cobranças.

| Serviço | Imagem fixada |
| --- | --- |
| Evolution | `evoapicloud/evolution-api:v2.3.8@sha256:b2712c06caf333c7a7ade3bbbdd25f70c32abb74537ec75f786c24c99675deb3` |
| PostgreSQL | `postgres:15-alpine@sha256:d8b7ec839863b06e7767043b78fe457abac4a467d515669f33db72fa6a232f0d` |
| Redis | `redis:7.4-alpine@sha256:7f7d30b7fdd09467bac58198a1f166dd69789d348d4fe859cccb20e0cf287fbe` |

Os digests congelam o conteúdo usado na prova. A versão exata reportada por cada processo deve constar nos resultados após inicialização. PostgreSQL e Redis não têm portas publicadas. A Evolution publica somente `127.0.0.1:8080` no servidor, acessível remotamente por encaminhamento SSH. Não há túnel público ou dependência de domínio.

Somente a API recebe sua chave e o usuário PostgreSQL `evolution`, limitado ao banco `evolution_prova`. A senha administrativa fica no container PostgreSQL. A rede Docker não é marcada como `internal`, pois a Evolution precisa de conectividade de saída para o WhatsApp. Serviços e integrações opcionais foram desativados.

## Preparação reproduzível

Copiar o diretório `infra/evolution-prova` para `~/cobranca-futebol-prova` no servidor aprovado. Nesse diretório, gerar `.env` com credenciais aleatórias e acesso restrito. O exemplo versionado contém somente nomes das variáveis.

```sh
python3 - <<'PY'
import os
import secrets

fd = os.open('.env', os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
with os.fdopen(fd, 'w') as output:
    for key in ('POSTGRES_PASSWORD', 'EVOLUTION_DB_PASSWORD', 'EVOLUTION_API_KEY'):
        output.write(key + '=' + secrets.token_hex(32) + '\n')
PY
docker compose config --quiet
docker compose up -d --wait --wait-timeout 300
docker compose ps
```

Executar a geração apenas na preparação inicial. Não regenerar senhas mantendo um volume PostgreSQL existente. O arquivo `.env` é ignorado pelo Git e deve permanecer no servidor.

Não compartilhar a saída expandida de `docker compose config`, ambientes de containers, QR codes ou logs brutos. O arquivo init.sql cria o papel evolution na primeira inicialização do volume vazio. O script de inicialização da Evolution contém impressão de uma variável de conexão. Conferir e remover credenciais e dados de teste de qualquer evidência antes da publicação.

## Verificações e limites

- A configuração deve falhar sem credenciais e passar com todas as variáveis preenchidas. Validar com `config --quiet`, sem renderizar os valores.
- Conferir saúde dos três serviços, versão real dos processos, migrações PostgreSQL e resposta HTTP da API.
- Conferir bloqueio de requisição protegida sem chave e sucesso com chave, sem registrar seu valor.
- Antes de conectar, confirmar número dedicado, contato privado e grupo autorizados. Não enviar mensagens a outros destinos. A API permite envios manuais, portanto a limitação dos destinos nesta prova depende da execução controlada, sem rotinas automáticas.
- Conectar a instância de teste e identificar o grupo pelo identificador retornado pela integração. O nome serve apenas para localizar e conferir o grupo.
- Registrar evidências sanitizadas de envio e recebimento no contato privado e no grupo. Não publicar números, JIDs pessoais, chave, QR code ou conteúdo de conversas alheias à prova.
- Reiniciar somente o serviço Evolution e verificar reconexão sem novo pareamento, preservação da sessão e dos registros no PostgreSQL. Depois confirmar troca de mensagens nos mesmos destinos.
- Interromper a prova se a candidata não funcionar com PostgreSQL. Registrar a falha e consultar o usuário antes de trocar o provedor.

Para parar o ambiente preservando seus dados, executar `docker compose stop` no diretório da prova. A opção `down -v` apaga os volumes e não faz parte do procedimento de reconexão.

## Resultados da primeira prova com MySQL

### Preparação

- Branch exclusiva `chore/3-prova-evolution`, criada a partir da main atualizada.
- Configuração recusou credenciais vazias, conforme esperado.
- Configuração passou com valores fictícios completos na estação de trabalho.
- Configuração passou com credenciais aleatórias no servidor.
- As três imagens foram baixadas e os três serviços passaram nos healthchecks.
- Versões em execução confirmadas pela API e pelos binários das imagens, Evolution 2.3.8, MySQL 8.4.13 e Redis 7.4.12.
- API raiz retornou HTTP 200. Rota protegida de instâncias retornou 401 sem chave e 200 com chave.
- As 18 migrações MySQL foram concluídas, sem rollback registrado. Uma instância Baileys de teste foi criada com HTTP 201. Nenhuma mensagem estava persistida nessa coleta inicial.
- Sem sincronização completa de histórico, leitura automática de mensagens ou de status na instância de prova.
- Na coleta após inicialização, memória aproximada de 229,3 MiB para Evolution, 468,7 MiB para MySQL e 3,4 MiB para Redis. Os valores são instantâneos e não representam dimensionamento de produção.
- O serviço de usuário preexistente permaneceu ativo.
- Sete verificações adicionais sobre o modelo Compose passaram, cobrindo serviços esperados, ausência de portas de banco/cache no host, loopback da API, digests, ausência de senha administrativa na API, provedor MySQL e volumes persistentes.

### Critérios de aceite

- [x] Versão candidata e requisitos de persistência documentados, com inicialização e migrações MySQL verificadas.
- [x] Grupo identificado pela integração e mensagens privadas e no grupo comprovadas.
- [x] Reconexão com sessão e registros preservados comprovada.

### Pareamento e troca de mensagens

O primeiro pareamento falhou repetidamente após a leitura do QR. O mesmo aparelho conectou ao WhatsApp Web oficial. A segunda instância Baileys conectou com a mesma imagem. A causa da falha inicial permanece indeterminada. Após remover a configuração temporária de diagnóstico e recriar o serviço, a segunda instância voltou a `open` sem novo QR, com `LOG_BAILEYS=error`.

A consulta do número autorizado confirmou a conta e retornou o JID sem o nono dígito. A busca pelo nome exato encontrou um único grupo. O envio usou o identificador retornado pela integração. O prefixo SHA-256 desse identificador foi `0f75f5aef1f5` antes e após o reinício. Os dois envios retornaram identificadores de mensagem e os destinos esperados.

O usuário confirmou as respostas. O MySQL registrou P3 e sua resposta no privado, G3 e sua resposta no grupo. Antes e depois de `docker compose restart evolution`, os mesmos quatro registros estavam presentes na segunda instância. Prefixos SHA-256 dos IDs locais em ordem de envio privado, envio ao grupo, resposta privada e resposta no grupo: `f4201f6d15`, `e67409054c`, `beef945708`, `9b251063e0`. A sessão voltou a `open` sem novo QR, com um registro de sessão e os três serviços saudáveis. A consulta dos destinos também funcionou após o reinício.

### Limitação da candidata com MySQL

Mesmo após as respostas, os dois envios permaneceram em `PENDING` e não havia registros associados em `MessageUpdate`. As respostas recebidas comprovam a troca. O estado dos envios, isoladamente, não permite concluir se houve entrega. Não repetir mensagens com base nesse estado.

Os logs registraram erro Prisma de argumento desconhecido `lid` em atualização de chat e erro `P2010` com MySQL 1064 próximo de `"Message"`. A relação causal com os estados pendentes ainda precisa ser isolada. A prova de comunicação e reconexão passou, mas a confiabilidade dos estados de entrega permanece em aberto. O responsável aprovou a troca de provedor após revisar essa limitação.

## Migração para PostgreSQL

Após aprovação do responsável, mantivemos Evolution 2.3.8, Redis e o volume de instâncias. O PostgreSQL 15.20 iniciou com 57 migrações próprias. A cópia foi ensaiada com rollback e repetida com a Evolution parada, em transação com conferência de contagens. O campo exclusivo do MySQL `Message.typebotSessionId` estava vazio em todas as linhas. O histórico de migrações do MySQL ficou na origem.

Foram preservadas duas instâncias, duas sessões, duas configurações, 30 chats, cinco contatos e 133 mensagens. Nenhuma atualização de mensagem existia na origem. O MySQL da prova ficou parado, com o volume preservado e a configuração anterior em `mysql-original` no servidor. Essa cópia representa o momento da troca. Voltar diretamente a ela perderia as alterações posteriores e poderia invalidar a sessão.

A instância ativa reconectou sem novo QR. Após dois novos envios aos destinos autorizados, reiniciamos a Evolution com o MySQL parado. Os três serviços ficaram saudáveis, a sessão voltou a `open` e as 135 mensagens permaneceram no PostgreSQL. Os erros anteriores de SQL e validação Prisma não reapareceram nessa verificação.

No privado, a mensagem PG3P recebeu `DELIVERY_ACK` e `READ` em `MessageUpdate`. O campo `Message.status` continuou em `PENDING` nos dois envios. Para PG3G, no grupo, não observamos atualização automática de entrega na primeira consulta após o reinício. Não inferir falha nem repetir o envio a partir de `PENDING`.

O destinatário confirmou a resposta somente no grupo. Após o reinício, o PostgreSQL registrou a resposta PG3G recebida no grupo, totalizando 136 mensagens. O envio ao grupo continuou sem registro em `MessageUpdate`. A troca foi comprovada pela resposta do participante.

## Fontes

- [Imagem oficial PostgreSQL](https://github.com/docker-library/docs/blob/master/postgres/README.md) e [Compose de referência da Evolution](https://github.com/evolution-foundation/evolution-api/blob/853910200ee1a6a39c5a786c7346057d75ac490d/docker-compose.yaml).

- [Schema MySQL da candidata](https://github.com/evolution-foundation/evolution-api/blob/853910200ee1a6a39c5a786c7346057d75ac490d/prisma/mysql-schema.prisma) e [migrações](https://github.com/evolution-foundation/evolution-api/tree/853910200ee1a6a39c5a786c7346057d75ac490d/prisma/mysql-migrations).
- [Inicialização e aplicação das migrações](https://github.com/evolution-foundation/evolution-api/blob/853910200ee1a6a39c5a786c7346057d75ac490d/Docker/scripts/deploy_database.sh).
- [Configuração oficial da imagem MySQL](https://github.com/docker-library/docs/blob/master/mysql/README.md).
- [Interpolação do Compose](https://docs.docker.com/reference/compose-file/interpolation/) e [dependências com healthcheck](https://docs.docker.com/compose/how-tos/startup-order/).

O Context7 forneceu documentação da Evolution 2.3.7, a mais próxima indexada. Os arquivos específicos de 2.3.8 foram conferidos diretamente na tag do repositório oficial. As fontes e digests das imagens foram consultados durante a preparação.
