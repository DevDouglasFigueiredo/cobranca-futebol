#!/bin/sh
set -eu
umask 077
mkdir -p .local/tls
if [ -e .local/tls/key.pem ] || [ -e .local/tls/ca-key.pem ]; then
  echo 'Certificados já existem; não serão substituídos.' >&2
  exit 1
fi
openssl req -x509 -newkey rsa:2048 -nodes -days 365 \
  -keyout .local/tls/ca-key.pem -out .local/tls/ca.pem \
  -subj '/CN=Cobranca Futebol Local Development CA' \
  -addext 'basicConstraints=critical,CA:TRUE' \
  -addext 'keyUsage=critical,keyCertSign,cRLSign'
openssl req -new -newkey rsa:2048 -nodes \
  -keyout .local/tls/key.pem -out .local/tls/server.csr \
  -subj '/CN=localhost'
cat > .local/tls/server.ext <<'EOF'
basicConstraints=critical,CA:FALSE
keyUsage=critical,digitalSignature,keyEncipherment
extendedKeyUsage=serverAuth
subjectAltName=DNS:localhost,IP:127.0.0.1,IP:::1
EOF
openssl x509 -req -in .local/tls/server.csr -CA .local/tls/ca.pem \
  -CAkey .local/tls/ca-key.pem -CAcreateserial -days 90 \
  -out .local/tls/cert.pem -extfile .local/tls/server.ext
echo 'TLS local criado. Importe somente .local/tls/ca.pem como autoridade no navegador de desenvolvimento.'
