import * as cdk from 'aws-cdk-lib';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as ssm from 'aws-cdk-lib/aws-ssm';
import { Construct } from 'constructs';

export class PrReviewStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // ─── S3 Bucket: coding standards 문서 저장 ───────────────────────────────
    const standardsBucket = new s3.Bucket(this, 'StandardsBucket', {
      bucketName: `pr-review-standards-${this.account}-${this.region}`,
      versioned: true,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
    });

    // ─── GitHub Actions OIDC Provider ────────────────────────────────────────
    // GitHub Actions가 AWS 임시 자격증명을 얻기 위한 OIDC 연동
    // 주의: AWS 계정당 1개만 존재 가능. 이미 있으면 fromOpenIdConnectProviderArn 사용
    const githubOidcProvider = new iam.OpenIdConnectProvider(this, 'GithubOidcProvider', {
      url: 'https://token.actions.githubusercontent.com',
      clientIds: ['sts.amazonaws.com'],
      thumbprints: ['6938fd4d98bab03faadb97b34396831e3780aea1'],
    });

    // ─── IAM Role: GitHub Actions에서 assume ─────────────────────────────────
    // CDK deploy 후 GITHUB_REPO_FILTER 값을 실제 org/repo로 변경 권장
    // 예: 'repo:my-org/my-repo:*'
    const githubActionsRole = new iam.Role(this, 'GithubActionsRole', {
      roleName: 'pr-review-github-actions-role',
      assumedBy: new iam.WebIdentityPrincipal(
        githubOidcProvider.openIdConnectProviderArn,
        {
          StringEquals: {
            'token.actions.githubusercontent.com:aud': 'sts.amazonaws.com',
          },
          StringLike: {
            // 특정 리포만 허용하려면 'repo:ORG/REPO:*' 형식으로 변경
            'token.actions.githubusercontent.com:sub': 'repo:bluerainmango/pr-agent:*',
          },
        }
      ),
      description: 'Role assumed by GitHub Actions for PR review automation',
      maxSessionDuration: cdk.Duration.hours(1),
    });

    // Bedrock: Claude Sonnet 4.6 모델 호출 권한
    githubActionsRole.addToPolicy(new iam.PolicyStatement({
      sid: 'BedrockInvokeModel',
      effect: iam.Effect.ALLOW,
      actions: ['bedrock:InvokeModel'],
      resources: [
        `arn:aws:bedrock:${this.region}:${this.account}:inference-profile/global.anthropic.claude-sonnet-4-6`,
        `arn:aws:bedrock:us-east-1::foundation-model/anthropic.claude-sonnet-4-6`,
        `arn:aws:bedrock:us-east-2::foundation-model/anthropic.claude-sonnet-4-6`,
        `arn:aws:bedrock:us-west-2::foundation-model/anthropic.claude-sonnet-4-6`,
        `arn:aws:bedrock:eu-west-1::foundation-model/anthropic.claude-sonnet-4-6`,
        `arn:aws:bedrock:ap-northeast-1::foundation-model/anthropic.claude-sonnet-4-6`,
      ],
    }));

    // S3: coding standards 버킷 읽기 권한
    standardsBucket.grantRead(githubActionsRole);

    // ─── SSM Parameter Store: 배포 후 GitHub Secrets 설정에 사용 ─────────────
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

    // ─── Stack Outputs: cdk deploy 후 콘솔에 출력 ────────────────────────────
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
