# MySQL para os dados internos da Evolution

Decisão substituída pelo [ADR 0008](0008-postgresql-evolution.md).

O usuário aprovou MySQL também para a Evolution após o inventário do ticket #2. A familiaridade do responsável com MySQL favorece a manutenção. Usaremos banco e credenciais separados dos dados da aplicação, preservando a independência das migrações e permissões de cada serviço.

O exemplo de configuração da candidata Evolution 2.3.8 lista MySQL como provedor. Seu Compose de referência utiliza PostgreSQL, alternativa considerada. A aprovação do MySQL não comprova a compatibilidade de execução da imagem candidata, que será validada na prova do ticket #3 com inicialização, migrações, persistência e reconexão. Se houver incompatibilidade, registrar a evidência e consultar o usuário antes de trocar o provedor.

Essa decisão complementa o [ADR 0001](0001-mysql-para-dados-da-aplicacao.md), que definiu apenas o banco da aplicação. Redis continua sujeito aos requisitos próprios da Evolution. A versão concreta do MySQL e a configuração reproduzível serão fixadas na preparação da prova, conforme a compatibilidade verificada.
