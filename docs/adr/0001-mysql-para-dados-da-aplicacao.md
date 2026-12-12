# MySQL com InnoDB para os dados da aplicação

Adotamos MySQL com InnoDB para persistir os dados da aplicação de mensalidades. O responsável tem mais familiaridade com MySQL, e suas transações e restrições atendem à necessidade de registrar confirmação e publicação pendente atomicamente. PostgreSQL era uma proposta inicial, sem código ou migrações existentes que exigissem sua preservação; priorizamos a manutenção pelo responsável.

Essa escolha exclui pg-boss, que depende de PostgreSQL. A estratégia de fila deve preservar a atomicidade com os dados da aplicação e está registrada no [ADR da outbox](0004-outbox-mysql-consumida-pelo-worker.md). O banco interno da Evolution é uma decisão separada, condicionada à versão validada na prova de integração.
