import { S3Client } from '@aws-sdk/client-s3';

export function createS3Client(): S3Client {
  return new S3Client({
    region: process.env.AWS_REGION ?? 'us-west-2',
    // GitHub Actions OIDC를 통해 환경에 자격증명이 자동 주입됨
    // aws-actions/configure-aws-credentials 액션이 처리
  });
}
