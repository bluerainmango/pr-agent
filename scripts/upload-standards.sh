#!/usr/bin/env bash
# S3에 coding standards 문서를 업로드하는 헬퍼 스크립트
#
# 사용법:
#   ./scripts/upload-standards.sh <bucket-name>
#
# 예시:
#   ./scripts/upload-standards.sh pr-review-standards-123456789-us-east-1
#
# 사전 조건:
#   - AWS CLI 설치 및 인증 설정 완료 (aws configure 또는 환경변수)
#   - S3 버킷이 이미 존재해야 함 (CDK deploy로 생성됨)

set -euo pipefail

BUCKET="${1:?Usage: $0 <bucket-name>}"
PREFIX="coding-standards/"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
STANDARDS_DIR="${SCRIPT_DIR}/../standards"

echo "📋 Uploading coding standards to s3://${BUCKET}/${PREFIX}"
echo ""

# standards/ 디렉토리의 모든 .md 파일 업로드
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
