# Issue tracker: GitHub

Specs e tarefas devem ser publicadas no GitHub Issues do repositório
`DevDouglasFigueiredo/cobranca-futebol`:
https://github.com/DevDouglasFigueiredo/cobranca-futebol/issues

Use a integração GitHub conectada quando oferecer a operação necessária;
alternativamente, use a CLI `gh` autenticada. Confirme o repositório de destino
antes de qualquer publicação. Com `gh`, informe explicitamente o repositório
`DevDouglasFigueiredo/cobranca-futebol` usando a opção `--repo`.

## Convenções

- Uma issue para a spec e uma issue por tarefa de implementação.
- Tarefas derivadas de uma spec devem ser sub-issues da issue da spec.
  Se a operação não estiver disponível, incluir `Part of #<spec>` no corpo
  e manter referências às tarefas na issue da spec.
- Representar bloqueios com dependências nativas do GitHub quando disponíveis.
  Como alternativa, listar `Blocked by: #<numero>, #<numero>` no corpo.
  Uma tarefa fica liberada quando todos os bloqueadores estiverem fechados.
- Aplicar as etiquetas definidas em `triage-labels.md`; `Status:` em um
  arquivo Markdown não substitui a etiqueta da issue.
- Comentários e decisões posteriores ficam na discussão da issue.

## Operações

- Publicar no tracker: criar uma issue no repositório configurado, depois de
  verificar se a mesma spec ou tarefa já foi publicada.
- Consultar tarefa: ler corpo, etiquetas, comentários e dependências da issue
  indicada por número ou URL.
- Antes de criar uma etiqueta, consultar as existentes e criar somente as ausentes.
- Ao usar `gh` para corpos ou comentários com várias linhas, escrever o conteúdo
  exato em arquivo temporário e usar `--body-file`.
- Preservar comentários e decisões ao atualizar uma issue existente.
- Publicar tarefas em ordem de dependência, bloqueadores primeiro.

## Pull requests como entrada de triagem

**PRs as a request surface: no.** Pull requests não entram automaticamente
na fila de solicitações de implementação.

## Migração da spec existente

A spec consolidada foi publicada em
https://github.com/DevDouglasFigueiredo/cobranca-futebol/issues/1
com a etiqueta `ready-for-agent`. As cinco etiquetas de triagem estão
disponíveis no repositório.

A issue é a fonte principal para evolução e discussão da spec. O arquivo
`.scratch/cobranca-futebol-whatsapp/spec.md` preserva o conteúdo da migração
e a referência à issue, sem manutenção paralela.

Criar tarefas futuras no GitHub, após aprovação da divisão proposta por
`to-tickets`, sem duplicá-las como tracker local em `.scratch/`.
