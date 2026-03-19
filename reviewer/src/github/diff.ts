import path from 'path';
import type { Octokit } from '@octokit/rest';
import type { PRContext, ParsedFile, DiffChunk } from '../types';

// Maximum characters per file when chunking (to preserve context window headroom)
const MAX_DIFF_CHARS_PER_CHUNK = 80_000;

// File patterns to exclude from review
const SKIP_PATTERNS = [
  /package-lock\.json$/,
  /yarn\.lock$/,
  /pnpm-lock\.yaml$/,
  /\.lock$/,
  /\.min\.(js|css)$/,
  /(^|\/)dist\//,
  /(^|\/)build\//,
  /(^|\/)\.next\//,
  /(^|\/)node_modules\//,
  /\.snap$/,          // Jest snapshots
  /\.pb\.go$/,        // Protobuf generated
  /\.generated\./,
  /\.d\.ts$/,         // TypeScript declaration files
];

export function inferLanguage(filename: string): string {
  return path.extname(filename).toLowerCase();
}

function shouldSkipFile(filename: string): boolean {
  return SKIP_PATTERNS.some(pattern => pattern.test(filename));
}

export async function fetchPRFiles(
  octokit: Octokit,
  context: PRContext
): Promise<ParsedFile[]> {
  const files: ParsedFile[] = [];
  let page = 1;

  // GitHub paginates in batches of 100, up to 3000 files
  while (true) {
    const response = await octokit.pulls.listFiles({
      owner: context.owner,
      repo: context.repo,
      pull_number: context.pullNumber,
      per_page: 100,
      page,
    });

    if (response.data.length === 0) break;

    for (const file of response.data) {
      if (shouldSkipFile(file.filename)) {
        console.log(`Skipping file: ${file.filename}`);
        continue;
      }

      files.push({
        filename: file.filename,
        status: file.status as ParsedFile['status'],
        additions: file.additions,
        deletions: file.deletions,
        patch: file.patch,
        language: inferLanguage(file.filename),
      });
    }

    if (response.data.length < 100) break;
    page++;
  }

  return files;
}

// Build a mapping from file line number → diff position
// The 'position' field in the GitHub Reviews API is the line number within the diff (1-indexed, including @@ lines)
export function buildPositionMap(files: ParsedFile[]): Map<string, Map<number, number>> {
  const map = new Map<string, Map<number, number>>();

  for (const file of files) {
    if (!file.patch) continue;
    const lineMap = new Map<number, number>();
    let diffPosition = 0;
    let fileLineNumber = 0;

    for (const line of file.patch.split('\n')) {
      diffPosition++;
      if (line.startsWith('@@')) {
        // Extract the new-file start line number from the @@ -a,b +c,d @@ format
        const match = line.match(/\+(\d+)/);
        fileLineNumber = match ? parseInt(match[1], 10) - 1 : 0;
      } else if (line.startsWith('+')) {
        fileLineNumber++;
        lineMap.set(fileLineNumber, diffPosition);
      } else if (!line.startsWith('-')) {
        // context line
        fileLineNumber++;
      }
    }

    map.set(file.filename, lineMap);
  }

  return map;
}

export function chunkDiff(files: ParsedFile[]): DiffChunk[] {
  const chunks: DiffChunk[] = [];
  let currentFiles: ParsedFile[] = [];
  let currentSize = 0;

  for (const file of files) {
    const patchSize = (file.patch ?? '').length;

    // If a single file exceeds the chunk limit, truncate its patch
    if (patchSize > MAX_DIFF_CHARS_PER_CHUNK) {
      const truncatedFile: ParsedFile = {
        ...file,
        patch:
          file.patch!.slice(0, MAX_DIFF_CHARS_PER_CHUNK) +
          '\n... [TRUNCATED — file too large to review in full] ...',
      };
      // If there are accumulated files, flush them as a chunk first
      if (currentFiles.length > 0) {
        chunks.push(buildChunk(currentFiles, chunks.length));
        currentFiles = [];
        currentSize = 0;
      }
      chunks.push(buildChunk([truncatedFile], chunks.length));
      continue;
    }

    // If adding this file would exceed the limit, start a new chunk
    if (currentSize + patchSize > MAX_DIFF_CHARS_PER_CHUNK && currentFiles.length > 0) {
      chunks.push(buildChunk(currentFiles, chunks.length));
      currentFiles = [];
      currentSize = 0;
    }

    currentFiles.push(file);
    currentSize += patchSize;
  }

  if (currentFiles.length > 0) {
    chunks.push(buildChunk(currentFiles, chunks.length));
  }

  // Back-fill totalChunks once all chunks are finalized
  const total = chunks.length;
  return chunks.map(c => ({ ...c, totalChunks: total }));
}

function buildChunk(files: ParsedFile[], index: number): DiffChunk {
  return {
    files,
    totalAdditions: files.reduce((sum, f) => sum + f.additions, 0),
    totalDeletions: files.reduce((sum, f) => sum + f.deletions, 0),
    chunkIndex: index,
    totalChunks: 0, // filled in by chunkDiff() after all chunks are finalized
  };
}
