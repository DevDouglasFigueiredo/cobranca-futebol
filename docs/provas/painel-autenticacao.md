# Validação do painel autenticado — ticket #5

Implementação na branch `feat/5-painel-autenticado`, com as decisões aprovadas
registradas no ADR 0009 e na spec #1. Validação local com dados fictícios;
não representa ativação de produção ou aprovação da Evolution RC2.

## Critérios e resultados

| Critério do #5 | Evidência |
| --- | --- |
| Node LTS e dependências fixados | Node 26.15.0, imagens fixadas por digest, dependências exatas e package-lock; build e typecheck concluídos. |
| Fastify/EJS, worker e MySQL | Compose iniciou MySQL saudável, migração terminou com código 0, web HTTPS e worker separados. Inspeção confirmou a mesma imagem em ambos e usuário 1000:1000, sem root. |
| Migrações SQL Drizzle/InnoDB | Migração aplicada duas vezes sem duplicar estrutura; banco rejeitou segunda conta; tabelas verificadas como InnoDB. `db:generate` sem alterações e `drizzle-kit check` aprovado. |
| Conta única por comando | Provisionamento e recuperação usados em terminal interativo com senhas ocultas e confirmação. Argumentos extras e entrada por pipe rejeitados pelos testes. |
| Hash e proteção de login | Argon2id com salt individual, senha exata, erro genérico e limite de dez tentativas por IP em quinze minutos. Cabeçalho X-Forwarded-For não contorna limite. |
| Sessões seguras | Persistência após recriar aplicação web, expiração em oito horas com relógio controlado, logout preservando outra sessão, recuperação invalidando ambas, CAS rejeitando gravação de sessão removida/regenerada. |
| Cookies e CSRF | HTTPS real com verificação da CA; cookies Secure/HttpOnly/SameSite=Lax; login/logout rejeitam token ausente, inválido ou de outra sessão. |
| Desenvolvimento sem disparos | Compose impõe REAL_SENDS_ENABLED=false; web/worker rejeitam configuração diferente. Nenhum transporte Evolution implementado ou acionado neste ticket. |

## Comandos executados

```sh
npm run typecheck
npm test
npm run db:generate
npm exec drizzle-kit check
npm audit
sh -n scripts/local-tls.sh scripts/setup-dev.sh
docker compose -f compose.test.yaml up -d --wait
docker compose build migrate
docker compose up -d
docker compose ps -a
docker compose run --rm web npm run account -- provision
docker compose run --rm --no-deps web npm run account -- recover
```

As verificações Node foram executadas com a imagem fixada de Node 26.15.0,
montando o repositório e usando a rede local para o MySQL de teste. Resultado:
**8 testes unitários e 12 de integração aprovados**, sem testes ignorados.
Auditoria: nenhuma vulnerabilidade conhecida. O override transitivo de esbuild
foi validado pela geração e checagem das migrações.

Após revisão solicitada pelo usuário, a suíte cobre senhas novas de 6 a 18
caracteres com ao menos uma maiúscula e um número: limites de 5/6/18/19, ausência
de cada requisito, letras acentuadas e contagem de caracteres Unicode. Testes
com MySQL confirmam que provisionamento/recuperação rejeitam senhas inválidas sem
alterar a conta e que contas anteriores continuam acessíveis pelo login.

## Navegador e limpeza

Chrome headless conferiu login, mensagem de erro, foco visível por teclado,
ausência de rolagem horizontal, atributos do cookie e logout em 390×844 e
1440×900. Após recuperação interativa, conferiu rejeição da senha antiga e
aceitação da nova. Telas também foram inspecionadas visualmente.

O conector Playwright não iniciou por ausência de servidor gráfico; a conferência
usou Playwright temporário fora do repositório e Chrome headless. O navegador
confiou somente na chave pública do certificado local fixada para a prova; os
testes HTTPS verificaram a cadeia com a autoridade local. Não foi instalada
confiança global no sistema ou navegador do usuário. Para uso diário, seguir a
importação manual da CA descrita no README.

A conta fictícia criada para a prova e suas sessões foram removidas ao terminar,
preservando schema, migrações e volume de desenvolvimento. O MySQL descartável
de testes foi encerrado. O ambiente HTTPS de desenvolvimento permanece pronto
para provisionar a conta. Segredos, certificados privados e capturas ficam fora
do Git. A pasta `.codex/` preexistente não foi alterada.
