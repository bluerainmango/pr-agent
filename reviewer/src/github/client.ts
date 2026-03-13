import { Octokit } from '@octokit/rest';

export function createOctokitClient(): Octokit {
  return new Octokit({
    auth: process.env.GITHUB_TOKEN,
    userAgent: 'auto-pr-reviewer/1.0.0',
  });
}
