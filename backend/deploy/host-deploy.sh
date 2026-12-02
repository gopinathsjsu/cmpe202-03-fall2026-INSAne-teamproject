#!/bin/bash
# ==========================================
# Deploy one backend image on this EC2 host.
# Usage (as root): host-deploy.sh <image-uri>
#
# Shipped inside the backend image and extracted by the GitHub deploy
# workflow and by EC2 user-data at boot, so every instance deploys the
# same way. Steps:
#   1. Load backend settings from SSM Parameter Store.
#   2. Run database migrations (the running container is untouched
#      if they fail).
#   3. Replace the container and wait for /api/health.
# ==========================================
set -euo pipefail

IMAGE_URI="${1:?usage: host-deploy.sh <image-uri>}"
REGION="${AWS_REGION:-us-west-2}"
ENV_PARAMETER="${ENV_PARAMETER:-/insane-stays/backend/env}"
ENV_FILE=/etc/insane-stays/backend.env
CONTAINER=insane-stays-backend

install -d -m 700 /etc/insane-stays
umask 077

TMP_ENV=$(mktemp /etc/insane-stays/backend.env.XXXXXX)
trap 'rm -f "$TMP_ENV"' EXIT

aws ssm get-parameter --region "$REGION" --name "$ENV_PARAMETER" \
  --with-decryption --query Parameter.Value --output text > "$TMP_ENV"

if ! grep -q '^DB_HOST=' "$TMP_ENV"; then
  echo "Settings in $ENV_PARAMETER are missing DB_HOST; aborting." >&2
  exit 1
fi
mv "$TMP_ENV" "$ENV_FILE"
chmod 600 "$ENV_FILE"

echo "Running database migrations..."
docker run --rm --env-file "$ENV_FILE" "$IMAGE_URI" node scripts/migrate.js

echo "Starting $IMAGE_URI..."
docker rm -f "$CONTAINER" >/dev/null 2>&1 || true
docker run -d --name "$CONTAINER" --restart unless-stopped \
  --env-file "$ENV_FILE" -p 5001:5001 "$IMAGE_URI" >/dev/null

for _ in $(seq 1 30); do
  if curl -fsS http://localhost:5001/api/health >/dev/null 2>&1; then
    echo "Backend is healthy."
    docker image prune -af --filter "until=72h" >/dev/null 2>&1 || true
    exit 0
  fi
  sleep 2
done

echo "Backend did not become healthy:" >&2
docker logs --tail 50 "$CONTAINER" >&2 || true
exit 1
