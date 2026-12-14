#!/bin/sh
set -eu
umask 077
if [ ! -e .env ]; then
  {
    printf 'MYSQL_ROOT_PASSWORD=%s\n' "$(openssl rand -hex 32)"
    printf 'MYSQL_PASSWORD=%s\n' "$(openssl rand -hex 32)"
    printf 'SESSION_SECRET=%s\n' "$(openssl rand -hex 32)"
    printf 'LOCAL_UID=%s\n' "$(id -u)"
    printf 'LOCAL_GID=%s\n' "$(id -g)"
  } > .env
  echo '.env local criado com segredos aleatórios.'
else
  echo '.env existente preservado.'
fi
if [ ! -e .local/tls/cert.pem ]; then
  sh scripts/local-tls.sh
else
  echo 'Certificado local existente preservado.'
fi
