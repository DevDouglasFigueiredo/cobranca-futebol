# Monólito modular com processos web e worker separados

Adotamos um monólito modular em um único repositório, executado em dois processos: web para painel e webhooks, e worker para agenda e envio de mensagens. Ambos compartilham regras e o MySQL da aplicação. A separação permite reiniciar o atendimento web independentemente do processamento em segundo plano, mantendo as regras no mesmo código e o registro de pagamentos e publicações no mesmo banco.

Consideramos um único processo para web e tarefas pela simplicidade de execução, mas escolhemos processos separados para controlar seus ciclos de vida. A operação continua concentrada no mesmo servidor; isso não elimina indisponibilidade da máquina nem substitui persistência e recuperação das tarefas. A tecnologia da fila está registrada no [ADR da outbox](0004-outbox-mysql-consumida-pelo-worker.md) e a execução no [ADR de hospedagem](0005-servidor-local-compose-cloudflare-tunnel.md).
