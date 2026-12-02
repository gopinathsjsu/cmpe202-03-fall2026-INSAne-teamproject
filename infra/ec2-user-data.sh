#!/bin/bash
# EC2 user-data for the backend launch template (insane-stays-backend-lt).
# A new Auto Scaling instance installs Docker, pulls the latest backend
# image, and runs the same deploy script the GitHub workflow uses
# (backend/deploy/host-deploy.sh): settings from SSM Parameter Store
# /insane-stays/backend/env, migrations, container start, health check.
set -euxo pipefail

REGION=us-west-2
IMAGE_URI=812299241699.dkr.ecr.us-west-2.amazonaws.com/insane-stays-backend:latest

# Amazon Linux 2023 includes the SSM Agent package. Keep it running so
# GitHub Actions can deploy without SSH keys.
dnf install -y docker awscli amazon-ssm-agent
systemctl enable --now docker
systemctl enable --now amazon-ssm-agent
usermod -aG docker ec2-user || true

aws ecr get-login-password --region "$REGION" \
  | docker login --username AWS --password-stdin "${IMAGE_URI%%/*}"
docker pull "$IMAGE_URI"
docker run --rm --entrypoint cat "$IMAGE_URI" /app/deploy/host-deploy.sh \
  > /usr/local/bin/insane-stays-deploy
chmod 700 /usr/local/bin/insane-stays-deploy

AWS_REGION="$REGION" /usr/local/bin/insane-stays-deploy "$IMAGE_URI"
