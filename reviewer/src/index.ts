import { createOctokitClient } from './github/client';
import { fetchPRFiles, chunkDiff, inferLanguage, buildPositionMap } from './github/diff';
import { postReviewResults } from './github/comments';
import { fetchRelevantStandards } from './s3/standards';
import { reviewChunk } from './bedrock/reviewer';
import type { PRContext, S3Config } from './types';

function getRequiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Required environment variable is missing: ${name}`);
  }
  return value;
}

async function main(): Promise<void> {
  // ── 1. 환경변수에서 PR 컨텍스트 읽기 ────────────────────────────────────
  const repository = getRequiredEnv('GITHUB_REPOSITORY'); // 'owner/repo' 형식
  const [owner, repo] = repository.split('/');

  const context: PRContext = {
    owner,
    repo,
    pullNumber: parseInt(getRequiredEnv('PR_NUMBER'), 10),
    headSha: getRequiredEnv('PR_HEAD_SHA'),
    baseSha: getRequiredEnv('PR_BASE_SHA'),
    title: process.env.PR_TITLE ?? '',
    body: process.env.PR_BODY ?? null,
  };

  const s3Config: S3Config = {
    bucketName: getRequiredEnv('S3_STANDARDS_BUCKET'),
    prefix: process.env.S3_STANDARDS_PREFIX ?? 'coding-standards/',
  };

  console.log(`\n🔍 Starting AI PR review`);
  console.log(`   Repository: ${context.owner}/${context.repo}`);
  console.log(`   PR #${context.pullNumber}: ${context.title}`);

  const octokit = createOctokitClient();

  // ── 2. PR 변경 파일 가져오기 + 청킹 ────────────────────────────────────
  console.log('\n📂 Fetching PR files...');
  const files = await fetchPRFiles(octokit, context);
  console.log(`   Found ${files.length} reviewable file(s)`);

  if (files.length === 0) {
    console.log('   No reviewable files (all skipped). Exiting.');
    return;
  }

  const chunks = chunkDiff(files);
  console.log(`   Split into ${chunks.length} chunk(s)`);

  // ── 3. PR에 포함된 언어 감지 ──────────────────────────────────────────
  const presentLanguages = new Set(files.map(f => inferLanguage(f.filename)));
  console.log(`   Languages: ${[...presentLanguages].filter(Boolean).join(', ')}`);

  // ── 4. S3에서 관련 coding standards 가져오기 ──────────────────────────
  console.log('\n📋 Fetching coding standards from S3...');
  const standards = await fetchRelevantStandards(s3Config, presentLanguages);
  if (standards.length === 0) {
    console.warn('   ⚠️ No standards documents found in S3. Review will proceed without standards context.');
  } else {
    console.log(`   Loaded: ${standards.map(s => s.key).join(', ')}`);
  }

  // ── 5. 각 청크를 Claude로 리뷰 ───────────────────────────────────────
  console.log('\n🤖 Reviewing with Claude Sonnet 4.6...');
  const reviewResults = [];
  for (const chunk of chunks) {
    console.log(`   Reviewing chunk ${chunk.chunkIndex + 1}/${chunk.totalChunks} (${chunk.files.length} file(s))...`);
    const result = await reviewChunk(chunk, standards);
    reviewResults.push(result);

    // Bedrock rate limit 방지
    if (chunk.chunkIndex < chunks.length - 1) {
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  }

  // ── 6. GitHub PR에 리뷰 게시 ─────────────────────────────────────────
  console.log('\n💬 Posting review to GitHub...');
  const positionMap = buildPositionMap(files);
  await postReviewResults(octokit, context, reviewResults, positionMap);

  const totalIssues = reviewResults.reduce((sum, r) => sum + r.lineComments.length, 0);
  console.log(`\n✅ Review complete. ${totalIssues} inline comment(s) posted.`);
}

main().catch(error => {
  console.error('\n❌ Fatal error:', error instanceof Error ? error.message : error);
  process.exit(1);
});
