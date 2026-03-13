export interface PRContext {
  owner: string;
  repo: string;
  pullNumber: number;
  headSha: string;
  baseSha: string;
  title: string;
  body: string | null;
}

export interface ParsedFile {
  filename: string;
  status: 'added' | 'modified' | 'removed' | 'renamed';
  additions: number;
  deletions: number;
  patch: string | undefined;
  language: string; // 파일 확장자 (예: .ts, .tsx, .py)
}

export interface DiffChunk {
  files: ParsedFile[];
  totalAdditions: number;
  totalDeletions: number;
  chunkIndex: number;
  totalChunks: number;
}

export interface CodingStandard {
  key: string;       // S3 object key (예: typescript.md)
  content: string;
  lastModified: Date;
}

export interface LineComment {
  path: string;
  line: number;      // diff hunk 내 라인 번호 (position)
  side: 'LEFT' | 'RIGHT';
  body: string;
}

export interface ReviewResult {
  summary: string;
  lineComments: LineComment[];
  severity: 'approve' | 'comment' | 'request_changes';
  chunkIndex: number;
}

export interface BedrockConfig {
  region: string;
  modelId: string;
  maxTokens: number;
  temperature: number;
}

export interface S3Config {
  bucketName: string;
  prefix: string; // 예: 'coding-standards/'
}
