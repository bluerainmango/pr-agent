# Auto PR Review — POC

GitHub PR이 열리면 AWS Bedrock (Claude Sonnet 4.6)이 S3에 저장된 coding standards를 바탕으로 자동으로 코드 리뷰 코멘트를 달아주는 POC 시스템입니다.

## 작동 방식

```
개발자가 PR 오픈/업데이트
        ↓
GitHub Actions 트리거
        ↓
OIDC → AWS IAM Role assume (Access Key 불필요)
        ↓
S3에서 coding standards 문서 다운로드
        ↓
PR diff 가져오기 (Octokit)
        ↓
Claude Sonnet 4.6 (Bedrock)으로 리뷰
        ↓
GitHub PR에 리뷰 코멘트 게시 (라인 레벨 포함)
```

## 프로젝트 구조

```
auto_pr_review/
├── infra/           # AWS CDK — S3, IAM Role(OIDC), SSM Parameter Store
├── reviewer/        # PR 리뷰 로직 (GitHub Actions에서 실행)
├── frontend/        # POC용 React 예시 앱 (의도적 위반 포함)
├── backend/         # POC용 Express 예시 API (의도적 위반 포함)
├── standards/       # Coding standards 문서 (S3에 업로드)
└── scripts/         # 유틸리티 스크립트
```

---

## 셋업 가이드

### 1. 사전 조건

- Node.js 20+
- AWS CLI (설치 및 인증 완료)
- AWS 계정에서 Bedrock `anthropic.claude-sonnet-4-6-20250514` 모델 활성화
  - AWS Console → Bedrock → Model access → Enable Claude Sonnet 4.6

### 2. CDK로 인프라 배포

```bash
cd infra
npm install
npx cdk bootstrap   # AWS 계정 + 리전당 1회만 실행
npx cdk deploy
```

배포 완료 후 콘솔 output에서 다음 값을 확인합니다:

```
Outputs:
PrReviewStack.GithubActionsRoleArn = arn:aws:iam::123456789:role/pr-review-github-actions-role
PrReviewStack.StandardsBucketName  = pr-review-standards-123456789-us-east-1
PrReviewStack.AwsRegion            = us-east-1
```

### 3. Coding standards S3에 업로드

```bash
# CDK output의 버킷 이름 사용
./scripts/upload-standards.sh pr-review-standards-123456789-us-east-1
```

### 4. GitHub Secrets 설정

이 리포의 **Settings → Secrets and variables → Actions**에서 추가:

| Secret 이름 | 값 |
|-------------|-----|
| `AWS_ROLE_ARN` | CDK output의 `GithubActionsRoleArn` 값 |
| `AWS_REGION` | CDK output의 `AwsRegion` 값 (예: `us-east-1`) |
| `S3_STANDARDS_BUCKET` | CDK output의 `StandardsBucketName` 값 |

> `GITHUB_TOKEN`은 Actions가 자동 제공하므로 별도 설정 불필요.

### 5. IAM Role의 repo 제한 설정 (권장)

`infra/lib/pr-review-stack.ts`에서 `StringLike` 조건을 실제 리포로 변경 후 재배포:

```typescript
StringLike: {
  // 변경 전: 'repo:*:*'  (모든 리포 허용)
  // 변경 후: 특정 리포만 허용
  'token.actions.githubusercontent.com:sub': 'repo:my-org/my-repo:*',
},
```

---

## 사용법 (POC 시나리오)

`frontend/` 또는 `backend/` 파일을 수정하고 PR을 열면 자동으로 리뷰가 실행됩니다.

### 예시: 의도적 위반 코드 수정

```bash
git checkout -b fix/user-list-types

# frontend/src/components/UserList.tsx 에서 any 타입 수정 등
# backend/src/routes/users.ts 에서 SQL 인젝션 패턴 수정 등

git add frontend/ backend/
git commit -m "fix: improve type safety and security in user management"
git push origin fix/user-list-types
```

PR을 올리면 약 30~60초 후 Claude의 리뷰 코멘트가 달립니다.

### 리뷰 결과 예시

**Summary 코멘트:**
> 🔴 AI Code Review
>
> Several critical security and type safety issues found. The route handler builds SQL queries via string concatenation (injection risk), and sensitive user data including passwords is returned in API responses. TypeScript `any` types bypass compile-time safety checks.

**라인 코멘트 예시:**
> `backend/src/routes/users.ts` line 18:
> ❌ **SQL Injection vulnerability** — `buildQuery()` concatenates user input directly into the query string. Use parameterized queries instead: `db.query('SELECT * FROM users WHERE id = $1', [userId])`. Ref: Security Standards §Injection Prevention

---

## Coding Standards 커스터마이징

`standards/` 디렉토리의 파일을 수정하고 S3에 다시 업로드합니다:

```bash
# 파일 수정 후
./scripts/upload-standards.sh <bucket-name>
```

새 언어 추가 시 `reviewer/src/s3/standards.ts`의 `LANGUAGE_STANDARDS_MAP`에 확장자 매핑을 추가하세요.

---

## 실제 마이크로서비스에 적용하기

이 POC를 다른 리포에 적용하려면:

1. `.github/workflows/pr-review.yml`을 대상 리포에 복사
2. 같은 GitHub Secrets (`AWS_ROLE_ARN`, `AWS_REGION`, `S3_STANDARDS_BUCKET`) 설정
3. CDK Stack의 IAM Role trust policy에 새 리포 추가 (`StringLike` 조건)
4. 필요 시 해당 언어의 standards 파일을 S3에 추가

> 여러 팀이 하나의 S3 버킷과 IAM Role을 공유할 수 있습니다. Standards 업데이트 시 모든 리포에 즉시 반영됩니다.

---

## 아키텍처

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
              (PR 리뷰 코멘트 게시)
```
