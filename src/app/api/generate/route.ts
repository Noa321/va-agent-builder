import { NextRequest, NextResponse } from 'next/server';
import { RETELL_AGENT_SCHEMA } from '@/lib/template-schema';

type FileInput = {
  name: string;
  type: string;
  content: string;
  role: 'script' | 'transcript' | 'template' | 'reference';
};

type AgentConfig = {
  agentName: string;
  voiceId: string;
  language: string;
  industry: string;
  additionalInstructions: string;
};

type RequestBody = {
  files: FileInput[];
  aiEngine: 'claude' | 'openai';
  apiKey: string;
  agentConfig: AgentConfig;
};

export const maxDuration = 300; // 5 min for long generations

export async function POST(req: NextRequest) {
  try {
    const body: RequestBody = await req.json();
    const { files, aiEngine, apiKey, agentConfig } = body;

    if (!apiKey) {
      return NextResponse.json({ error: 'API key is required' }, { status: 400 });
    }
    if (!files || files.length === 0) {
      return NextResponse.json({ error: 'At least one document is required' }, { status: 400 });
    }

    // Build the prompt
    const systemPrompt = buildSystemPrompt();
    const userPrompt = buildUserPrompt(files, agentConfig);

    let agentJson: string;

    if (aiEngine === 'claude') {
      agentJson = await generateWithClaude(apiKey, systemPrompt, userPrompt);
    } else {
      agentJson = await generateWithOpenAI(apiKey, systemPrompt, userPrompt);
    }

    // Parse and validate the JSON
    const agent = JSON.parse(agentJson);

    return NextResponse.json({ agent });
  } catch (error: unknown) {
    console.error('Generation error:', error);
    const message = error instanceof Error ? error.message : 'Generation failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

function buildSystemPrompt(): string {
  return `You are an expert Retell.ai agent builder. Your job is to take client documents (call scripts, requirements, transcripts) and generate a complete, production-ready Retell.ai agent JSON file.

${RETELL_AGENT_SCHEMA}

## YOUR OUTPUT REQUIREMENTS:
1. Output ONLY valid JSON - no markdown, no code fences, no explanations
2. The JSON must be a complete Retell agent that can be directly imported
3. Every conversation node must have detailed, actionable prompts
4. Include proper edges with clear transition conditions
5. Include extract_dynamic_variables nodes to capture customer data
6. Include proper compliance rules and forbidden actions
7. The global_prompt must be comprehensive with all rules and pricing
8. Generate unique IDs for all nodes and edges (use format: node-TIMESTAMP, edge-TIMESTAMP)
9. Include boosted_keywords relevant to the product/industry
10. Follow the exact conversation flow patterns from the schema

## QUALITY STANDARDS (based on production agents):
- Node prompts should be 200-1000 words each, with verbatim scripts where applicable
- Global prompt should be 500-2000 words covering all rules
- Include empathy responses and objection handling
- Always track price requests and one-time purchase requests
- Payment flow: address → billing → card → confirmation
- Include downsell waterfall for sales agents
- Always include end_call nodes for graceful exits
- Use {{variable_name}} syntax for dynamic variables`;
}

function buildUserPrompt(files: FileInput[], config: AgentConfig): string {
  let prompt = `Generate a complete Retell.ai agent JSON based on the following inputs:\n\n`;

  prompt += `## AGENT CONFIGURATION\n`;
  prompt += `- Agent Name: ${config.agentName || 'New Agent'}\n`;
  prompt += `- Voice ID: ${config.voiceId}\n`;
  prompt += `- Language: ${config.language}\n`;
  prompt += `- Industry: ${config.industry || 'Not specified'}\n`;

  if (config.additionalInstructions) {
    prompt += `\n## ADDITIONAL INSTRUCTIONS\n${config.additionalInstructions}\n`;
  }

  // Add each file
  for (const file of files) {
    prompt += `\n## ${file.role.toUpperCase()}: ${file.name}\n`;
    prompt += `---\n${file.content}\n---\n`;
  }

  // Check if there's a template JSON
  const templateFile = files.find(f => f.role === 'template' && f.type === 'json');
  if (templateFile) {
    prompt += `\n## IMPORTANT: A template agent JSON has been provided above. Use its EXACT structure, node patterns, and flow architecture as the foundation. Adapt the content (prompts, pricing, product info, compliance rules) to match the new client requirements while keeping the same node types and flow patterns.\n`;
  }

  prompt += `\n## TASK\nAnalyze all the documents above and generate a complete Retell.ai agent JSON. The output must be ONLY the JSON object - no other text, no markdown fences, no explanations. Start with { and end with }.`;

  return prompt;
}

async function generateWithClaude(apiKey: string, systemPrompt: string, userPrompt: string): Promise<string> {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 64000,
      system: systemPrompt,
      messages: [
        { role: 'user', content: userPrompt },
      ],
    }),
  });

  if (!response.ok) {
    const err = await response.json();
    throw new Error(`Claude API error: ${err.error?.message || JSON.stringify(err)}`);
  }

  const data = await response.json();
  const text = data.content[0]?.text || '';

  // Extract JSON from response (in case there's any wrapper text)
  return extractJson(text);
}

async function generateWithOpenAI(apiKey: string, systemPrompt: string, userPrompt: string): Promise<string> {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o',
      max_tokens: 16000,
      temperature: 0.3,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });

  if (!response.ok) {
    const err = await response.json();
    throw new Error(`OpenAI API error: ${err.error?.message || JSON.stringify(err)}`);
  }

  const data = await response.json();
  const text = data.choices[0]?.message?.content || '';

  return extractJson(text);
}

function extractJson(text: string): string {
  // Try to find JSON in the response
  let cleaned = text.trim();

  // Remove markdown code fences if present
  if (cleaned.startsWith('```json')) {
    cleaned = cleaned.slice(7);
  } else if (cleaned.startsWith('```')) {
    cleaned = cleaned.slice(3);
  }
  if (cleaned.endsWith('```')) {
    cleaned = cleaned.slice(0, -3);
  }
  cleaned = cleaned.trim();

  // Find the first { and last }
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');

  if (firstBrace === -1 || lastBrace === -1) {
    throw new Error('No valid JSON found in AI response');
  }

  const jsonStr = cleaned.slice(firstBrace, lastBrace + 1);

  // Validate it parses
  JSON.parse(jsonStr);

  return jsonStr;
}
