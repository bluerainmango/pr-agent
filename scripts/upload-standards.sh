#!/usr/bin/env bash
# Helper script to upload coding standards documents to S3
#
# Usage:
#   ./scripts/upload-standards.sh <bucket-name>
#
# Example:
#   ./scripts/upload-standards.sh pr-review-standards-123456789-us-west-2
#
# Prerequisites:
#   - AWS CLI installed and authenticated (aws configure or environment variables)
#   - S3 bucket must already exist (created by CDK deploy)

set -euo pipefail

BUCKET="${1:?Usage: $0 <bucket-name>}"
PREFIX="coding-standards/"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
STANDARDS_DIR="${SCRIPT_DIR}/../standards"

echo "📋 Uploading coding standards to s3://${BUCKET}/${PREFIX}"
echo ""

# Upload all .md files from the standards/ directory
for file in "${STANDARDS_DIR}"/*.md; do
  if [[ ! -f "$file" ]]; then
    echo "   No .md files found in standards/"
    exit 1
  fi

  filename=$(basename "$file")
  echo "   Uploading: ${filename}"
  aws s3 cp "$file" "s3://${BUCKET}/${PREFIX}${filename}" \
    --content-type "text/markdown; charset=utf-8" \
    --metadata "uploaded-by=upload-standards-script"
done

echo ""
echo "✅ Upload complete. Verifying..."
echo ""
aws s3 ls "s3://${BUCKET}/${PREFIX}" --human-readable

echo ""
echo "🔑 If this is your first setup, add these GitHub Secrets:"
echo "   AWS_ROLE_ARN      = (from CDK output or: aws ssm get-parameter --name /pr-review/github-actions-role-arn --query Parameter.Value --output text)"
echo "   AWS_REGION        = (from CDK output or: aws ssm get-parameter --name /pr-review/aws-region --query Parameter.Value --output text)"
echo "   S3_STANDARDS_BUCKET = ${BUCKET}"
