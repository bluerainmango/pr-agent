import { InvokeModelCommand } from '@aws-sdk/client-bedrock-runtime';
import { createBedrockClient, DEFAULT_BEDROCK_CONFIG } from './client';
import type { DiffChunk, CodingStandard, ReviewResult } from '../types';

const SYSTEM_PROMPT = `You are an expert code reviewer. Your task is to review pull request diffs against provided coding standards.

You MUST respond with valid JSON only — no prose, no markdown, no code fences before or after the JSON.

Your JSON response must follow this exact schema:
{
  "summary": "string - overall assessment (2-4 sentences)",
  "severity": "approve" | "comment" | "request_changes",
  "lineComments": [
    {
      "path": "string - exact file path from the diff header",
      "line": number - the actual file line number of the added line (lines starting with '+'), as shown after the +N in the @@ hunk header,
      "side": "RIGHT",
      "body": "string - specific, actionable feedback referencing the exact standard violated"
    }
  ]
}

Severity guidelines:
- "request_changes": bugs, security vulnerabilities, or clear standards violations that must be fixed
- "comment": suggestions and improvements that are not blocking
- "approve": code looks good with no significant issues

Rules for line comments:
- Only comment on lines that exist in the diff (lines starting with '+')
- The "line" field must be the file line number shown in the /* file line N */ annotation on that line
- Be specific: quote the problematic code and reference the exact standard being violated
- Do not comment on removed lines ('-') or context lines (' ')
- Skip cosmetic issues (whitespace, formatting) unless explicitly in the standards
- Focus on: security issues, bugs, type safety violations, error handling gaps, standards violations

If the code has no significant issues, return an empty lineComments array and severity "approve".`;

// Annotate each added line (+) with its actual file line number
function annotateWithLineNumbers(patch: string): string {
  const lines = patch.split('\n');
  let fileLineNumber = 0;
  return lines.map(line => {
    if (line.startsWith('@@')) {
      const match = line.match(/\+(\d+)/);
      fileLineNumber = match ? parseInt(match[1], 10) - 1 : 0;
      return line;
    } else if (line.startsWith('+')) {
      fileLineNumber++;
      return `${line} /* file line ${fileLineNumber} */`;
    } else if (!line.startsWith('-')) {
      fileLineNumber++;
      return line;
    }
    return line;
  }).join('\n');
}

function buildUserPrompt(chunk: DiffChunk, standards: CodingStandard[]): string {
  const standardsSection = standards
    .map(s => `## ${s.key}\n\n${s.content}`)
    .join('\n\n---\n\n');

  const diffSection = chunk.files
    .map(f => {
      const header = `### File: ${f.filename} (${f.status}, +${f.additions}/-${f.deletions})`;
      const patch = f.patch
        ? `\`\`\`diff\n${annotateWithLineNumbers(f.patch)}\n\`\`\``
        : '_(no patch available — file may be binary or too large)_';
      return `${header}\n\n${patch}`;
    })
    .join('\n\n');

  return `# Coding Standards Reference

${standardsSection}

---

# Pull Request Diff${chunk.totalChunks > 1 ? ` (Chunk ${chunk.chunkIndex + 1} of ${chunk.totalChunks})` : ''}

${diffSection}

---

Review the diff above against the coding standards. Respond with JSON only.`;
}

interface AiModelResponse {
  content: Array<{ type: string; text: string }>;
}

export async function reviewChunk(
  chunk: DiffChunk,
  standards: CodingStandard[]
): Promise<ReviewResult> {
  const config = DEFAULT_BEDROCK_CONFIG;
  const client = createBedrockClient(config);

  const requestBody = {
    anthropic_version: 'bedrock-2023-05-31',
    max_tokens: config.maxTokens,
    temperature: config.temperature,
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: 'user',
        content: buildUserPrompt(chunk, standards),
      },
    ],
  };

  const response = await client.send(
    new InvokeModelCommand({
      modelId: config.modelId,
      contentType: 'application/json',
      accept: 'application/json',
      body: JSON.stringify(requestBody),
    })
  );

  const responseBody = JSON.parse(
    new TextDecoder().decode(response.body)
  ) as AiModelResponse;

  const rawText = responseBody.content[0]?.text ?? '';

  // Strip code fences in case Claude wraps the response in one
  const jsonText = rawText
    .replace(/^```json\s*/m, '')
    .replace(/\s*```\s*$/m, '')
    .trim();

  try {
    const parsed = JSON.parse(jsonText) as Omit<ReviewResult, 'chunkIndex'>;
    return { ...parsed, chunkIndex: chunk.chunkIndex };
  } catch (parseError) {
    // Fall back to a plain-text summary instead of failing the entire review
    console.error(
      `Failed to parse Bedrock response as JSON for chunk ${chunk.chunkIndex}:`,
      rawText.slice(0, 300)
    );
    return {
      summary: rawText,
      lineComments: [],
      severity: 'comment',
      chunkIndex: chunk.chunkIndex,
    };
  }
}
