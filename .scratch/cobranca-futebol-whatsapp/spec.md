# Gestão de mensalidades do futebol via WhatsApp

Status: ready-for-agent

Issue principal: https://github.com/DevDouglasFigueiredo/cobranca-futebol/issues/1

Registro local da spec publicada. Atualizações e discussão devem ocorrer na
issue principal; esta cópia preserva o conteúdo da migração.

## Problem Statement

O responsável por um grupo de futebol precisa cobrar mensalidades, conferir recebimentos no extrato e manter os participantes informados sobre quem pagou. Hoje essas atividades dependem de acompanhamento manual, com risco de cobrança indevida, esquecimento e listas desatualizadas.

O grupo tem inicialmente 16 mensalistas, incluindo o responsável. A mensalidade é de R$ 100 por pessoa, com vencimento no dia 10. O pagamento ocorre por Pix para a conta pessoal do responsável, que continua sendo a autoridade para confirmar o recebimento. O custo do campo é de R$ 1.000, mas o sistema acompanha as mensalidades, sem descontar esse custo nem controlar a destinação do excedente.

## Solution

Aplicação web com acesso exclusivo do responsável e automação de mensagens no WhatsApp por Evolution API com conexão Baileys. O jogador recebe cobrança privada, informa que pagou e aguarda a conferência do responsável. Depois da confirmação, o sistema atualiza a mensalidade, avisa o jogador e publica a lista da competência no grupo.

O responsável administra mensalistas, mensalidades, correções, configurações e pausas pelo painel. O sistema roda continuamente em servidor local, publica o painel por HTTPS mediante túnel de saída e mantém registros persistentes de pagamentos, solicitações e mensagens.

A primeira entrega técnica é uma prova de integração em ambiente de teste. Se botões não funcionarem nos aparelhos utilizados, a alternativa já aceita é uma página com links individuais e confirmação explícita. A produção começa sem dados de teste, com número e grupo definitivos.

## User Stories

1. Como responsável, quero cadastrar mensalistas com nome e identificação de WhatsApp, para enviar cobranças à pessoa correta.
2. Como responsável, quero editar dados de um mensalista, para manter o cadastro atualizado.
3. Como responsável, quero desativar um mensalista, para interromper cobranças de competências futuras sem perder seu histórico.
4. Como responsável, quero incluir um participante no mês atual com mensalidade integral, para registrar uma entrada durante o mês.
5. Como responsável, quero escolher a competência inicial da operação, para começar sem cadastrar dívidas anteriores.
6. Como responsável, quero configurar o valor das competências futuras, para ajustar a mensalidade sem alterar obrigações antigas.
7. Como responsável, quero gerar uma mensalidade por jogador ativo e competência, para evitar cobranças duplicadas.
8. Como responsável, quero participar como mensalista de R$ 100, para que os totais incluam minha obrigação.
9. Como responsável, quero consultar mensalidades por competência, para acompanhar pagamentos e pendências.
10. Como jogador, quero receber cobrança privada com competência, valor, vencimento e dados Pix, para saber o que pagar e para quem.
11. Como jogador, quero ver dívidas de vários meses discriminadas numa mensagem por horário, para entender o total sem receber uma mensagem por dívida.
12. Como jogador, quero informar pagamento de uma mensalidade específica, para solicitar conferência do recebimento correto.
13. Como jogador, quero receber confirmação de que meu aviso foi registrado, para saber que aguardo conferência.
14. Como jogador, quero que cobranças daquela mensalidade parem enquanto aguardo conferência, para evitar cobranças durante a análise.
15. Como jogador, quero que cliques repetidos sejam reconhecidos sem duplicar solicitações, para não criar várias conferências do mesmo aviso.
16. Como responsável, quero receber solicitação privada com jogador, valor e competência, para localizar o recebimento no extrato.
17. Como responsável, quero confirmar ou rejeitar uma solicitação, para distinguir recebimento confirmado de pagamento apenas informado.
18. Como jogador, quero ser avisado quando o pagamento for confirmado, para saber que a mensalidade está quitada.
19. Como jogador, quero ser avisado quando o recebimento não for localizado, para conferir os dados ou falar com o responsável.
20. Como responsável, quero confirmar pagamento diretamente pelo painel, para registrar recebimentos mesmo sem aviso prévio do jogador.
21. Como responsável, quero selecionar várias competências quitadas por um único Pix, para registrar cada mensalidade integral coberta pelo recebimento.
22. Como responsável, quero confirmar meu próprio pagamento pelo painel com registro no histórico, para manter a mesma contabilidade dos demais.
23. Como responsável, quero receber um lembrete diário de solicitações sem resposta há pelo menos 24 horas, para não esquecer conferências.
24. Como jogador, quero que a espera por conferência continue pausando a cobrança até uma decisão, para não ser cobrado por demora do responsável.
25. Como responsável, quero desfazer uma confirmação mediante motivo, para corrigir um lançamento incorreto com histórico.
26. Como responsável, quero cancelar uma mensalidade mediante motivo, para remover uma obrigação específica sem apagar o cadastro do jogador.
27. Como responsável, quero reativar uma mensalidade cancelada mediante motivo, para corrigir um cancelamento indevido.
28. Como participante do grupo, quero ver quem pagou, quem está em aberto e quais mensalidades foram canceladas, para entender a situação da competência.
29. Como participante do grupo, quero que pagamento apenas informado continue em aberto, para que a lista represente recebimentos confirmados.
30. Como responsável, quero publicar uma lista após cada nova confirmação, para manter o grupo atualizado.
31. Como responsável, quero publicar uma correção após desfazer um pagamento, para corrigir a informação já divulgada.
32. Como responsável, quero reenviar manualmente a lista de uma competência, para disponibilizar a posição atual quando necessário.
33. Como responsável, quero visualizar valor recebido, valor em aberto e quantidade de confirmações, para acompanhar a arrecadação.
34. Como responsável, quero excluir cancelamentos dos valores devidos e da contagem de cobranças, para não tratar obrigações canceladas como inadimplência.
35. Como responsável, quero configurar horários e frequência das cobranças, para adequar a operação do grupo.
36. Como jogador, quero receber cobranças apenas de mensalidades pendentes, para não ser cobrado por mensalidade paga ou cancelada.
37. Como responsável, quero manter três horários de cobrança quando houver dívida pendente vencida, inclusive no início do mês seguinte, para continuar acompanhando atrasos.
38. Como responsável, quero pausar cobranças de um jogador, para atender situações individuais sem interromper o grupo inteiro.
39. Como responsável, quero pausar cobranças e lembretes globalmente, para suspender a rotina automática sem impedir pagamentos e atualizações.
40. Como responsável, quero que a retomada após indisponibilidade não dispare horários perdidos em sequência, para evitar uma rajada de mensagens.
41. Como responsável, quero consultar envios, falhas e situação da conexão, para identificar problemas operacionais.
42. Como responsável, quero que falhas de publicação preservem pagamentos confirmados, para que indisponibilidade do WhatsApp não altere recebimentos.
43. Como responsável, quero que eventos repetidos e confirmações simultâneas produzam resultados consistentes, para evitar pagamentos ou listas duplicados.
44. Como responsável, quero impedir ações de terceiros e de botões antigos encerrados, para proteger as mensalidades contra alterações indevidas.
45. Como responsável, quero acessar o painel público com uma conta exclusiva, para administrar o grupo de qualquer lugar com autenticação.
46. Como responsável, quero recuperar acesso por comando no servidor, para não depender de serviço de e-mail na primeira versão.
47. Como responsável, quero testar integração com número e grupo de teste, para validar o fluxo antes de envolver os participantes reais.
48. Como jogador, quero uma alternativa por link caso os botões falhem, para conseguir informar o pagamento nos aparelhos utilizados.
49. Como responsável, quero iniciar produção com número definitivo e dados limpos, para evitar mistura de testes com cobranças reais.
50. Como operador do servidor, quero instruções reproduzíveis de execução, backup e recuperação, para manter a aplicação disponível e recuperar registros.

## Implementation Decisions

### Estado atual e organização

- Projeto ainda sem aplicação, dependências, banco ou testes existentes. Não há interfaces de código a preservar nem exemplos prévios de testes.
- A proposta técnica inicial é TypeScript, aplicação web simples, PostgreSQL e Docker Compose. Framework web e versões de dependências ainda não foram escolhidos; não são decisões já validadas nesta spec.
- Separar responsabilidades de mensalidades e conferências, integração WhatsApp, publicação e agenda, com painel sobre os mesmos comportamentos da aplicação. A Evolution deve ficar isolada por uma fronteira de integração.
- Persistir jogadores, configurações, mensalidades, solicitações de conferência, histórico, eventos recebidos, fila de mensagens e tentativas.

### Mensalidades e participantes

- Valor inicial fixo de R$ 100 por mensalista, armazenado como 10.000 centavos. Não recalcular por quantidade de participantes. Com 16 mensalistas, o previsto é R$ 1.600 por competência.
- Vencimento padrão no dia 10. Competência identifica o mês ao qual a obrigação pertence; cada jogador tem no máximo uma mensalidade por competência.
- Criar mensalidades no primeiro dia do mês para jogadores ativos. A operação começa numa competência escolhida; não incluir cadastro ou importação de dívidas anteriores ao início na v1. Dívidas geradas durante a operação permanecem abertas nos meses seguintes.
- Entrada durante o mês pode incluir a competência atual pelo valor integral. Desativação afeta competências futuras, preservando mensalidades e histórico já existentes. Cancelar uma obrigação exige ação explícita.
- Preservar valor e vencimento de mensalidades antigas quando a configuração mudar.
- Um único responsável também participa como mensalista e pode confirmar seu próprio pagamento pelo painel, com auditoria.
- Estados da mensalidade: pendente, aguardando conferência, pago e cancelado. Atraso é derivado do vencimento e da existência de obrigação em aberto; não substitui o estado.
- Quitação somente integral. Um Pix pode quitar várias competências selecionadas pelo responsável; cada uma continua sendo uma obrigação individual. Não registrar pagamentos parciais ou créditos.

### Avisos, conferência e correções

- Cobrança identifica jogador, competência, valor, vencimento, chave Pix e recebedor. Quando houver várias dívidas, discriminar competências numa mensagem por jogador e horário, preservando a identificação individual das ações.
- Ao informar pagamento, validar o remetente e o vínculo da ação com a mensalidade exata, mudar para aguardando conferência, responder ao jogador e criar uma única solicitação ativa para esse aviso.
- Responsável recebe jogador, valor e competência, com ações de confirmação e de recebimento não localizado.
- Confirmação registra pagamento, data e responsável, avisa o jogador e agenda publicação. Confirmação direta pelo painel não exige aviso prévio do jogador.
- Rejeição retorna a mensalidade a pendente, avisa o jogador e retoma cobranças no próximo horário previsto.
- Solicitações sem resposta continuam pausando cobranças da mensalidade indefinidamente. Após completar 24 horas, reunir solicitações atrasadas num lembrete diário ao responsável às 9h.
- Desfazer confirmação exige motivo, volta a pendente e publica lista corrigida. Retomar cobrança no próximo horário previsto, respeitando pausas configuradas.
- Cancelar mensalidade exige motivo e a exclui dos valores devidos e da contagem de cobranças. Para cancelar uma mensalidade paga, primeiro desfazer a confirmação. Cancelamento não representa devolução de dinheiro.
- Reativar mensalidade cancelada exige motivo e retorna a pendente. Guardar autor e histórico das correções.
- Encerrar a validade das ações de solicitações concluídas, rejeitadas ou afetadas por correção. Repetições não podem duplicar efeitos; uma ação antiga nunca pode confirmar outra competência ou substituir uma nova conferência.

### Agenda e pausas

- Usar America/Sao_Paulo. Padrão: uma cobrança às 9h enquanto não houver dívida pendente vencida; com dívida pendente vencida, cobrar às 9h, 15h e 20h, inclusive nos dias 1 a 10 do mês seguinte.
- Consolidar competências pendentes de cada jogador numa mensagem por horário. Mensalidades aguardando conferência, pagas ou canceladas não entram na cobrança.
- Consultar novamente a situação e as pausas antes de cada envio. Pagar ou informar pagamento entre agendamento e envio deve impedir cobrança indevida daquela mensalidade.
- Horários e frequência são configuráveis. Reinício e reconexão não devem reproduzir em sequência horários de cobrança perdidos.
- Pausa individual suspende cobranças do jogador. Pausa geral suspende cobranças e lembretes automáticos; recebimento de ações, confirmações, avisos de pagamento, publicações e operação manual continuam funcionando.

### Lista e totais no grupo

- Identificar o grupo pelo identificador da integração, não apenas pelo nome. Produção usa o grupo definitivo do futebol; a prova usa grupo separado.
- Publicar nova lista da competência após cada nova confirmação e após desfazer pagamento. Permitir reenvio manual.
- Manter participantes daquela competência, em ordem fixa, com três marcas: pago, em aberto e cancelado. Aguardando conferência aparece publicamente em aberto.
- Exibir competência, valor da mensalidade, quantidade de confirmações, valor recebido e valor em aberto. Cancelados permanecem identificados, mas ficam fora do total devido e do denominador de obrigações válidas.
- Com 16 mensalidades válidas de R$ 100 e duas confirmadas, mostrar 2/16, R$ 200 recebidos e R$ 1.400 em aberto. Não descontar o custo do campo dos totais.
- Totais devem vir dos registros da competência. Uma confirmação de dívida antiga atualiza a lista daquela competência.
- Não publicar dados bancários ou comprovantes. Serializar publicações para impedir que uma lista antiga chegue depois de uma nova. Confirmação repetida não gera nova publicação.

### Confiabilidade e segurança

- Garantir unicidade de mensalidade por jogador e competência e idempotência de eventos, cliques e confirmações.
- Registrar confirmação e publicação pendente na mesma transação. Falha na comunicação não desfaz pagamento.
- Persistir fila, tentativas e falhas, com tentativas limitadas e visibilidade no painel. Timeout de envio é resultado incerto: não reenviar imediatamente sem verificação. A prova deve documentar quais recursos da versão validada permitem verificar esse resultado e a limitação quando a verificação não for possível.
- Validar instância e remetente nos eventos. Somente o responsável autorizado confirma pagamentos. Ignorar mensagens próprias e não interpretar conversas comuns do grupo como comandos.
- Painel público por HTTPS, conta única do responsável, senha, sessão segura e limitação de tentativas de login. Provisionamento e recuperação por comando no servidor; sem cadastro público ou recuperação por e-mail.
- Credenciais ficam no servidor. Autenticar webhooks conforme os recursos da versão validada e proteger sessões do WhatsApp e backups.
- Se forem necessários links, usar token individual vinculado à mensalidade e página com confirmação explícita. Link de jogador permite informar pagamento, sem poder quitá-lo; confirmação pelo responsável exige autenticação.

### Integração, execução e entregáveis

- Servidor local disponível continuamente, acessível por SSH a partir do computador do responsável. Domínio e túnel HTTPS ainda precisam de configuração; provedor não foi escolhido.
- Primeiro validar conexão do número de teste, identificação do grupo, mensagens privadas e no grupo, botões, eventos com identificação do remetente, confirmação e reconexão sem perda de registros.
- Testar botões nos celulares utilizados. Se falharem, documentar resultado e usar a alternativa por links já aceita; não apresentar os botões como capacidade comprovada antes da prova.
- Fixar versão da Evolution após validação e consultar a documentação correspondente. Não inventar endpoints, formatos de eventos ou garantias de entrega; não usar imagem latest.
- Número de teste disponível e grupo de teste a ser criado pelo responsável. Produção começa limpa, depois de conectar número e grupo definitivos; não migrar pagamentos fictícios.
- Desenvolvimento usa dados fictícios e disparos reais desativados por padrão. Habilitar envios somente no ambiente e destinos explícitos da prova.
- Entregar execução reproduzível, migrações, dados fictícios, exemplo de configuração sem segredos, testes críticos, instruções de conexão e operação, backup e recuperação, versão validada, limitações e checklist de ativação dos 16 participantes.

## Testing Decisions

- Estratégia explicitamente confirmada: testar comportamento completo pela aplicação, com banco e fila reais, WhatsApp simulado e relógio controlado. Validar entradas, estado persistido e mensagens observáveis, evitando testes acoplados a funções internas ou à estrutura dos módulos.
- Não há código ou testes existentes a reutilizar. Preferir uma fronteira principal da aplicação para exercitar mensalidades, conferências, agenda, publicações e correções; o simulador substitui apenas o transporte externo de mensagens.
- Cobrir geração mensal repetida, valor de R$ 100, entrada no mês, desativação, preservação de valor/vencimento e ausência de criação de dívidas anteriores ao início.
- Cobrir aviso de pagamento, repetição de clique, confirmação e rejeição pelo responsável, confirmação direta e seleção de várias competências quitadas integralmente.
- Cobrir confirmação do próprio responsável, bloqueio de terceiros, instância incorreta, eventos próprios, webhooks repetidos e ações de competências ou solicitações antigas.
- Cobrir cancelamento, reativação e desfazimento com motivo, histórico preservado, exclusão de cancelados dos totais e retorno à cobrança apenas no horário previsto.
- Cobrir vencimento no dia 10, horários no fuso definido, dívida antiga nos dias 1 a 10, consolidação de competências, pausa geral e individual e reconsulta da situação antes do envio.
- Cobrir conferência sem resposta por mais de 24 horas, lembrete consolidado às 9h no máximo uma vez por dia e manutenção da pausa ao jogador.
- Cobrir reinício e reconexão sem rajada de cobranças perdidas, persistência da fila, falha de envio sem perda de pagamento e timeout sem reenvio imediato cego.
- Cobrir duas confirmações quase simultâneas, ordenação das listas, confirmação repetida sem nova publicação e lista corrigida após desfazer pagamento.
- Cobrir os totais exemplificados, apresentação de cancelados e de aguardando conferência, preservação da competência e ausência de Pix/comprovantes nas mensagens do grupo.
- Cobrir autenticação do painel, restrição à conta única e permissões dos links caso a alternativa seja utilizada.
- Executar prova separada com Evolution real, número e grupo de teste: jogador informa pagamento, responsável confirma e a lista correta aparece no grupo. Validar botões ou alternativa documentada, identificação dos atores e recuperação de desconexão.
- Antes da produção, verificar configuração HTTPS, separação dos dados de teste, número e grupo definitivos e procedimento documentado de backup e recuperação.

## Out of Scope

- Integração bancária, consulta automática de extrato, acesso à conta bancária, confirmação automática de Pix e uso de IA.
- Gestão do custo do campo, mantimentos, despesas, saldo de caixa ou destinação do excedente.
- Rateio automático por quantidade de jogadores, proporcionalidade por dias, pagamentos parciais, créditos, excedentes e devoluções de dinheiro.
- Cadastro ou importação de dívidas e pagamentos anteriores ao início da operação. Dívidas acumuladas depois do início continuam no escopo.
- Múltiplos responsáveis, papéis administrativos adicionais, cadastro público e recuperação de senha por e-mail.
- Migração de pagamentos de teste para produção e operação real antes da definição do número definitivo.
- Interpretação de conversas comuns do grupo como comandos e publicação de informações bancárias ou comprovantes no grupo.

## Further Notes

- Esta spec consolida o rascunho e as decisões confirmadas na conversa. Substitui o valor inicial de R$ 62,50 por R$ 100 e o previsto de R$ 1.000 por R$ 1.600 para 16 mensalistas; R$ 1.000 continua sendo apenas o custo informado do campo, fora da contabilidade desta entrega.
- Sequência acordada: prova de integração; mensalidades e conferências; publicação no grupo; agendamento automático por último. Validar cada etapa antes de avançar.
- O estado ready-for-agent autoriza iniciar a implementação pela prova; não significa que os recursos da integração já foram demonstrados. Avançar para a solução completa depende do resultado documentado dessa prova.
- Permanecem verificações técnicas da primeira etapa: ambiente do servidor, configuração HTTPS, versão da Evolution, comportamento real dos botões e eventos e recursos para tratar envio com resultado incerto. Registrar descobertas e limitações antes de depender delas nas etapas seguintes.
- Framework web, provedor de túnel e parâmetros concretos de tentativas ainda não foram escolhidos na conversa. Tratá-los como escolhas de implementação a registrar, preservando os requisitos acima, sem atribuir à entrevista decisões que não ocorreram.
