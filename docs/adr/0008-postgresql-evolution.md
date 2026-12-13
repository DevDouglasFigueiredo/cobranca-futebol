# PostgreSQL para os dados internos da Evolution

Substitui o [ADR 0007](0007-mysql-para-evolution.md). A aplicação de mensalidades e sua outbox continuam em MySQL/InnoDB.

Na [prova do ticket #3](../provas/evolution-prova.md), a Evolution 2.3.8 com MySQL recebeu respostas, mas não registrou atualizações de entrega dos dois envios. Houve erros de sintaxe SQL e de validação do campo `lid`. O responsável aprovou PostgreSQL, provedor do Compose de referência, em vez de manter correções locais na Evolution.

Usamos PostgreSQL 15 com banco e credenciais próprios. Isso acrescenta um banco à operação e ao backup. Preservar também as chaves mantidas no Redis e os dados de instância. A troca não garante confirmação para todos os destinos. Consultar as atualizações associadas à mensagem e tratar resultados inconclusivos conforme o [ADR 0004](0004-outbox-mysql-consumida-pelo-worker.md).
