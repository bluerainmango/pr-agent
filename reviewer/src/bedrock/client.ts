import { BedrockRuntimeClient } from '@aws-sdk/client-bedrock-runtime';
import type { BedrockConfig } from '../types';

export const DEFAULT_BEDROCK_CONFIG: BedrockConfig = {
  region: process.env.AWS_REGION ?? 'us-west-2',
  modelId: 'anthropic.claude-sonnet-4-6-20250514',
  maxTokens: 4096,
  temperature: 0.1, // 일관된 분석 출력을 위해 낮게 설정
};

export function createBedrockClient(config: BedrockConfig): BedrockRuntimeClient {
  return new BedrockRuntimeClient({
    region: config.region,
    // GitHub Actions OIDC를 통해 환경에 자격증명이 자동 주입됨
  });
}
