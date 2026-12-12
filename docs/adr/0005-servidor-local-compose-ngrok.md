# Servidor local com Docker Compose e ngrok

Executaremos a aplicação no servidor local contínuo já disponível, usando Docker Compose com dados persistentes e ambientes de teste e produção separados. Uma instância web e uma do worker usam a mesma imagem da aplicação, com comandos distintos. Consideramos processos gerenciados por systemd e escolhemos Compose pela reprodução do ambiente e controle separado de web e worker.

Na v1, o agente do ngrok abrirá uma conexão de saída para publicar somente o painel autenticado por HTTPS. Usaremos o endereço fixo fornecido à conta gratuita para evitar a compra de domínio e a configuração de DNS próprio previstas na proposta com Cloudflare Tunnel. O token do agente ficará fora do repositório. MySQL, Evolution e as rotas de webhook permanecerão privados, mesmo com painel e webhooks no mesmo processo web.

Antes da prova real, verificar em modo somente leitura a capacidade do servidor, Docker, Compose e serviços existentes. A prova dos botões usa webhooks internos e dispensa túnel e domínio público. Removemos a alternativa por links para simplificar a v1 e evitar que um link encaminhado permita informar pagamento em nome de outro jogador. Se os botões falharem, documentar e rediscutir o fluxo antes de avançar.

O acesso externo ao painel depende dos [limites do plano gratuito](https://ngrok.com/docs/pricing-limits/free-plan-limits) e pode exibir um aviso do ngrok no navegador. Antes da ativação, verificar os limites, a autenticação por HTTPS, a estabilidade do endereço após reiniciar o agente e o bloqueio externo dos webhooks. Com o túnel desligado, verificar que o worker e os webhooks internos continuam funcionando.

A operação local depende de energia e a comunicação com o WhatsApp depende de internet. Antes da ativação, testar a recuperação dos dados e sessões com todos os envios bloqueados, conforme o [ADR da outbox](0004-outbox-mysql-consumida-pelo-worker.md).
