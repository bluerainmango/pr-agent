import path from 'path';
import type { Octokit } from '@octokit/rest';
import type { PRContext, ParsedFile, DiffChunk } from '../types';

// 청킹 시 파일당 최대 문자 수 (context window 여유 확보)
const MAX_DIFF_CHARS_PER_CHUNK = 80_000;

// 리뷰에서 제외할 파일 패턴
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

  // GitHub는 100개씩 페이지네이션, 최대 3000 파일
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

// file line number → diff position 매핑 생성
// GitHub Reviews API의 'position' 필드는 diff 내 줄 번호(1-indexed, @@ 포함)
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
        // @@ -a,b +c,d @@ 형식에서 새 파일 시작 라인 번호 추출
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

    // 단일 파일이 청크 한도를 초과하면 패치를 잘라냄
    if (patchSize > MAX_DIFF_CHARS_PER_CHUNK) {
      const truncatedFile: ParsedFile = {
        ...file,
        patch:
          file.patch!.slice(0, MAX_DIFF_CHARS_PER_CHUNK) +
          '\n... [TRUNCATED — file too large to review in full] ...',
      };
      // 현재 누적분이 있으면 먼저 청크로 저장
      if (currentFiles.length > 0) {
        chunks.push(buildChunk(currentFiles, chunks.length));
        currentFiles = [];
        currentSize = 0;
      }
      chunks.push(buildChunk([truncatedFile], chunks.length));
      continue;
    }

    // 현재 청크가 한도를 초과하면 새 청크 시작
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

  // totalChunks를 확정 후 역으로 채워넣기
  const total = chunks.length;
  return chunks.map(c => ({ ...c, totalChunks: total }));
}

function buildChunk(files: ParsedFile[], index: number): DiffChunk {
  return {
    files,
    totalAdditions: files.reduce((sum, f) => sum + f.additions, 0),
    totalDeletions: files.reduce((sum, f) => sum + f.deletions, 0),
    chunkIndex: index,
    totalChunks: 0, // chunkDiff()에서 확정 후 채워짐
  };
}
