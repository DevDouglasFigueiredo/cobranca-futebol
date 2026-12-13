# Prova dos botões de pagamento

[Ticket #4](https://github.com/DevDouglasFigueiredo/cobranca-futebol/issues/4) em andamento. Ambiente da [prova de conexão](evolution-prova.md), com Evolution 2.3.8, Baileys 7.0.0-rc.9, PostgreSQL e Redis. Somente dados fictícios e destinos de teste.

## Resultado da tentativa

**Fluxo bloqueado no primeiro botão.** O contato autorizado informou que a mensagem não chegou. A mesma instância conectada enviou um texto de controle ao mesmo destinatário. Os registros abaixo combinam o webhook autenticado com a consulta de `Message` e `MessageUpdate` no PostgreSQL.

| Envio privado | Registro inicial | Evidência posterior |
| --- | --- | --- |
| `POST /message/sendButtons/{instancia}`, um botão `reply` “Já paguei”, ID fictício `prova4-pago-a` | `send.message`, `viewOnceMessage`, `PENDING` | Sem atualização de entrega ou clique observado |
| `POST /message/sendText/{instancia}`, controle P4T | `send.message`, `conversation`, `PENDING` | Três eventos `messages.update` com a mesma referência do texto. O banco registrou `SERVER_ACK`, `DELIVERY_ACK` e `READ` |

O destinatário confirmou que recebeu apenas o texto e respondeu. O webhook recebeu `messages.upsert` com `fromMe=false`, instância esperada e `key.remoteJid` correspondente ao contato autorizado. A comparação usou referências pseudonimizadas. Ao final, desativamos o webhook, retiramos o segredo e encerramos o receptor temporário. A sessão permaneceu aberta.

O teste isolou uma diferença de entrega entre os dois formatos nesta tentativa. A causa permanece desconhecida. O registro de saída tem `fromMe=true` e não comprova ação do jogador. Sem clique real, o formato do identificador da resposta continua sem validação.

Havia dois números disponíveis, o emissor da integração e um destinatário privado. A distinção entre jogador e responsável em aparelhos diferentes ficou pendente. Não houve reenvio do botão, solicitação de conferência ou publicação no grupo. Manter o #4 aberto e as tarefas dependentes bloqueadas até nova decisão.

## Segunda tentativa com a RC2

A [RC2](https://github.com/evolution-foundation/evolution-api/releases/tag/2.4.0-rc2) mantém a [correção de botões da RC1](https://github.com/evolution-foundation/evolution-api/releases/tag/2.4.0-rc1). O código envia a mensagem interativa sem o invólucro de visualização única da 2.3.8. A entrega e o retorno do clique precisam de prova real.

Em um diretório separado, copiar `compose.yaml`, `init.sql` e [rc2.yaml](../../infra/evolution-prova/rc2.yaml). Gerar um novo `.env` conforme a [preparação da prova](evolution-prova.md). Usar os dois arquivos Compose em todos os comandos desse diretório. A chave é exclusiva desta prova porque a RC2 tenta validá-la no serviço externo de licenciamento.

```bash
docker compose -f compose.yaml -f rc2.yaml config --quiet
docker compose -f compose.yaml -f rc2.yaml up -d --wait --wait-timeout 150
docker compose -f compose.yaml -f rc2.yaml ps
```

O projeto `cobranca-futebol-rc2` usa sua própria rede, PostgreSQL, Redis e volumes. A porta local 18080 substitui a 8080. No computador do operador, usar `ssh -N -L 127.0.0.1:18080:127.0.0.1:18080 usuario@servidor` e abrir `http://localhost:18080/manager/login`.

Na primeira inicialização, os três serviços ficaram saudáveis. A raiz informou 2.4.0 e o painel respondeu HTTP 200. A imagem está fixada pelo digest da tag 2.4.0-rc2. A consulta de licença retornou `inactive` e a listagem de instâncias retornou HTTP 503 com `LICENSE_REQUIRED`. O teste do botão depende da ativação e do pareamento. A sessão 2.3.8 continuou aberta.

Após a ativação realizada pelo usuário, a consulta retornou `active` e a listagem autenticada de instâncias respondeu HTTP 200. Criamos a instância `cobranca-rc2` e apresentamos seu QR para pareamento. O cadastro e a ativação não comprovam o funcionamento dos botões.

### Primeira verificação dos botões na RC2

A primeira instância RC2 ficou em `connecting` após recusa de pareamento pelo celular. Criamos outra instância com autenticação limpa, mantendo a mesma imagem. O usuário conectou essa segunda instância, `cobranca-rc2-b`. A causa da recusa anterior não foi confirmada.

Reativamos um receptor temporário autenticado em loopback, limitado à nova instância. Um único `sendButtons` enviou “Já paguei” com o ID fictício `prova4-pago-b`. O usuário confirmou a exibição e o toque no botão. A conta emissora é distinta do destinatário autorizado.

O clique retornou como `templateButtonReplyMessage.selectedId`, com o valor exato `prova4-pago-b`. O primeiro receptor só extraía `buttonsResponseMessage.selectedButtonId` e `interactiveResponseMessage.nativeFlowResponseMessage.paramsJson`. Conferimos o formato real no banco e incluímos a nova extração no diagnóstico.

O evento autenticado `messages.upsert` tinha `fromMe=false`. Sua referência pseudonimizada foi correlacionada com o ID da mensagem no banco. O evento identificou o contato autorizado e o identificador alternativo, enquanto a chave persistida utilizou o identificador alternativo. Na aplicação, não comparar cegamente JIDs com formatos diferentes. Resolver a identidade autorizada e vincular cada ação à solicitação exata.

### Opções de conferência e publicação

O mesmo contato recebeu as opções “Sim, recebi” e “Não localizei” em duas solicitações fictícias distintas. O webhook autenticado registrou `prova4-nao-a` na rejeição e `prova4-sim-b` na confirmação, ambos em `messages.upsert`, com `fromMe=false` e o ator esperado.

Conferimos também o receptor com chamadas sintéticas. Ele retornou 401 sem segredo, 403 com instância incorreta e 200 com segredo e instância corretos. Esse controle autentica o transporte. O mesmo contato exerceu ambos os papéis, portanto a separação de autorização entre jogador e responsável não foi demonstrada. Os demais aparelhos dos participantes não foram testados.

Depois de verificar a confirmação, enviamos manualmente uma lista identificada como simulação ao grupo autorizado. O ID do grupo correspondeu ao da prova anterior. A lista usou dois jogadores fictícios, 1/2 confirmações, R$ 100,00 recebidos e R$ 100,00 em aberto. Não houve registro de pagamento real. O retorno da API estava `PENDING`, e o usuário confirmou a exibição correta da lista no grupo. Encerramos o receptor temporário e desativamos o webhook. A sessão RC2 permaneceu aberta.

### Resultado do #4 com escopo revisto

- Botões exibidos e três ações retornadas na RC2.
- Instância, ator e IDs de ações observados no webhook.
- Autenticação do transporte conferida.
- Por aprovação do usuário, a separação real entre jogador e responsável e a cobertura dos aparelhos dos participantes passam para o [#19](https://github.com/DevDouglasFigueiredo/cobranca-futebol/issues/19), obrigatório antes da produção. O #4 libera o desenvolvimento com a prova de transporte concluída.
- A RC2 continua candidata de teste. Esta prova não decide sua adoção em produção nem altera a spec para comandos de texto.

O ensaio integrado #15 precede o #19. A produção #16 depende de ambos. Os testes automatizados de autorização permanecem nos tickets #9 e #10. A referência anterior neste relatório a manter as dependentes bloqueadas descreve o resultado antes desta decisão.

## Como avaliar a prova

1. Enviar uma cobrança fictícia privada com o botão de resposta “Já paguei”. Conferir a exibição no aparelho e o retorno da ação no webhook.
2. Conferir se o remetente é o jogador esperado. Enviar ao responsável as opções “Sim, recebi” e “Não localizei”. Verificar a rejeição em uma solicitação e a confirmação em outra. Usar identificadores distintos em cada tentativa.
3. Somente após confirmação válida, publicar a lista fictícia no grupo identificado na prova anterior. Conferir a exibição no aparelho.

Se um botão obrigatório falhar, interromper o avanço conforme o [ADR 0005](../adr/0005-servidor-local-compose-ngrok.md). Uma resposta HTTP de envio não comprova que o botão foi exibido ou que um clique chegou.

## Webhook de diagnóstico

A instância estava aberta e sem webhook configurado. A prova usou um receptor temporário em loopback dentro do container da Evolution. O receptor só observa eventos, sem executar pagamentos ou enviar mensagens. A configuração por instância em `POST /webhook/set/{instancia}` selecionou `MESSAGES_UPSERT`, `MESSAGES_UPDATE` e `SEND_MESSAGE`. A consulta `GET /webhook/find/{instancia}` confirmou a configuração.

Um segredo aleatório exclusivo no cabeçalho `x-prova` autentica a origem. O receptor devolveu HTTP 401 sem o segredo e HTTP 403 com segredo válido e instância ausente. O segredo não identifica o jogador. Validar também a instância, a direção, o remetente e o identificador da ação. Evitar registrar o corpo integral, que pode conter chaves e dados pessoais.

## Envio incerto

Correlacionar o identificador devolvido pela Evolution com o registro da mensagem e os eventos de atualização. Na prova anterior, `MessageUpdate` registrou entrega e leitura privadas enquanto o estado inicial permaneceu pendente. No grupo, a resposta do participante comprovou recebimento sem confirmação automática. Se faltar evidência conclusiva, suspender a repetição automática e encaminhar para conferência conforme o [ADR 0004](../adr/0004-outbox-mysql-consumida-pelo-worker.md).

## Referências da candidata

- [Formato dos botões](https://github.com/evolution-foundation/evolution-api/blob/2.3.8/src/validate/message.schema.ts)
- [Envio de webhooks](https://github.com/evolution-foundation/evolution-api/blob/2.3.8/src/api/integrations/event/webhook/webhook.controller.ts)
