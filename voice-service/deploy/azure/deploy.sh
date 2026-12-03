#!/usr/bin/env bash
# Azure for Students → Azure Container Apps (Consumption plan, scale to zero).
# Run in Azure Cloud Shell (Bash) — nothing to install locally. Creates FREE-GRANT resources only:
#   1 resource group, 1 Container Apps environment (logs disabled), 1 container app (0–1 replicas, 1 vCPU / 2 GiB).
# Usage:
#   export VOICE_API_TOKEN='<same long random token you put in Vercel>'
#   export LOCATION=centralindia   # must be in your subscription's allowed regions (Policy → Assignments)
#   bash deploy.sh
set -euo pipefail

: "${VOICE_API_TOKEN:?set VOICE_API_TOKEN first}"
LOCATION="${LOCATION:-centralindia}"
RG="${RG:-chitti-voice}"
ENV_NAME="${ENV_NAME:-chitti-voice-env}"
APP="${APP:-chitti-voice}"
IMAGE="${IMAGE:-ghcr.io/dineshr0610/chitti-voice:latest}"

az extension add --name containerapp --upgrade --only-show-errors
az provider register --namespace Microsoft.App --wait
az provider register --namespace Microsoft.OperationalInsights --wait

az group create --name "$RG" --location "$LOCATION" --output none
# --logs-destination none: no Log Analytics workspace (avoids ingestion charges).
az containerapp env create --name "$ENV_NAME" --resource-group "$RG" --location "$LOCATION" \
  --logs-destination none --output none

az containerapp create --name "$APP" --resource-group "$RG" --environment "$ENV_NAME" \
  --image "$IMAGE" \
  --ingress external --target-port 7860 --transport auto \
  --cpu 1.0 --memory 2.0Gi \
  --min-replicas 0 --max-replicas 1 \
  --scale-rule-name http --scale-rule-type http --scale-rule-http-concurrency 20 \
  --secrets voice-token="$VOICE_API_TOKEN" \
  --env-vars VOICE_API_TOKEN=secretref:voice-token TTS_THREADS=2 \
  --output none

URL="https://$(az containerapp show -n "$APP" -g "$RG" --query properties.configuration.ingress.fqdn -o tsv)"
echo "Service URL: $URL"
echo "Health:      $(curl -fsS --max-time 120 "$URL/health" || echo 'starting… try again in a minute')"
echo "Put this URL in Vercel as NUXT_VOICE_API_URL."

# Update to a newer image later:   az containerapp update -n "$APP" -g "$RG" --image "$IMAGE"
# Pause completely (no usage):     az containerapp ingress disable -n "$APP" -g "$RG"
# Remove everything (asks first):  az group delete -n "$RG"
