# Issue tracker: Markdown local

Specs e tarefas vivem em `.scratch/`.

## Convenções

- Uma funcionalidade por diretório: `.scratch/<feature-slug>/`.
- Spec: `.scratch/<feature-slug>/spec.md`.
- Tarefas: `.scratch/<feature-slug>/issues/<NN>-<slug>.md`,
  numeradas a partir de `01`, um arquivo por tarefa.
- Specs e tarefas registram `Status:` próximo ao início,
  conforme `triage-labels.md`.
- Comentários são acrescentados ao final, sob `## Comments`.

## Operações

- Publicar no tracker: criar ou atualizar o arquivo correspondente.
- Consultar tarefa: ler o arquivo indicado pelo caminho ou número.
- Preservar comentários e decisões ao atualizar um arquivo existente.
