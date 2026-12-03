#!/usr/bin/env bash
# One-time setup on an Oracle Always Free Ubuntu VM (A1 Flex, arm64). Run as the default 'ubuntu' user:
#   bash setup.sh
# Also open TCP 80 and 443 in the VCN security list (Networking → VCN → Security Lists) in the console.
set -euo pipefail
cd "$(dirname "$0")"

sudo apt-get update -y
sudo apt-get install -y docker.io docker-compose-v2 iptables-persistent
sudo usermod -aG docker "$USER"

# Oracle's Ubuntu images block everything but SSH in iptables; allow HTTP/HTTPS for Caddy.
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
sudo netfilter-persistent save

if [ ! -f .env ]; then
  IP=$(curl -fsS https://ifconfig.me || true)
  read -r -s -p "VOICE_API_TOKEN (same value as in Vercel): " TOKEN; echo
  DEFAULT_DOMAIN="${IP//./-}.sslip.io"
  read -r -p "Domain [${DEFAULT_DOMAIN}]: " DOMAIN
  printf 'VOICE_API_TOKEN=%s\nVOICE_DOMAIN=%s\n' "$TOKEN" "${DOMAIN:-$DEFAULT_DOMAIN}" > .env
  chmod 600 .env
fi

sudo docker compose up -d
echo "Waiting for the service…"
DOMAIN=$(grep '^VOICE_DOMAIN=' .env | cut -d= -f2)
for i in $(seq 1 60); do curl -fsS "https://$DOMAIN/ready" && break; sleep 5; done
echo; echo "Service URL: https://$DOMAIN  (put it in Vercel as NUXT_VOICE_API_URL)"
