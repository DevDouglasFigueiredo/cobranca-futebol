> **Rascunho histórico.** Para implementação, consulte a [spec vigente no GitHub](https://github.com/DevDouglasFigueiredo/cobranca-futebol/issues/1) e os [ADRs](docs/adr/). Valores, tecnologias e alternativas abaixo refletem a proposta inicial.

> **Escopo atual:** cobranças e ações “Já paguei” abrangem somente a competência vigente. Mensalidades não pagas encerram na virada, sem dívida cobrável nos meses seguintes. Veja o [ADR 0013](docs/adr/0013-cobranca-somente-da-competencia-vigente.md). As propostas abaixo sobre dívidas antigas e múltiplas competências estão superadas.

Escopo vigente do painel e participação nos disparos: [decisão sobre cadastro](docs/adr/0012-painel-exclusivo-para-cadastro.md).

Plano de desenvolvimento — cobrança do futebol via WhatsApp
1. Objetivo
Construir aplicação para gerenciar mensalidades de um grupo de futebol, usando Evolution API com conexão WhatsApp via Baileys.
Contexto:
- 16 mensalistas.
- Custo mensal total: R$ 1.000.
- Mensalidade individual: R$ 62,50.
- Vencimento: dia 10 de cada mês.
- Pagamento via Pix para conta pessoal do responsável.
- Responsável confere extrato e confirma recebimento.
- Grupo existente do WhatsApp recebe lista atualizada após cada confirmação.
Sem integração bancária ou IA na primeira versão.
2. Orientações de implementação
- Ler AGENTS.md e seguir skills aplicáveis, incluindo karpathy-guidelines.
- Inspecionar repositório antes de escolher estrutura ou criar arquivos.
- Reutilizar stack existente, se houver.
- Em projeto novo, proposta: TypeScript, aplicação web simples, PostgreSQL e execução local com Docker Compose.
- Manter Evolution API isolada atrás de um módulo de integração.
- Usar versão fixa da Evolution, validada em teste; evitar dependência de imagem latest.
- Consultar documentação correspondente à versão escolhida. Não inventar endpoints ou formatos de eventos.
- Implementar em etapas, com validação ao final de cada uma.
- Usar dados fictícios e disparos reais desativados por padrão durante desenvolvimento.
3. Primeira etapa: prova de integração
Antes do sistema completo, validar:
1. Conectar número dedicado à Evolution.
2. Identificar grupo existente pelo identificador, não somente pelo nome.
3. Enviar mensagem privada.
4. Enviar mensagem no grupo de teste.
5. Enviar botão “Já paguei”.
6. Receber clique por webhook e identificar remetente.
7. Enviar botões “Sim, recebi” e “Não localizei” ao responsável.
8. Identificar desconexão e reconectar sem perder registros.
Testar botões nos celulares usados pelos participantes.
Se botões não funcionarem, documentar resultado e apresentar alternativa com link para página de confirmação. Não substituir requisito silenciosamente.
Critério de conclusão: jogador informa pagamento, responsável confirma e lista aparece no grupo de teste.
4. Regras das mensalidades
- Criar mensalidades no primeiro dia de cada mês para jogadores ativos.
- Uma mensalidade por jogador e competência.
- Guardar valores em centavos.
- Preservar valor e vencimento das mensalidades antigas quando configuração mudar.
- Guardar histórico após desativar jogador.
- Responsável participa do rateio como os demais, salvo configuração explícita.
Situações:
Situação	Significado
Pendente	Pagamento ainda não informado
Aguardando conferência	Jogador clicou em “Já paguei”
Pago	Responsável confirmou recebimento


“Atrasado” deve ser identificado pela data de vencimento e situação, sem apagar histórico.
5. Agenda de cobranças
Usar fuso America/Sao_Paulo.
- Dias 1 a 10: uma mensagem às 9h.
- Após dia 10: três mensagens, às 9h, 15h e 20h.
- Cobrar somente mensalidades pendentes.
- Pausar cobranças enquanto aguardam conferência.
- Encerrar cobranças da mensalidade quando confirmada.
- Antes de cada envio, consultar novamente situação atual.
- Não disparar horários perdidos em sequência após reinício ou reconexão.
- Permitir pausa geral e pausa individual.
Proposta para dívidas antigas: permanecem abertas e aparecem junto da mensalidade atual em uma mensagem por horário, discriminadas por mês. Confirmações continuam individuais por competência.
Frequência deve ficar configurável, mantendo esses horários como padrão solicitado.
6. Fluxo do jogador
Mensagem:
⚽ Olá, Pedro!
Mensalidade: janeiro/2027
Valor: R$ 62,50
Vencimento: 10/01/2027
Pix: [chave]
Recebedor: [nome]
[Já paguei]

Ao clicar:
1. Validar identidade do remetente e vínculo com mensalidade.
2. Alterar para “aguardando conferência”.
3. Pausar cobranças.
4. Responder: “Pagamento informado. Aguardando conferência do responsável.”
5. Criar solicitação de confirmação ao responsável.
Cliques repetidos não devem criar solicitações duplicadas.
7. Fluxo do responsável
Mensagem privada:
Pedro informou pagamento de R$ 62,50 referente a janeiro/2027. Confira seu extrato. Recebeu?
[Sim, recebi] [Não localizei]

Ao confirmar:
- Registrar situação “pago”, data e responsável pela confirmação.
- Avisar jogador.
- Agendar publicação da lista atualizada no grupo.
Ao selecionar “Não localizei”:
- Retornar mensalidade para “pendente”.
- Avisar jogador para conferir dados ou falar com responsável.
- Retomar cobranças no próximo horário previsto.
Sem resposta por 24 horas:
- Lembrar responsável, no máximo uma vez por dia.
- Manter cobranças ao jogador pausadas.
Permitir confirmação direta pelo painel, mesmo sem jogador clicar.
8. Publicação automática no grupo
Após cada nova confirmação, enviar nova mensagem com todos os mensalistas daquela competência:
⚽ Mensalistas — janeiro/2027
Mensalidade: R$ 62,50  
✅ Pedro
✅ Douglas
⬜ Lucas
⬜ Rafael
…  
Confirmados: 2/16
Recebido: R$ 125,00
Falta: R$ 875,00

Regras:
- Check somente após confirmação do responsável.
- Ordem fixa dos jogadores.
- Totais calculados pelos registros da competência.
- Não publicar dados bancários ou comprovantes no grupo.
- Serializar publicações para evitar lista antiga chegando depois da nova.
- Falha no envio não desfaz pagamento: registrar falha e tentar novamente.
- Confirmação repetida não gera nova publicação.
9. Painel mínimo
Acesso exclusivo do responsável:
- Cadastrar, editar e desativar mensalistas.
- Configurar responsável, Pix, grupo e horários.
- Consultar mensalidades por mês.
- Confirmar pagamento ou corrigir confirmação com motivo registrado.
- Visualizar totais.
- Consultar mensagens enviadas e falhas.
- Pausar automação.
- Ver situação da conexão Evolution.
- Reenviar lista atualizada.
10. Persistência e confiabilidade
Guardar:
- Jogadores.
- Configurações.
- Mensalidades.
- Solicitações de conferência.
- Histórico de alterações.
- Eventos recebidos.
- Fila de mensagens e tentativas.
Requisitos:
- Impedir mensalidade duplicada por jogador/mês.
- Processar webhooks repetidos sem repetir ações.
- Vincular ações à mensalidade exata; botão antigo nunca confirma mês novo.
- Atualizar pagamento e registrar publicação pendente na mesma transação.
- Tratar timeout de envio como resultado incerto; evitar reenvio imediato sem verificar.
- Usar tentativas limitadas e tornar falhas visíveis no painel.
11. Segurança mínima
- Credenciais somente no servidor.
- Painel autenticado.
- Webhook autenticado conforme recursos da versão instalada.
- Validar instância e remetente.
- Somente responsável autorizado pode confirmar pagamentos.
- Ignorar mensagens próprias para evitar ciclos.
- Não interpretar conversas comuns do grupo como comandos.
- Proteger dados de sessão do WhatsApp e backups.
- Não solicitar senha bancária ou acesso à conta do responsável.
12. Testes e critérios de aceite
Cobrir regras críticas:
- Geração mensal sem duplicação.
- Agenda antes e depois do vencimento.
- Pausa após “Já paguei”.
- Confirmação e rejeição pelo responsável.
- Bloqueio de confirmação por terceiro.
- Cliques e webhooks repetidos.
- Botões de meses anteriores.
- Dois pagamentos confirmados quase simultaneamente.
- Publicação com lista e totais corretos.
- Falha de envio sem perda do pagamento.
- Reinício sem rajada de cobranças atrasadas.
- Virada do mês com dívida anterior.
Integração real deve ocorrer em grupo de teste antes do grupo principal.
13. Entregáveis
- Aplicação funcionando localmente.
- Configuração de execução reproduzível.
- Migrações e dados fictícios.
- Arquivo de exemplo das variáveis de ambiente, sem segredos.
- Testes das regras críticas.
- README com conexão Evolution, configuração do grupo, execução, backup e recuperação.
- Registro da versão validada e limitações encontradas.
- Checklist para ativação com os 16 participantes.
Começar pela prova de integração. Depois implementar mensalidades, confirmações, publicação no grupo e, por último, agendamento automático.
