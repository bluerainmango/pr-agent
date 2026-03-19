import { BedrockRuntimeClient } from '@aws-sdk/client-bedrock-runtime';
import type { BedrockConfig } from '../types';

export const DEFAULT_BEDROCK_CONFIG: BedrockConfig = {
  region: process.env.AWS_REGION ?? 'us-west-2',
  modelId: 'global.anthropic.claude-sonnet-4-6',
  maxTokens: 4096,
  temperature: 0.1, // kept low for consistent analysis output
};

export function createBedrockClient(config: BedrockConfig): BedrockRuntimeClient {
  return new BedrockRuntimeClient({
    region: config.region,
    // Credentials are automatically injected into the environment via GitHub Actions OIDC
  });
}
