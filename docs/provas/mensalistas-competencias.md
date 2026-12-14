# Validação do ticket #6

Branch `feat/6-mensalistas-e-competencias`. Regras aprovadas na spec #1 e
registradas no ADR 0011.

## Critérios verificados

- Uma mensalidade por jogador e competência, valor padrão de 10.000 centavos e
  vencimento no dia 10. Duas recuperações concorrentes mantêm a unicidade.
- Inclusão opcional no mês atual pelo valor integral. Entrada padrão no próximo
  mês e desativação preservando as obrigações anteriores.
- Histórico de nome, posição de cadastro, valor e vencimento preservado. Com
  relógio controlado, gerar janeiro, alterar nome/valor/vencimento e recuperar
  fevereiro e março mantém os dados anteriores e aplica novas condições nos
  meses seguintes. Fevereiro usa o último dia disponível para vencimento 31.
- Recuperação mantém mensalidade cancelada e não cria dívida anterior ao início.
  Configuração inicial rejeita passado e bloqueia mudança de início após gerar.
- Mudanças Pix registram autor, instante, chave anterior e nova. Alteração inválida
  não grava configuração nem auditoria parcial.
- Rota HTTPS exige sessão, protege POST com CSRF, rejeita entrada inválida e escapa
  nome com marcação HTML. Templates testados isoladamente.

## Resultados

`npm test` com a imagem Node 26.15.0 fixada e MySQL real em `compose.test.yaml`:
**15 testes unitários e 17 de integração aprovados**. `npm run typecheck`,
`drizzle-kit check` e verificação de espaços no diff aprovados. O build Docker
terminou com auditoria de dependências de produção sem vulnerabilidades conhecidas.

Migração aplicada no desenvolvimento. Web e worker iniciaram com sucesso.
Chrome headless com o certificado local fixado validou configuração, cadastro
integral, bloqueio do início após geração e desativação pelos formulários.
Viewports de 390 e 1440 pixels passaram sem rolagem horizontal. A captura móvel
foi inspecionada visualmente. A verificação em aparelho físico permanece para a
validação manual do usuário.

Os dados fictícios criados para a prova visual foram removidos. A configuração
local ficou pronta para o usuário preencher. A conta de teste de acesso foi
preservada. Capturas e certificados permanecem em `.local/`, fora do Git.
