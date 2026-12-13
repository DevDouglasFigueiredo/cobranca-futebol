# Inventário do servidor para a prova da Evolution

Entrega do [ticket #2](https://github.com/DevDouglasFigueiredo/cobranca-futebol/issues/2), conforme a [spec #1](https://github.com/DevDouglasFigueiredo/cobranca-futebol/issues/1) e o [ADR 0005](../adr/0005-servidor-local-compose-ngrok.md).

## Conclusão

**Apto para iniciar a preparação da prova em rede interna.** Há recursos disponíveis, Docker e Compose acessíveis e nenhuma ocupação observada das portas previstas. Essa conclusão é uma avaliação do inventário, sem instalação ou execução da Evolution. Não comprova estabilidade sob carga, acesso ao WhatsApp ou funcionamento dos botões.

A versão candidata é Evolution API 2.3.8, imagem `evoapicloud/evolution-api:v2.3.8`. A versão definitiva depende da prova. Após o inventário, o usuário aprovou MySQL também para a Evolution, com banco e credenciais separados dos dados da aplicação, conforme o [ADR 0007](../adr/0007-mysql-para-evolution.md). A compatibilidade da candidata com esse provedor ainda será comprovada na prova.

## Ambiente observado

Coleta em 12/12/2026, aproximadamente 22h13 em America/Sao_Paulo. O servidor informou `2026-12-13 01:13:18 UTC`. Acesso SSH ao servidor indicado pelo usuário, sem publicação de endereço ou identificação de acesso neste relatório.

| Item | Resultado |
| --- | --- |
| Sistema | Ubuntu 24.04.3 LTS |
| Arquitetura | x86_64 / linux/amd64 |
| CPU | Intel Core i5 M 430, 2 núcleos, 4 CPUs lógicas, 2,27 GHz |
| Memória | 7,6 GiB totais, 723 MiB usados, 6,9 GiB disponíveis |
| Swap | 4 GiB totais, sem uso na coleta |
| Sistema de arquivos raiz | 98 GiB, 8,2 GiB usados, 85 GiB disponíveis, 9% de uso |
| Inodes da raiz | 3% usados |
| Disco físico principal | 223,6 GiB, raiz em volume LVM de 100 GiB |
| Carga média | 0,28 / 0,23 / 0,16, após aproximadamente 14 minutos ligado |
| Docker cliente e servidor | 29.1.3, API 1.52, linux/amd64 |
| Docker Compose | 2.40.3 |
| Permissões Docker | Consultas ao daemon bem-sucedidas com o usuário SSH, sem sudo |
| Containers | Nenhum, incluindo parados |
| Imagens locais | 2, total de 103,1 MB |
| Volumes e cache de build | Nenhum |
| Redes Docker | Somente bridge, host e none |

O espaço disponível é o informado por `df`, sem pressupor expansão do LVM. A memória e a carga são uma fotografia de um servidor recém-iniciado, sem medição prolongada.

## Serviços e portas existentes

Os 21 serviços de sistema ativos eram containerd, cron, dbus, docker, getty, ModemManager, multipathd, netplan-wpa, polkit, rsyslog, ssh, systemd-journald, systemd-logind, systemd-networkd, systemd-resolved, systemd-timesyncd, systemd-udevd, udisks2, unattended-upgrades, user@1000 e wpa_supplicant. Há também um serviço de usuário ativo, `alex.service`, descrito como assistente local por voz. Preservar esse serviço e considerar seu consumo nas medições da prova.

| Porta observada | Escuta |
| --- | --- |
| TCP 22 | SSH em IPv4 e IPv6 |
| TCP/UDP 53 | Resolução DNS em loopback |
| TCP 44163 | Loopback, processo não identificado pela consulta sem privilégios |
| UDP 68 e 546 | Endereçamento de rede |

Não foram observadas escutas nas portas TCP 8080, 3000, 5432, 6379 e 3306. O exemplo oficial usa 8080 para API, 3000 para o manager, 5432 para PostgreSQL e 6379 para Redis. A porta 3306 foi conferida por ser a convencional do MySQL. Ausência de escuta não garante acesso pela rede nem ausência de reservas em configurações de serviços parados.

## Versão candidata e requisitos

Fontes consultadas em 12/12/2026. Os arquivos da tag Git `2.3.8` foram resolvidos pela integração GitHub para o commit `853910200ee1a6a39c5a786c7346057d75ac490d`. A tag Git é `2.3.8`, enquanto a tag da imagem é `v2.3.8`.

- A [release 2.3.8](https://github.com/evolution-foundation/evolution-api/releases/tag/2.3.8) descreve correções de recebimento e conexão Baileys. O [package.json consultado](https://github.com/evolution-foundation/evolution-api/blob/853910200ee1a6a39c5a786c7346057d75ac490d/package.json) declara versão 2.3.8 e Baileys 7.0.0-rc.9.
- O [manifesto de implantação](https://github.com/evolution-foundation/evolution-api/blob/853910200ee1a6a39c5a786c7346057d75ac490d/Docker/swarm/evolution_api_v2.yaml) referencia `evoapicloud/evolution-api:v2.3.8`. Isso identifica a imagem candidata, sem adotar Swarm ou Traefik.
- Os [metadados do Docker Hub](https://hub.docker.com/v2/repositories/evoapicloud/evolution-api/tags/v2.3.8) confirmam variantes linux/amd64 e linux/arm64. Digest do índice observado `sha256:b2712c06caf333c7a7ade3bbbdd25f70c32abb74537ec75f786c24c99675deb3`. Digest amd64 `sha256:1ad187a09dd14c8d6ee78fa79f0ed769f9941c2b560b4263747c8e1bd8204c43`, tamanho informado de 397.944.036 bytes. Esse tamanho não representa o espaço total descompactado ou dos dados.
- O [Dockerfile](https://github.com/evolution-foundation/evolution-api/blob/853910200ee1a6a39c5a786c7346057d75ac490d/Dockerfile) utiliza Node 24 Alpine, inclui dependências de execução e expõe 8080. Não há necessidade de instalar Node no host para usar a imagem. A compatibilidade completa dos binários ainda será observada na inicialização da prova.
- O [Compose de referência](https://github.com/evolution-foundation/evolution-api/blob/853910200ee1a6a39c5a786c7346057d75ac490d/docker-compose.yaml) inclui API, manager separado, Redis e PostgreSQL 15, com volumes para instâncias, Redis e banco. O [exemplo de configuração](https://github.com/evolution-foundation/evolution-api/blob/853910200ee1a6a39c5a786c7346057d75ac490d/.env.example) também lista MySQL como provedor. MySQL foi aprovado pelo usuário, e sua compatibilidade será validada na preparação da prova.

Não foi encontrado dimensionamento mínimo de CPU, memória ou disco nos arquivos consultados. A avaliação de capacidade decorre da folga observada para uma prova com uma instância e destinos de teste, sem atribuir mínimos ao fornecedor. Monitorar memória, CPU e disco durante a prova antes de concluir sobre operação contínua.

O Compose de referência contém imagens `latest` e rede externa `dokploy-network`, ausente neste servidor. Ele não deve ser executado sem adaptação. Na preparação da prova, usar versões fixas e rede privada própria, mantendo banco, Redis e webhooks internos. Não há necessidade de instalar Dokploy, publicar domínio ou configurar túnel para essa etapa. O manager é um componente do exemplo, cuja necessidade deve ser avaliada na preparação.

## Comandos e verificações

Comandos executados por SSH autenticado, com `BatchMode=yes`, `StrictHostKeyChecking=yes`, `UpdateHostKeys=no` e tempo de conexão de 10 segundos. Nenhuma configuração SSH foi alterada.

```sh
date -u
uname -m
cat /etc/os-release
nproc
lscpu
free -h
df -h
df -ih /
lsblk -o NAME,SIZE,TYPE,MOUNTPOINTS
uptime
systemctl list-units --type=service --state=running --no-pager
systemctl --user list-units --type=service --state=running --no-pager
ss -lntu
ss -lntp
docker --version
docker version
docker compose version
docker ps -a --format '{{.Names}} {{.Image}} {{.Status}} {{.Ports}}'
docker stats --no-stream --format '{{.Name}} {{.CPUPerc}} {{.MemUsage}}'
docker network ls
docker system df
```

A consulta ao Docker Hub e a leitura dos arquivos públicos ocorreram na estação de trabalho. Nenhuma imagem foi baixada no servidor. Nenhum container, serviço, configuração ou arquivo do servidor foi criado ou alterado pelos comandos de inventário. Não foram consultados ambientes de processos, credenciais ou configurações privadas.

## Limitações e aceite

- [x] Arquitetura, CPU, memória, disco, Docker, Compose e serviços existentes registrados.
- [x] Portas, requisitos da candidata e impedimentos analisados, preservando serviços e configurações.

Não há impedimento de capacidade identificado para iniciar a preparação. Antes de instalar, adaptar o Compose para o MySQL aprovado e os requisitos acima. Firewall, conectividade de saída do servidor, inicialização da imagem, comportamento dos botões e recuperação de conexão ainda não foram testados. A prova deve usar somente número e grupo de teste autorizados.

O ticket declara ausência de bloqueadores. A integração GitHub disponível não expõe consulta de bloqueios nativos e a CLI `gh` não está instalada na estação, portanto os bloqueios nativos não foram verificados independentemente.

A validação desta entrega é documental, sem alteração de comportamento da aplicação ou testes unitários aplicáveis. Revisar conteúdo, vínculos aos critérios de aceite e `git diff --check` antes da publicação.
