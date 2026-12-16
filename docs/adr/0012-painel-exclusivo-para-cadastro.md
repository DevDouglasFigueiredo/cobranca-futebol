# Painel administrativo para cadastro e pausa individual

Decisão vigente para a v1. O administrador autenticado lista, cadastra, edita e
remove mensalistas e pode pausar ou retomar a cobrança de cada um. Nome e telefone
são obrigatórios. E-mail é opcional. O cadastro funciona mesmo antes da
configuração financeira da operação. A pausa individual persiste até a retomada,
sem alterar o estado ou o histórico da mensalidade. Não há pausa geral.

A lista de destinatários é o próprio cadastro ativo. A inclusão vale desde o
cadastro; o agendador cobra quando houver obrigação exigível no horário previsto.
Cobranças abrangem somente a competência vigente, conforme
[ADR 0013](0013-cobranca-somente-da-competencia-vigente.md). A entrada continua
no próximo mês por padrão, conforme ADR 0011. Editar o telefone
altera o destino dos próximos disparos. Remover arquiva de imediato. Antes de
cada cobrança, inclusive uma já agendada, consultar novamente a participação e
o telefone. Arquivar preserva pagamentos, mensalidades e listas históricas.

O WhatsApp continua como canal de cobrança, conferência do responsável,
confirmação e publicação no grupo. O painel não oferece valores, competências,
Pix, confirmação direta, correções ou gestão de mensagens. Pausar um mensalista
não interrompe avisos de pagamento, decisões, listas ou lembretes ao responsável.
Esta decisão supera referências a essas telas nos ADRs e provas anteriores.
Persistência financeira, outbox, worker e integração Evolution continuam necessários.
