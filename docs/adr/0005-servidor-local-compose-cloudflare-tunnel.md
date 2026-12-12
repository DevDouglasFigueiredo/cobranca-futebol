# Servidor local com Docker Compose e Cloudflare Tunnel

Executaremos a aplicação no servidor local contínuo já disponível, usando Docker Compose com dados persistentes e ambientes de teste e produção separados. Uma instância web e uma do worker usam a mesma imagem da aplicação, com comandos distintos. Somente o painel autenticado será publicado por HTTPS via Cloudflare Tunnel, usando conexão de saída do servidor.

Consideramos processos gerenciados por systemd e outro provedor de túnel. Escolhemos Compose pela reprodução do ambiente e controle separado de web e worker, e Cloudflare Tunnel para a publicação HTTPS. MySQL e Evolution permanecem na rede privada; os webhooks entre Evolution e aplicação usam comunicação interna. A publicação não substitui autenticação do painel.

Antes da prova real, verificar em modo somente leitura a capacidade do servidor, Docker, Compose, serviços existentes e disponibilidade de domínio. A prova dos botões usa webhooks internos e dispensa domínio público. Removemos a alternativa por links para simplificar a v1 e evitar que um link encaminhado permita informar pagamento em nome de outro jogador. Se os botões falharem, documentar e rediscutir o fluxo antes de avançar.

A operação depende de energia, internet e disponibilidade do provedor do túnel. Antes da ativação, configurar domínio, DNS e HTTPS e testar a recuperação dos dados e sessões com todos os envios bloqueados, conforme o [ADR da outbox](0004-outbox-mysql-consumida-pelo-worker.md).
