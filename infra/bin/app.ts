#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { PrReviewStack } from '../lib/pr-review-stack';

const app = new cdk.App();

new PrReviewStack(app, 'PrReviewStack', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION ?? 'us-east-1',
  },
  description: 'Auto PR Review infrastructure: S3, IAM OIDC Role, SSM Parameters',
});
