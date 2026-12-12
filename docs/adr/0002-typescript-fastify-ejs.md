# TypeScript e Fastify com páginas renderizadas no servidor

Adotamos TypeScript em Node.js LTS, com Fastify e templates EJS, para a aplicação de mensalidades. O painel é composto principalmente por cadastros, filtros e confirmações; páginas renderizadas no servidor atendem ao escopo atual, enquanto Fastify também recebe os webhooks. TypeScript mantém contratos explícitos entre as regras e a integração.

Consideramos Next.js com React como alternativa para uma interface mais interativa ou para aproveitar familiaridade prévia com React. Escolhemos Fastify/EJS pela simplicidade adequada ao painel atual. Uma evolução para React exigirá rever a camada de apresentação. A versão concreta de Node.js deve pertencer a uma linha LTS suportada e ser fixada com as demais dependências na implementação.
