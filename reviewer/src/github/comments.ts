import type { Octokit } from '@octokit/rest';
import type { PRContext, ReviewResult } from '../types';

export async function postReviewResults(
  octokit: Octokit,
  context: PRContext,
  results: ReviewResult[],
  positionMap: Map<string, Map<number, number>>
): Promise<void> {
  const overallSeverity = resolveOverallSeverity(results.map(r => r.severity));
  const summaryBody = buildSummaryBody(results);
  const allLineComments = results.flatMap(r => r.lineComments);

  // Convert file line numbers returned by Claude into GitHub diff positions
  const mappedComments = allLineComments
    .map(c => {
      const fileMap = positionMap.get(c.path);
      const position = fileMap?.get(c.line);
      return position ? { path: c.path, position, body: c.body } : null;
    })
    .filter((c): c is { path: string; position: number; body: string } => c !== null);

  console.log(`   ${mappedComments.length}/${allLineComments.length} line comment(s) successfully mapped to diff positions`);

  try {
    await octokit.pulls.createReview({
      owner: context.owner,
      repo: context.repo,
      pull_number: context.pullNumber,
      commit_id: context.headSha,
      body: summaryBody,
      event: severityToEvent(overallSeverity),
      comments: mappedComments,
    });
    console.log(
      `Posted review: ${severityToEvent(overallSeverity)}, ` +
      `${allLineComments.length} line comment(s)`
    );
  } catch (reviewError) {
    // Fall back to a summary-only review if line comment positions are stale or invalid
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
