# Drizzle com mysql2 e migrações SQL versionadas

Adotamos Drizzle ORM com o driver mysql2 para acesso ao MySQL e Drizzle Kit para gerar e aplicar migrações SQL versionadas. Essa combinação mantém consultas próximas de SQL, adiciona tipos TypeScript e permite revisar as alterações de estrutura antes de aplicá-las. Confirmação e inserção na outbox devem usar a mesma transação.

Consideramos SQL direto com mysql2 e uma ferramenta de migrações separada, além de Prisma ORM com Prisma Migrate. Escolhemos Drizzle pela proximidade com SQL e pela integração entre consultas tipadas e migrações. SQL explícito parametrizado continua disponível para operações da outbox que precisem de controle específico de concorrência. A escolha não transforma migrações DDL do MySQL em transações reversíveis; sua aplicação e recuperação devem ser verificadas antes de produção.
