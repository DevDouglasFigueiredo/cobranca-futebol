# Instruções do projeto

- Ao escrever, revisar ou refatorar código, use a skill karpathy-guidelines.
- Use a skill caveman nas respostas, com nível full por padrão, em conjunto com as demais skills aplicáveis. Respeite mudanças de nível e pedidos para desativá-la.

## Antes de iniciar uma tarefa

1. Consulte a issue da tarefa no GitHub de `DevDouglasFigueiredo/cobranca-futebol`. Leia os critérios de aceite, os comentários e as dependências. Confira os requisitos aplicáveis na [spec vigente da v1](https://github.com/DevDouglasFigueiredo/cobranca-futebol/issues/1).
2. Verifique os bloqueios nativos e a seção `Blocked by` na descrição. Inicie a implementação quando todos os bloqueadores estiverem fechados. A etiqueta `ready-for-agent` indica que a tarefa está especificada.
3. Antes de explorar o domínio ou propor mudanças, consulte o [guia de domínio](docs/agents/domain.md) e os [ADRs](docs/adr/) relevantes.
4. Para cada ticket que exigir mudanças no repositório, crie uma branch exclusiva a partir da `main` antes da primeira edição. Ao retomar o ticket, use a mesma branch. Confirme a branch ativa antes de editar ou fazer commit. Nunca edite arquivos, faça commits ou envie alterações diretamente para a `main`.

Para publicar specs e tarefas, siga o [guia do GitHub Issues](docs/agents/issue-tracker.md). Para classificá-las, use as [etiquetas de triagem](docs/agents/triage-labels.md).

## Dúvidas e decisões

- Antes de perguntar, confira as decisões do usuário, a issue, a spec, os ADRs e o código relevante. Siga as decisões já aprovadas e as convenções existentes quando resolverem a questão.
- Se restar qualquer dúvida, houver conflito entre as fontes ou for necessária uma nova decisão de produto ou arquitetura, pergunte ao usuário antes de implementar a parte afetada.
- Faça uma pergunta objetiva. Explique o impacto da escolha e, quando houver alternativas, apresente as opções com uma recomendação justificada.
- Aguarde a resposta explícita do usuário. Não presuma aprovação pelo silêncio. Enquanto aguarda, avance apenas nas partes independentes da decisão.

## Implementação e validação

- Ao alterar templates EJS, estilos ou scripts do painel, siga o [guia de frontend](frontend/AGENTS.md).
- Ao alterar rotas Fastify, regras de negócio, persistência, integração com WhatsApp ou worker, siga o [guia de backend](backend/AGENTS.md).
- Para mudanças nas duas áreas, aplique ambos os guias e valide o fluxo completo pelo painel.
- Em cada implementação, crie ou atualize os testes unitários do comportamento alterado e execute as verificações previstas nos guias aplicáveis.
- Em desenvolvimento, use dados fictícios e mantenha disparos reais desativados. Na prova com a Evolution, restrinja os envios ao ambiente e aos destinos de teste autorizados.

Antes de concluir, confira cada critério de aceite e informe o que foi verificado, os resultados e eventuais impedimentos. Omita credenciais, tokens e dados pessoais das evidências compartilhadas.
