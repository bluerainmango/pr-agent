import { GetObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';
import { createS3Client } from './client';
import type { CodingStandard, S3Config } from '../types';

// Mapping from file extension → S3 standards filename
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

// Base standards files that are always included
const ALWAYS_INCLUDE = ['general.md', 'security.md'];

export async function fetchRelevantStandards(
  config: S3Config,
  presentLanguages: Set<string>
): Promise<CodingStandard[]> {
  const client = createS3Client();

  // Determine which files to fetch
  const filesToFetch = new Set<string>(ALWAYS_INCLUDE);
  for (const lang of presentLanguages) {
    const standardsFile = LANGUAGE_STANDARDS_MAP[lang];
    if (standardsFile) {
      filesToFetch.add(standardsFile);
    }
  }

  // List files that actually exist in S3
  const listResponse = await client.send(new ListObjectsV2Command({
    Bucket: config.bucketName,
    Prefix: config.prefix,
  }));

  const availableFiles = new Set(
    (listResponse.Contents ?? []).map(obj => obj.Key!.slice(config.prefix.length))
  );

  // Intersection: only download files that exist in S3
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
