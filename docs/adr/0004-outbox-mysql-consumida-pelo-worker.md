# Outbox no MySQL consumida diretamente pelo worker

Adotamos uma outbox persistente no MySQL da aplicação, consumida diretamente pelo worker. A confirmação e a publicação pendente são registradas na mesma transação InnoDB: ambas são confirmadas ou revertidas juntas. Para o volume inicial de 16 mensalistas, priorizamos esse registro único e a operação no banco já escolhido.

Consideramos outbox com BullMQ/Redis para aproveitar recursos prontos de processamento, mas isso acrescentaria uma etapa de transferência e outra infraestrutura de fila. Nossa implementação será responsável por reservar tarefas, controlar tentativas e resultados, recuperar processamento interrompido e apresentar falhas no painel. A decisão não elimina eventual uso de Redis pela Evolution.

A transação garante persistência da intenção de envio, não entrega exatamente uma vez no WhatsApp. Timeout ou interrupção após um possível envio exigem tratar o resultado como incerto, evitando reenvio imediato cego. Reserva de tarefas deve usar transações curtas; chamadas externas não devem manter transações do MySQL abertas.

Cada confirmação solicita uma publicação. Como uma tentativa atrasada pode exibir menos pagamentos que a lista já publicada, priorizamos a posição mais recente. O worker serializa publicações por grupo e competência, verifica a versão antes de cada envio e descarta pendências superadas sem apagar o histórico. Resultados incertos exigem verificação e, quando inconclusivos, decisão do responsável.

Na inicialização normal, o worker recupera obrigações ausentes conforme o histórico de cada competência, sem repetir horários perdidos. Após uma restauração, a outbox pode incluir envios já realizados. Todos os disparos ficam bloqueados até o responsável conferir os registros restaurados e liberar o processamento.
