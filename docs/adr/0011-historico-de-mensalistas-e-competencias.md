# Histórico e geração das mensalidades

Escopo vigente do painel e participação nos disparos: [decisão sobre cadastro e pausa individual](0012-painel-exclusivo-para-cadastro.md).
Cobrança e encerramento das mensalidades após a virada: [somente competência vigente](0013-cobranca-somente-da-competencia-vigente.md).

No #6, o usuário aprovou ordem de cadastro para a lista, entrada no próximo mês
por padrão com inclusão opcional no atual pelo valor integral, e vencimento no
último dia quando o dia configurado não existir no mês. A primeira configuração
aceita mês atual ou futuro. O início fica fixo após gerar a primeira obrigação.

Mensalidades preservam nome, posição, valor em centavos e vencimento em cada
competência. Identificadores crescentes de cadastro definem a ordem. Configurações
mantêm versões por competência. Mudanças de nome, valor e dia do vencimento
passam a valer em competências futuras. O telefone atual permanece no cadastro.
A desativação encerra participação a partir do próximo mês.

Antes de alterar configuração ou participação, o serviço recupera obrigações
faltantes até o mês corrente dentro da mesma transação. Depois aplica a alteração
e gera eventual inclusão explícita no mês atual. Isso preserva o estado anterior
quando o worker perdeu a virada do mês. Nome e valor antigos também podem ser
reconstruídos das versões persistidas. Atualizações de chave Pix guardam chave
anterior, nova chave, autor autenticado e instante em registro próprio.

Web e worker compartilham esse serviço. Uma linha singleton da operação é
reservada com SELECT FOR UPDATE para serializar mudanças e recuperação. A
restrição única de jogador e competência impede duplicatas. Geração mantém
registros existentes, inclusive cancelados. Transações não fazem chamadas externas.
O worker recupera na inicialização e verifica novamente a cada minuto.

Preferimos versões por competência e snapshots nas mensalidades à reconstrução
baseada apenas no cadastro atual, que perderia as condições dos meses anteriores.
A serialização por operação atende ao grupo inicial e mantém a ordem das mudanças
consistente entre web e worker.
