# Frontend

Siga o [AGENTS.md da raiz](../AGENTS.md) e os critérios de aceite da issue em execução.

## Código e arquitetura

- Siga mobile-first ao criar ou alterar telas: projete primeiro para celular e interação por toque, depois adapte para telas maiores. Consulte o [ADR 0010](../docs/adr/0010-painel-mobile-first.md) para layout, controles e validação.
- Coloque aqui os templates EJS e os arquivos estáticos do painel. O processo web do Fastify renderiza as páginas e serve os arquivos estáticos. Consulte o [ADR 0002](../docs/adr/0002-typescript-fastify-ejs.md) ao alterar a renderização ou a estrutura do painel.
- Use nomes do domínio e siga as convenções visuais e de código do painel. Extraia trechos EJS compartilhados quando houver repetição. Mantenha cada função de apresentação ou interação com uma responsabilidade clara.
- Mantenha validação de negócio, autorização e acesso a dados no backend. Use nos templates os dados preparados pelas rotas, escape conteúdo fornecido por usuários e envie o token CSRF nos formulários que alteram estado.
- Prefira HTML semântico e controles nativos. Associe rótulos e mensagens de erro aos campos, preserve o foco visível e permita operar o painel pelo teclado. Identifique o estado da mensalidade também por texto.

## Testes obrigatórios

- Em cada implementação de frontend, crie ou atualize testes unitários na mesma entrega. Cubra o comportamento novo ou alterado, incluindo o cenário principal e os casos de limite e erro aplicáveis.
- Renderize os templates EJS em isolamento com dados de teste. Verifique o conteúdo, os controles disponíveis e o escape de entradas conforme o cenário. Para scripts, exercite as interações e confira o resultado visível. Evite acoplar os testes a classes CSS ou à marcação completa da página.
- Ao corrigir um bug, reproduza a falha em um teste de regressão antes da correção e confirme que ele passa depois.
- Ao alterar um fluxo, complemente os testes unitários pela rota ou pelo formulário, cobrindo os estados de sucesso e erro previstos na issue. Para alterações visuais, confira primeiro o fluxo no navegador em viewport de celular, depois em tela larga, conforme o ADR 0010.
- Antes de concluir, execute a suíte unitária e os testes de integração afetados. Informe os comandos, resultados e eventuais impedimentos. Corrija as falhas causadas pela mudança.
