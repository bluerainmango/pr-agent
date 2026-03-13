import { GetObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';
import { createS3Client } from './client';
import type { CodingStandard, S3Config } from '../types';

// 파일 확장자 → S3 standards 파일명 매핑
const LANGUAGE_STANDARDS_MAP: Record<string, string> = {
  '.ts':   'typescript.md',
  '.tsx':  'typescript.md',
  '.js':   'javascript.md',
  '.jsx':  'javascript.md',
  '.py':   'python.md',
  '.go':   'golang.md',
  '.java': 'java.md',
  '.rb':   'ruby.md',
};

// 항상 포함할 기본 standards 파일
const ALWAYS_INCLUDE = ['general.md', 'security.md'];

export async function fetchRelevantStandards(
  config: S3Config,
  presentLanguages: Set<string>
): Promise<CodingStandard[]> {
  const client = createS3Client();

  // 가져올 파일 목록 결정
  const filesToFetch = new Set<string>(ALWAYS_INCLUDE);
  for (const lang of presentLanguages) {
    const standardsFile = LANGUAGE_STANDARDS_MAP[lang];
    if (standardsFile) {
      filesToFetch.add(standardsFile);
    }
  }

  // S3에 실제로 존재하는 파일 목록 조회
  const listResponse = await client.send(new ListObjectsV2Command({
    Bucket: config.bucketName,
    Prefix: config.prefix,
  }));

  const availableFiles = new Set(
    (listResponse.Contents ?? []).map(obj => obj.Key!.slice(config.prefix.length))
  );

  // 교집합: 가져오려는 파일 중 실제로 S3에 있는 것만 다운로드
  const standards: CodingStandard[] = [];
  for (const filename of filesToFetch) {
    if (!availableFiles.has(filename)) {
      console.log(`Standards file not found in S3, skipping: ${filename}`);
      continue;
    }

    const key = `${config.prefix}${filename}`;
    const response = await client.send(new GetObjectCommand({
      Bucket: config.bucketName,
      Key: key,
    }));

    const content = await response.Body!.transformToString('utf-8');
    standards.push({
      key: filename,
      content,
      lastModified: response.LastModified ?? new Date(),
    });
  }

  return standards;
}
