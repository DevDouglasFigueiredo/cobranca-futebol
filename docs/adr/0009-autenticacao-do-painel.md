# Conta única e sessões persistidas para o painel

No ticket #5, o usuário aprovou autenticação por e-mail e senha, Argon2id para
hash de senha, sessões persistidas no MySQL da aplicação e HTTPS local no
desenvolvimento. O e-mail identifica a conta; não representa serviço de entrega,
cadastro público ou recuperação por e-mail.

Cada sessão expira oito horas após o login, sem renovação automática pelo uso.
Logout encerra somente a sessão atual, preservando os demais aparelhos. A
recuperação de senha por comando no servidor invalida todas as sessões anteriores.
Uma versão da credencial é conferida em cada acesso autenticado, inclusive quando
uma requisição de login começou antes da recuperação.

Usamos `@fastify/session`, com armazenamento MySQL e substituição atômica por
geração conforme o contrato da versão fixada. A rotação no login invalida o
identificador anterior; uma gravação atrasada não pode recriar sessão removida
nem substituir sessão regenerada. Sessões vencidas são removidas na inicialização
e a cada hora pelo worker. O cookie contém somente o identificador assinado,
com Secure, HttpOnly, SameSite=Lax, Path=/ e sem Domain.

Consideramos sessões somente em memória e cookies de sessão sem persistência no
servidor. MySQL preserva acesso após reiniciar o web e permite encerrar uma sessão
imediatamente sem adicionar Redis. A consequência é consultar o banco nos acessos
autenticados e manter a limpeza dos registros vencidos.

O hash usa Argon2id com salt individual e parâmetros m=19456 KiB, t=2 e p=1,
conforme o mínimo recomendado pela
[OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).
Provisionamento e recuperação solicitam senha oculta duas vezes, sem aceitá-la
em argumentos de linha de comando. Por revisão solicitada pelo usuário antes do
merge do #5, novas senhas devem conter de 6 a 18 caracteres, pelo menos uma letra
maiúscula e um número de 0 a 9, sem obrigatoriedade de símbolo. Maiúsculas incluem
letras acentuadas; espaços não são removidos e contam no tamanho. A regra se aplica
ao provisionamento e à recuperação, sem bloquear senhas já cadastradas no login.

O login permite dez tentativas por IP em quinze minutos, em memória de uma única
instância web. Esse contador reinicia junto com o processo; não é proteção global
contra ataques distribuídos. Não confiamos em cabeçalhos de proxy nesta entrega.
Ativar o ngrok no #16 exige configurar e testar a fronteira de confiança do proxy
sem permitir falsificação de IP. CSRF protege login e logout, e EJS escapa dados
externos. O #5 não publica ngrok, webhooks ou porta MySQL.

Para HTTPS local, o Fastify termina TLS diretamente. Uma autoridade e certificado
locais são gerados fora do Git; o operador importa somente a autoridade pública
no navegador de desenvolvimento. Chaves e segredos não entram na imagem. O
certificado local não substitui o HTTPS público previsto no ADR 0005.
