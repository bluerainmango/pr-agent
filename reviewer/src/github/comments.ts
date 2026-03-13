import type { Octokit } from '@octokit/rest';
import type { PRContext, ReviewResult } from '../types';

export async function postReviewResults(
  octokit: Octokit,
  context: PRContext,
  results: ReviewResult[]
): Promise<void> {
  const overallSeverity = resolveOverallSeverity(results.map(r => r.severity));
  const summaryBody = buildSummaryBody(results);
  const allLineComments = results.flatMap(r => r.lineComments);

  // GitHub Reviews API: summary + line comments를 하나의 review로 게시
  // issue comment 대신 이 API를 사용하면:
  // 1) 라인 레벨 앵커 지원
  // 2) REQUEST_CHANGES로 merge 블록 가능
  // 3) 리뷰를 dismiss할 수 있음
  try {
    await octokit.pulls.createReview({
      owner: context.owner,
      repo: context.repo,
      pull_number: context.pullNumber,
      commit_id: context.headSha,
      body: summaryBody,
      event: severityToEvent(overallSeverity),
      comments: allLineComments
        .filter(c => c.line > 0)
        .map(c => ({
          path: c.path,
          line: c.line,
          side: c.side,
          body: c.body,
        })),
    });
    console.log(
      `Posted review: ${severityToEvent(overallSeverity)}, ` +
      `${allLineComments.length} line comment(s)`
    );
  } catch (reviewError) {
    // 라인 코멘트 위치가 stale해졌거나 잘못된 경우 summary-only로 fallback
    console.warn(
      'Review with line comments failed, falling back to summary-only review.',
      reviewError instanceof Error ? reviewError.message : reviewError
    );

    await octokit.pulls.createReview({
      owner: context.owner,
      repo: context.repo,
      pull_number: context.pullNumber,
      commit_id: context.headSha,
      body:
        summaryBody +
        '\n\n> ⚠️ _Inline comments could not be posted (diff position mismatch). ' +
        'Please review the summary above._',
      event: severityToEvent(overallSeverity),
      comments: [],
    });
  }
}

function resolveOverallSeverity(
  severities: ReviewResult['severity'][]
): ReviewResult['severity'] {
  if (severities.includes('request_changes')) return 'request_changes';
  if (severities.includes('comment')) return 'comment';
  return 'approve';
}

function severityToEvent(
  severity: ReviewResult['severity']
): 'APPROVE' | 'COMMENT' | 'REQUEST_CHANGES' {
  const map = {
    approve: 'APPROVE',
    comment: 'COMMENT',
    request_changes: 'REQUEST_CHANGES',
  } as const;
  return map[severity];
}

function buildSummaryBody(results: ReviewResult[]): string {
  const severityEmoji: Record<ReviewResult['severity'], string> = {
    approve: '✅',
    comment: '💬',
    request_changes: '🔴',
  };
  const overallSeverity = resolveOverallSeverity(results.map(r => r.severity));

  const header = [
    `## ${severityEmoji[overallSeverity]} AI Code Review`,
    '',
    '_Powered by Claude Sonnet 4.6 via AWS Bedrock · Coding standards from S3_',
    '',
  ].join('\n');

  const chunkSummaries = results
    .map((r, i) => {
      const chunkLabel =
        results.length > 1 ? `### Chunk ${i + 1}/${results.length}\n\n` : '';
      return chunkLabel + r.summary;
    })
    .join('\n\n---\n\n');

  const totalIssues = results.reduce((sum, r) => sum + r.lineComments.length, 0);
  const footer =
    totalIssues > 0
      ? `\n\n---\n_${totalIssues} inline comment(s) posted in the diff above._`
      : '';

  return header + chunkSummaries + footer;
}
