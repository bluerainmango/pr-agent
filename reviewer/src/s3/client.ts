import { S3Client } from '@aws-sdk/client-s3';

export function createS3Client(): S3Client {
  return new S3Client({
    region: process.env.AWS_REGION ?? 'us-west-2',
    // Credentials are automatically injected into the environment via GitHub Actions OIDC
    // Handled by the aws-actions/configure-aws-credentials action
  });
}
