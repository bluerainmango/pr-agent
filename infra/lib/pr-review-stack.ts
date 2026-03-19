import * as cdk from 'aws-cdk-lib';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as ssm from 'aws-cdk-lib/aws-ssm';
import { Construct } from 'constructs';

export class PrReviewStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // ─── S3 Bucket: stores coding standards documents ────────────────────────────
    const standardsBucket = new s3.Bucket(this, 'StandardsBucket', {
      bucketName: `pr-review-standards-${this.account}-${this.region}`,
      versioned: true,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
    });

    // ─── GitHub Actions OIDC Provider ────────────────────────────────────────
    // OIDC integration so GitHub Actions can obtain temporary AWS credentials
    // Note: only one provider can exist per AWS account. Use fromOpenIdConnectProviderArn if one already exists.
    const githubOidcProvider = new iam.OpenIdConnectProvider(this, 'GithubOidcProvider', {
      url: 'https://token.actions.githubusercontent.com',
      clientIds: ['sts.amazonaws.com'],
      thumbprints: ['6938fd4d98bab03faadb97b34396831e3780aea1'],
    });

    // ─── IAM Role: assumed by GitHub Actions ────────────────────────────────────
    const githubActionsRole = new iam.Role(this, 'GithubActionsRole', {
      roleName: 'pr-review-github-actions-role',
      assumedBy: new iam.WebIdentityPrincipal(
        githubOidcProvider.openIdConnectProviderArn,
        {
          StringEquals: {
            'token.actions.githubusercontent.com:aud': 'sts.amazonaws.com',
          },
          StringLike: {
            // Change to 'repo:ORG/REPO:*' format to restrict to a specific repository
            'token.actions.githubusercontent.com:sub': 'repo:bluerainmango/pr-agent:*',
          },
        }
      ),
      description: 'Role assumed by GitHub Actions for PR review automation',
      maxSessionDuration: cdk.Duration.hours(1),
    });

    // Bedrock: permission to invoke models
    githubActionsRole.addToPolicy(new iam.PolicyStatement({
      sid: 'BedrockInvokeModel',
      effect: iam.Effect.ALLOW,
      actions: ['bedrock:InvokeModel'],
      resources: ['*'],
    }));

    // S3: read permission on the coding standards bucket
    standardsBucket.grantRead(githubActionsRole);

    // ─── SSM Parameter Store: used to configure GitHub Secrets after deploy ────────
    const bucketParam = new ssm.StringParameter(this, 'BucketNameParam', {
      parameterName: '/pr-review/s3-bucket-name',
      stringValue: standardsBucket.bucketName,
      description: 'S3 bucket name for coding standards documents',
    });

    const roleArnParam = new ssm.StringParameter(this, 'RoleArnParam', {
      parameterName: '/pr-review/github-actions-role-arn',
      stringValue: githubActionsRole.roleArn,
      description: 'IAM Role ARN for GitHub Actions OIDC',
    });

    const regionParam = new ssm.StringParameter(this, 'RegionParam', {
      parameterName: '/pr-review/aws-region',
      stringValue: this.region,
      description: 'AWS region for Bedrock and S3',
    });

    // ─── Stack Outputs: printed to the console after cdk deploy ───────────────────
    new cdk.CfnOutput(this, 'StandardsBucketName', {
      value: standardsBucket.bucketName,
      description: '→ GitHub Secret: S3_STANDARDS_BUCKET',
      exportName: 'PrReviewStandardsBucketName',
    });

    new cdk.CfnOutput(this, 'GithubActionsRoleArn', {
      value: githubActionsRole.roleArn,
      description: '→ GitHub Secret: AWS_ROLE_ARN',
      exportName: 'PrReviewGithubActionsRoleArn',
    });

    new cdk.CfnOutput(this, 'AwsRegion', {
      value: this.region,
      description: '→ GitHub Secret: AWS_REGION',
    });

    new cdk.CfnOutput(this, 'SetupInstructions', {
      value: [
        `1. Upload standards: cd .. && ./scripts/upload-standards.sh ${standardsBucket.bucketName}`,
        `2. Add GitHub Secrets:`,
        `   AWS_ROLE_ARN = ${githubActionsRole.roleArn}`,
        `   AWS_REGION = ${this.region}`,
        `   S3_STANDARDS_BUCKET = ${standardsBucket.bucketName}`,
      ].join('\n'),
      description: 'Next steps after deploy',
    });

    // suppress unused variable warnings
    void bucketParam;
    void roleArnParam;
    void regionParam;
  }
}
