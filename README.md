# Auto PR Review — POC

A POC system that automatically posts code review comments via AWS Bedrock (Claude Sonnet 4.6) based on coding standards stored in S3, triggered when a GitHub PR is opened or updated.

## How It Works

```
Developer opens/updates a PR
        ↓
GitHub Actions triggered
        ↓
OIDC → AWS IAM Role assume (no Access Key needed)
        ↓
Download coding standards documents from S3
        ↓
Fetch PR diff (Octokit)
        ↓
Review with Claude Sonnet 4.6 (Bedrock)
        ↓
Post review comments to GitHub PR (including line-level comments)
```

## Project Structure

```
auto_pr_review/
├── infra/           # AWS CDK — S3, IAM Role(OIDC), SSM Parameter Store
├── reviewer/        # PR review logic (runs in GitHub Actions)
├── frontend/        # Example React app for POC (includes intentional violations)
├── backend/         # Example Express API for POC (includes intentional violations)
├── standards/       # Coding standards documents (uploaded to S3)
└── scripts/         # Utility scripts
```

---

## Setup Guide

### 1. Prerequisites

- Node.js 20+
- AWS CLI (installed and authenticated)
- Enable Bedrock `us.anthropic.claude-sonnet-4-6` model in your AWS account
  - AWS Console → Bedrock → Model access → Enable Claude Sonnet 4.6

### 2. Deploy infrastructure with CDK

```bash
cd infra
npm install
npx cdk bootstrap   # Run once per AWS account + region
npx cdk deploy
```

After deployment, note the following values from the console output:

```
Outputs:
PrReviewStack.GithubActionsRoleArn = arn:aws:iam::123456789:role/pr-review-github-actions-role
PrReviewStack.StandardsBucketName  = pr-review-standards-123456789-us-west-2
PrReviewStack.AwsRegion            = us-west-2
```

### 3. Upload coding standards to S3

```bash
# Use the bucket name from the CDK output
./scripts/upload-standards.sh pr-review-standards-123456789-us-west-2
```

### 4. Configure GitHub Secrets

In this repo's **Settings → Secrets and variables → Actions**, add:

| Secret name | Value |
|-------------|-------|
| `AWS_ROLE_ARN` | `GithubActionsRoleArn` value from CDK output |
| `AWS_REGION` | `AwsRegion` value from CDK output (e.g. `us-west-2`) |
| `S3_STANDARDS_BUCKET` | `StandardsBucketName` value from CDK output |

> `GITHUB_TOKEN` is provided automatically by Actions — no separate setup needed.

### 5. Restrict the IAM Role to specific repos (recommended)

In `infra/lib/pr-review-stack.ts`, update the `StringLike` condition to your actual repo and redeploy:

```typescript
StringLike: {
  // Before: 'repo:*:*'  (allows all repos)
  // After: restrict to a specific repo
  'token.actions.githubusercontent.com:sub': 'repo:my-org/my-repo:*',
},
```

---

## Usage (POC Scenario)

Edit files in `frontend/` or `backend/` and open a PR — the review will run automatically.

### Example: Fix intentional violations

```bash
git checkout -b fix/user-list-types

# Fix any types in frontend/src/components/UserList.tsx
# Fix SQL injection patterns in backend/src/routes/users.ts

git add frontend/ backend/
git commit -m "fix: improve type safety and security in user management"
git push origin fix/user-list-types
```

Claude's review comments will appear on the PR within ~30–60 seconds.

### Example Review Output

**Summary comment:**
> 🔴 AI Code Review
>
> Several critical security and type safety issues found. The route handler builds SQL queries via string concatenation (injection risk), and sensitive user data including passwords is returned in API responses. TypeScript `any` types bypass compile-time safety checks.

**Inline comment example:**
> `backend/src/routes/users.ts` line 18:
> ❌ **SQL Injection vulnerability** — `buildQuery()` concatenates user input directly into the query string. Use parameterized queries instead: `db.query('SELECT * FROM users WHERE id = $1', [userId])`. Ref: Security Standards §Injection Prevention

---

## Customizing Coding Standards

Edit files in the `standards/` directory and re-upload to S3:

```bash
# After editing files
./scripts/upload-standards.sh <bucket-name>
```

To add a new language, add an extension mapping to `LANGUAGE_STANDARDS_MAP` in `reviewer/src/s3/standards.ts`.

---

## Applying to Other Microservices

To apply this POC to another repo:

1. Copy `.github/workflows/pr-review.yml` to the target repo
2. Configure the same GitHub Secrets (`AWS_ROLE_ARN`, `AWS_REGION`, `S3_STANDARDS_BUCKET`)
3. Add the new repo to the IAM Role trust policy in the CDK Stack (`StringLike` condition)
4. Add the relevant language standards files to S3 if needed

> Multiple teams can share a single S3 bucket and IAM Role. Standards updates take effect immediately across all repos.

---

## Architecture

```
┌─────────────────────────────────────────────────┐
│                  GitHub                          │
│  PR open/update → Actions Workflow               │
│  OIDC Token ──────────────────────────────────┐  │
└────────────────────────────────────────────── │ ─┘
                                                │
                                                ▼
┌─────────────────────────────────────────────────┐
│                   AWS                            │
│                                                  │
│  IAM (OIDC) ─── STS AssumeRole                  │
│                      │                           │
│                      ├── S3 GetObject            │
│                      │   └── coding-standards/   │
│                      │       ├── general.md      │
│                      │       ├── typescript.md   │
│                      │       └── security.md     │
│                      │                           │
│                      └── Bedrock InvokeModel     │
│                          └── Claude Sonnet 4.6   │
└─────────────────────────────────────────────────┘
                          │
                          ▼
              GitHub Reviews API
              (Post PR review comments)
```
