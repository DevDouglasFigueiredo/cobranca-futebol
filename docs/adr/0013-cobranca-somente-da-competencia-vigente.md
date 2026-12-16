# Cobrança somente da competência vigente

Decisão vigente para a v1. Cobranças automáticas e a ação “Já paguei” dizem respeito somente à mensalidade do mês vigente em America/Sao_Paulo. Não consolidar dívidas de meses anteriores nem validar novos avisos de pagamento para elas. Os horários extras por atraso valem somente para o jogador cuja mensalidade do mês vigente está pendente e vencida.

Na virada do mês, mensalidades ainda pendentes passam para “encerrada sem pagamento”. Esse estado preserva o histórico, mas não representa dívida cobrável, não entra em cobranças futuras e não exige motivo de cancelamento. Uma cobrança já agendada também perde a validade na virada e deve ser descartada antes do envio. A mensalidade da nova competência segue as regras de geração e participação do [ADR 0011](0011-historico-de-mensalistas-e-competencias.md).

Um aviso “Já paguei” recebido durante o mês continua aguardando conferência após a virada. O responsável pode confirmar o pagamento daquela competência, atualizando sua lista histórica, ou rejeitar o aviso. Se rejeitar após a virada, a mensalidade passa para “encerrada sem pagamento”, sem nova cobrança. Ações antigas de cobrança que não abriram conferência deixam de valer ao fim do mês.

O painel permite cadastro e pausa individual de cobranças, conforme [ADR 0012](0012-painel-exclusivo-para-cadastro.md). Horários e frequência são configurados por comando local, com persistência no MySQL. Mudanças valem para os próximos horários; reinício e reconexão não reproduzem horários perdidos.

Esta decisão substitui as referências anteriores a dívidas acumuladas, cobrança de competências passadas e quitação conjunta de vários meses na spec #1, na issue #8 e no rascunho histórico `plano.md`. Registros de competências anteriores permanecem disponíveis como histórico; confirmar uma conferência aberta no próprio mês é a exceção necessária para concluir o fluxo já iniciado.
