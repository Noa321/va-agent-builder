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

    // Validate and repair the Retell JSON structure
    const repairedAgent = validateAndRepairRetellJson(agent);

    return NextResponse.json({ agent: repairedAgent });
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

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function validateAndRepairRetellJson(agent: any): any {
  // Ensure conversationFlow exists
  if (!agent.conversationFlow) {
    throw new Error('Generated JSON is missing conversationFlow object');
  }

  const flow = agent.conversationFlow;

  // Ensure nodes array exists and is non-empty
  if (!Array.isArray(flow.nodes) || flow.nodes.length === 0) {
    throw new Error('Generated JSON has no nodes in conversationFlow');
  }

  // CRITICAL FIX 1: Ensure first node ID starts with "start-node-"
  const firstNode = flow.nodes[0];
  if (!firstNode.id || !firstNode.id.startsWith('start-node-')) {
    const oldId = firstNode.id;
    firstNode.id = `start-node-${Date.now()}`;
    // Update any edges pointing to the old ID
    for (const node of flow.nodes) {
      if (node.edges) {
        for (const edge of node.edges) {
          if (edge.destination_node_id === oldId) {
            edge.destination_node_id = firstNode.id;
          }
        }
      }
    }
  }

  // CRITICAL FIX 2: Ensure start_node_id matches first node's ID
  flow.start_node_id = firstNode.id;

  // CRITICAL FIX 3: Ensure start_speaker is at flow level, not on nodes
  flow.start_speaker = 'agent';
  for (const node of flow.nodes) {
    delete node.start_speaker;
  }

  // FIX 4: Ensure required conversationFlow fields exist
  if (!flow.conversation_flow_id && flow.conversation_flow_id !== '') {
    flow.conversation_flow_id = '';
  }
  if (flow.version === undefined) flow.version = 1;
  if (!flow.model_choice) {
    flow.model_choice = { type: 'cascading', model: 'gpt-4o', high_priority: false };
  }
  if (flow.model_temperature === undefined) flow.model_temperature = 0;
  if (flow.tool_call_strict_mode === undefined) flow.tool_call_strict_mode = false;
  if (!Array.isArray(flow.knowledge_base_ids)) flow.knowledge_base_ids = [];
  if (!flow.kb_config) flow.kb_config = { top_k: 3, filter_score: 0.6 };
  if (flow.is_published === undefined) flow.is_published = false;
  if (flow.flex_mode === undefined) flow.flex_mode = false;
  if (!Array.isArray(flow.tools)) flow.tools = [];
  if (!Array.isArray(flow.components)) flow.components = [];

  // FIX 5: Ensure required top-level agent fields exist
  if (!agent.agent_id && agent.agent_id !== '') agent.agent_id = '';
  if (!agent.channel) agent.channel = 'voice';
  if (!agent.response_engine) {
    agent.response_engine = {
      type: 'conversation-flow',
      version: 1,
      conversation_flow_id: ''
    };
  }
  if (agent.version === undefined) agent.version = 1;
  if (agent.is_published === undefined) agent.is_published = false;
  if (!agent.voice_temperature) agent.voice_temperature = 1.3;
  if (!agent.voice_speed) agent.voice_speed = 1;
  if (!agent.volume) agent.volume = 1;
  if (!agent.max_call_duration_ms) agent.max_call_duration_ms = 3600000;
  if (agent.interruption_sensitivity === undefined) agent.interruption_sensitivity = 1;
  if (!agent.responsiveness) agent.responsiveness = 0.8;
  if (agent.normalize_for_speech === undefined) agent.normalize_for_speech = true;
  if (!agent.stt_mode) agent.stt_mode = 'accurate';
  if (!agent.data_storage_setting) agent.data_storage_setting = 'everything';

  // FIX 6: Validate all edge destination_node_ids reference existing nodes
  const nodeIds = new Set(flow.nodes.map((n: { id: string }) => n.id));
  for (const node of flow.nodes) {
    if (node.edges) {
      for (const edge of node.edges) {
        if (edge.destination_node_id && !nodeIds.has(edge.destination_node_id)) {
          console.warn(`Edge ${edge.id} points to non-existent node ${edge.destination_node_id} — removing edge`);
          edge._invalid = true;
        }
      }
      // Remove invalid edges
      node.edges = node.edges.filter((e: { _invalid?: boolean }) => !e._invalid);
    }
  }

  // FIX 7: Ensure at least one end node exists
  const hasEndNode = flow.nodes.some((n: { type: string }) => n.type === 'end');
  if (!hasEndNode) {
    const endNodeId = `node-end-${Date.now()}`;
    flow.nodes.push({
      name: 'End Call',
      id: endNodeId,
      type: 'end',
      display_position: { x: 0, y: 800 },
      instruction: { type: 'static_text', text: 'Call ended' }
    });
  }

  // FIX 8: Ensure all nodes have display_position
  for (let i = 0; i < flow.nodes.length; i++) {
    if (!flow.nodes[i].display_position) {
      flow.nodes[i].display_position = { x: 0, y: i * 200 };
    }
  }

  return agent;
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
