# Backend

Siga o [AGENTS.md da raiz](../AGENTS.md) e os critérios de aceite da issue em execução.

## Código e arquitetura

- Use nomes do domínio, funções com uma responsabilidade clara e tipos explícitos nas interfaces entre módulos. Valide dados externos antes de usá-los como valores tipados.
- Siga as convenções do módulo alterado. Introduza uma abstração ou padrão de projeto apenas quando resolver um problema concreto da implementação.
- Mantenha as regras de negócio compartilhadas entre web e worker. As rotas Fastify tratam HTTP e renderizam os templates de `frontend/`. Isole os detalhes do MySQL e da Evolution do cálculo de valores, prazos e transições de estado. Consulte o [ADR 0003](../docs/adr/0003-monolito-modular-web-worker.md) ao mudar a divisão de responsabilidades.
- Valide entradas e autorização no servidor. Mantenha webhooks na rede privada e, ao integrar com a Evolution, use os contratos comprovados na versão validada. Consulte o [ADR 0005](../docs/adr/0005-servidor-local-compose-ngrok.md) ao alterar o acesso externo.
- Ao alterar schema ou migrações, consulte o [ADR 0006](../docs/adr/0006-drizzle-mysql2-migracoes-sql.md). Ao alterar confirmação ou envio, consulte o [ADR 0004](../docs/adr/0004-outbox-mysql-consumida-pelo-worker.md) e preserve a atomicidade entre confirmação e publicação pendente.

## Testes obrigatórios

- Em cada implementação de backend, crie ou atualize testes unitários na mesma entrega. Cubra o comportamento novo ou alterado, incluindo o cenário principal e os casos de limite e erro aplicáveis.
- Exercite a interface pública da unidade com entradas determinísticas. Verifique resultados observáveis sem depender de banco, rede ou relógio do sistema.
- Ao corrigir um bug, reproduza a falha em um teste de regressão antes da correção e confirme que ele passa depois.
- Para fluxos críticos, complemente os testes unitários com testes pela aplicação, usando MySQL e outbox reais, WhatsApp simulado e relógio controlado. Reserve disparos reais para o ambiente e os destinos explícitos da prova.
- Antes de concluir, execute a suíte unitária e os testes de integração afetados. Informe os comandos, resultados e eventuais impedimentos. Corrija as falhas causadas pela mudança.
