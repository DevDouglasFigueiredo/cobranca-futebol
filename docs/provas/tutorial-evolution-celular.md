# Como conectar o celular de teste à Evolution

A instância desta prova é `cobranca-prova-2`. **Se o estado for `open`, o celular já está conectado.** Para testar mensagens, vá ao passo 4. Para desparear e parear novamente, prepare o atalho do passo 2 e siga o passo 6.

Este roteiro usa o ambiente da [prova de conexão](evolution-prova.md). Para uma instalação nova, siga primeiro a preparação desse ambiente. A API atende somente no próprio servidor. Os comandos abaixo usam o Node e a chave já disponíveis no container.

## 1. Entrar no servidor

No computador, substitua `usuario@servidor` pelo seu acesso SSH.

```bash
ssh usuario@servidor
```

No terminal que abriu, execute os próximos blocos na mesma sessão.

```bash
cd ~/cobranca-futebol-prova
docker compose ps
```

Confira se `evolution`, `postgres` e `redis` estão saudáveis. Se a prova estiver parada, execute `docker compose up -d --wait --wait-timeout 300`. O estado saudável indica que a API iniciou. Confira o vínculo com o celular no passo seguinte.

## 2. Preparar os comandos e consultar a conexão

Cole o bloco inteiro uma vez por sessão SSH. Ele define um atalho temporário no Bash e consulta a instância. A chave permanece no container.

```bash
instancia=cobranca-prova-2
evo_prova() {
  docker compose exec -T evolution node - "$instancia" "$@" <<'NODE'
const [nome, acao, destino] = process.argv.slice(2)
async function api(rota, dados, metodo = dados ? 'POST' : 'GET') {
  const resposta = await fetch('http://127.0.0.1:8080/' + rota, {
    method: metodo,
    headers: { apikey: process.env.AUTHENTICATION_API_KEY, 'Content-Type': 'application/json' },
    body: dados && JSON.stringify(dados)
  })
  if (!resposta.ok) throw Error('HTTP ' + resposta.status)
  return resposta.json()
}
async function executar() {
  const lista = await api('instance/fetchInstances')
  const atual = lista.find(i => i.name === nome)
  if (acao === 'criar') {
    if (atual) throw Error('Instância já existe. Consulte o estado.')
    await api('instance/create', { instanceName: nome, integration: 'WHATSAPP-BAILEYS',
      qrcode: false, syncFullHistory: false, readMessages: false, readStatus: false })
    return console.log('Instância criada. Execute evo_prova qr.')
  }
  if (!atual) throw Error('Instância ausente. Confira o nome antes de criar.')
  const estado = (await api('instance/connectionState/' + nome)).instance.state
  if (acao === 'estado') return console.log(nome, estado)
  if (acao === 'desparear') {
    if (estado === 'close') return console.log('Instância já desconectada.')
    if (estado !== 'open') throw Error('Aguarde a conexão estabilizar e consulte o estado.')
    const resultado = await api('instance/logout/' + encodeURIComponent(nome), undefined, 'DELETE')
    if (resultado.status !== 'SUCCESS' || resultado.error !== false)
      throw Error('Logout não confirmado. Consulte o estado.')
    return console.log('Logout solicitado. Confira com evo_prova estado.')
  }
  if (acao === 'qr' || acao === 'parear') {
    if (estado === 'open') return console.log('Já conectado.')
    const { code } = await api('instance/connect/' + nome)
    if (!code) throw Error('QR indisponível. Consulte o estado e tente de novo.')
    return console.log(await require('qrcode').toString(code, { type: 'terminal', small: true }))
  }
  if (estado !== 'open') throw Error('Conecte o celular antes do teste.')
  if (acao === 'grupo' && destino?.trim()) {
    const grupos = await api('group/fetchAllGroups/' + nome + '?getParticipants=false')
    const encontrados = grupos.filter(g => g.subject === destino)
    if (encontrados.length !== 1) throw Error('Nome ausente ou duplicado. Confira o grupo.')
    return console.log(encontrados[0].id)
  }
  if (acao !== 'enviar' || !/^(?:[0-9]{8,15}|[0-9-]+@g\.us)$/.test(destino || ''))
    throw Error('Confira o comando e o destino.')
  const envio = await api('message/sendText/' + nome, {
    number: destino, text: 'Teste de conexão da Evolution. Pode responder OK?'
  })
  console.log('Estado inicial', envio.status)
}
executar().catch(e => { console.error(e.message); process.exitCode = 1 })
NODE
}
evo_prova estado
```

- `open` indica conexão ativa. Siga para o passo 4.
- `connecting` ou `close` indica que o vínculo ainda não está ativo. Se acabou de reiniciar, aguarde e execute `evo_prova estado` novamente.
- Se a instância estiver ausente, confira o nome. Somente na primeira configuração, com o nome correto e ainda ausente, execute `evo_prova criar`.

## 3. Parear pelo QR code

No celular dedicado, abra **WhatsApp → Aparelhos conectados → Conectar um aparelho**. No iPhone, procure a opção em Configurações. Deixe a câmera pronta, maximize o terminal do computador e execute o comando abaixo.

```bash
evo_prova qr
```

Leia o QR exibido no terminal. Se as linhas quebrarem, reduza o tamanho da fonte. Se expirar, repita o comando. Mantenha o QR privado. Após a leitura, execute o comando abaixo.

```bash
evo_prova estado
```

O resultado esperado é `cobranca-prova-2 open`. Se o celular recusar o vínculo, confira se o WhatsApp está atualizado e teste o mesmo aparelho no WhatsApp Web oficial. Na prova, a segunda instância conectou após falhas na primeira. A causa não foi confirmada. Preserve a sessão e os volumes ao investigar.

## 4. Testar mensagens

Cada comando `enviar` dispara uma mensagem real. Use apenas o contato e o grupo autorizados para a prova. O atalho aceita o destino digitado e não restringe o envio aos contatos autorizados.

Para o privado, informe apenas dígitos, incluindo DDI e DDD. Confira o valor antes de executar o envio.

```bash
read -r -p 'Número do contato de teste: ' contato
```

```bash
evo_prova enviar "$contato"
```

Para o grupo, consulte o nome exato. A consulta sozinha não envia mensagem.

```bash
read -r -p 'Nome do grupo de teste: ' grupo
evo_prova grupo "$grupo"
```

Confira o grupo e copie o identificador completo, incluindo `@g.us`. Use somente o identificador retornado para o grupo autorizado.

```bash
read -r -p 'Identificador do grupo confirmado: ' grupo_id
evo_prova enviar "$grupo_id"
```

Confira a chegada pelo celular destinatário e responda em cada conversa. Verifique as respostas no celular conectado. Na prova, o estado inicial foi `PENDING` mesmo com entrega confirmada. Evite reenviar por esse motivo. O [relatório](evolution-prova.md) detalha a diferença entre o estado da mensagem e os eventos de entrega.

## 5. Conferir a reconexão

Este teste interrompe a API por alguns instantes. Execute somente quando quiser validar a recuperação da sessão.

```bash
docker compose restart evolution
docker compose ps
```

Quando a Evolution estiver saudável, execute `evo_prova estado`. O esperado é voltar a `open` sem ler outro QR. Se aparecer HTTP 401, confira a configuração da chave no servidor sem publicá-la. Evite `docker compose down -v`, que remove os volumes da prova.

## 6. Desparear e parear novamente o mesmo número

Se já tinha carregado uma versão anterior do atalho, cole novamente o bloco do passo 2. Confira se aparece `cobranca-prova-2 open`.

```bash
evo_prova estado
```

**Desparear encerra o vínculo dessa instância com o WhatsApp.** Os envios e recebimentos por ela param até um novo pareamento. O comando usa a [rota de logout](https://doc.evolution-api.com/v2/api-reference/instance-controller/logout-instance) e mantém a instância para reutilização.

```bash
evo_prova desparear
```

Aguarde alguns segundos e confira o resultado.

```bash
evo_prova estado
```

Espere o estado `close` e confira em **WhatsApp → Aparelhos conectados** se o vínculo foi encerrado. Se a intenção era apenas desparear, pare aqui.

**Para parear novamente**, abra **Aparelhos conectados → Conectar um aparelho** no mesmo celular. Com a câmera pronta, gere o QR no terminal.

```bash
evo_prova parear
```

Esse comando equivale a `evo_prova qr`. Se o QR expirar, repita o comando. Após a leitura, confirme que a instância voltou a `open`.

```bash
evo_prova estado
```

Para sair do SSH, execute `exit`. Sair do terminal mantém o estado atual do vínculo.
