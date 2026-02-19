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

function generateHexId(length: number): string {
  const chars = '0123456789abcdef';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars[Math.floor(Math.random() * 16)];
  }
  return result;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function validateAndRepairRetellJson(agent: any): any {
  const now = Date.now();

  // Determine agent type
  const engineType = agent.response_engine?.type;
  const isRetellLlm = engineType === 'retell-llm';
  const isConversationFlow = engineType === 'conversation-flow' || agent.conversationFlow;

  // === COMMON TOP-LEVEL FIELDS ===
  if (agent.agent_id === undefined) agent.agent_id = '';
  if (!agent.channel) agent.channel = 'voice';
  if (!agent.last_modification_timestamp) agent.last_modification_timestamp = now;
  if (agent.version === undefined) agent.version = 0;
  agent.is_published = false;
  if (!agent.version_title && agent.version_title !== '') agent.version_title = '';
  if (!agent.language) agent.language = 'en-US';
  if (agent.opt_out_sensitive_data_storage === undefined) agent.opt_out_sensitive_data_storage = false;
  if (!agent.data_storage_setting) agent.data_storage_setting = 'everything';
  if (agent.opt_in_signed_url === undefined) agent.opt_in_signed_url = false;
  if (!agent.post_call_analysis_model) agent.post_call_analysis_model = 'gpt-4o-mini';
  if (!agent.voice_speed) agent.voice_speed = 1;
  if (!agent.volume) agent.volume = 1;
  if (!agent.max_call_duration_ms) agent.max_call_duration_ms = 3600000;
  if (agent.interruption_sensitivity === undefined) agent.interruption_sensitivity = 1;
  if (agent.normalize_for_speech === undefined) agent.normalize_for_speech = true;
  if (agent.allow_user_dtmf === undefined) agent.allow_user_dtmf = true;
  if (!agent.user_dtmf_options) agent.user_dtmf_options = {};

  // CRITICAL: llmURL must always be null
  agent.llmURL = null;

  // === RETELL LLM AGENT ===
  if (isRetellLlm) {
    // Generate LLM ID if missing
    const llmId = agent.response_engine?.llm_id || `llm_${generateHexId(24)}`;

    // Ensure response_engine
    agent.response_engine = {
      type: 'retell-llm',
      llm_id: llmId,
      version: agent.version
    };

    // CRITICAL: conversationFlow must be null for retell-llm
    agent.conversationFlow = null;

    // Ensure retellLlmData exists
    if (!agent.retellLlmData || typeof agent.retellLlmData !== 'object') {
      agent.retellLlmData = {};
    }
    const llm = agent.retellLlmData;

    // Sync IDs and versions
    llm.llm_id = llmId;
    llm.version = agent.version;
    llm.is_published = false;
    if (!llm.last_modification_timestamp) llm.last_modification_timestamp = now;

    // Defaults
    if (!llm.model) llm.model = 'gpt-4.1';
    if (llm.model_temperature === undefined) llm.model_temperature = 0.44;
    if (llm.tool_call_strict_mode === undefined) llm.tool_call_strict_mode = false;
    if (!llm.general_prompt) llm.general_prompt = '';
    if (!llm.begin_message) llm.begin_message = '';
    if (!Array.isArray(llm.states)) llm.states = [];
    llm.start_speaker = 'agent';
    if (!Array.isArray(llm.knowledge_base_ids)) llm.knowledge_base_ids = [];

    // Voice defaults for retell-llm
    if (!agent.voice_temperature) agent.voice_temperature = 0.4;
    if (!agent.voice_model) agent.voice_model = 'eleven_turbo_v2';
    if (agent.enable_backchannel === undefined) agent.enable_backchannel = true;
    if (!agent.backchannel_frequency) agent.backchannel_frequency = 0.4;
    if (!Array.isArray(agent.backchannel_words)) agent.backchannel_words = ['uh-huh', 'mhm', 'yeah'];
    if (!agent.responsiveness) agent.responsiveness = 0.8;
    if (!agent.end_call_after_silence_ms) agent.end_call_after_silence_ms = 40000;

    return agent;
  }

  // === CONVERSATION FLOW AGENT ===

  // CRITICAL: retellLlmData must be null for conversation-flow
  agent.retellLlmData = null;

  // Generate flow ID if missing
  const flowId = agent.response_engine?.conversation_flow_id ||
    agent.conversationFlow?.conversation_flow_id ||
    `conversation_flow_${generateHexId(12)}`;

  // Ensure response_engine
  agent.response_engine = {
    type: 'conversation-flow',
    version: agent.version,
    conversation_flow_id: flowId
  };

  // Ensure conversationFlow exists
  if (!agent.conversationFlow || typeof agent.conversationFlow !== 'object') {
    throw new Error('Generated JSON is missing conversationFlow object');
  }

  const flow = agent.conversationFlow;

  // Sync IDs and versions
  flow.conversation_flow_id = flowId;
  flow.version = agent.version;
  flow.is_published = false;

  // Ensure nodes array exists and is non-empty
  if (!Array.isArray(flow.nodes) || flow.nodes.length === 0) {
    throw new Error('Generated JSON has no nodes in conversationFlow');
  }

  // Flow-level fields
  flow.start_speaker = 'agent';
  if (!flow.model_choice) {
    flow.model_choice = { type: 'cascading', model: 'gpt-4.1', high_priority: false };
  }
  if (!Array.isArray(flow.tools)) flow.tools = [];
  if (!Array.isArray(flow.knowledge_base_ids)) flow.knowledge_base_ids = [];
  if (!flow.begin_tag_display_position) {
    flow.begin_tag_display_position = { x: -438.0, y: 6160.0 };
  }

  // Voice defaults for conversation-flow
  if (agent.enable_backchannel === undefined) agent.enable_backchannel = false;
  if (!agent.stt_mode) agent.stt_mode = 'accurate';
  if (!agent.denoising_mode) agent.denoising_mode = 'noise-and-background-speech-cancellation';
  if (!agent.end_call_after_silence_ms) agent.end_call_after_silence_ms = 62000;

  // CRITICAL FIX: Ensure start node ID format and matching
  const firstNode = flow.nodes[0];
  if (!firstNode.id || !firstNode.id.startsWith('start-node-')) {
    const oldId = firstNode.id;
    firstNode.id = `start-node-${now}`;
    // Update any edges pointing to the old ID
    for (const node of flow.nodes) {
      if (node.edges) {
        for (const edge of node.edges) {
          if (edge.destination_node_id === oldId) {
            edge.destination_node_id = firstNode.id;
          }
        }
      }
      // Also check singular edge on transfer nodes
      if (node.edge && node.edge.destination_node_id === oldId) {
        node.edge.destination_node_id = firstNode.id;
      }
    }
  }

  // CRITICAL: start_node_id must match first node
  flow.start_node_id = firstNode.id;

  // Ensure start node has start_speaker
  firstNode.start_speaker = 'agent';

  // Remove start_speaker from all OTHER nodes
  for (let i = 1; i < flow.nodes.length; i++) {
    delete flow.nodes[i].start_speaker;
  }

  // Ensure all nodes have display_position
  for (let i = 0; i < flow.nodes.length; i++) {
    if (!flow.nodes[i].display_position) {
      flow.nodes[i].display_position = { x: i * 300, y: 6160.0 };
    }
  }

  // End nodes must NOT have edges
  for (const node of flow.nodes) {
    if (node.type === 'end') {
      delete node.edges;
    }
  }

  // Transfer nodes: convert edges array to singular edge if needed
  for (const node of flow.nodes) {
    if (node.type === 'transfer_call' && Array.isArray(node.edges) && !node.edge) {
      if (node.edges.length > 0) {
        node.edge = node.edges[0];
      }
      delete node.edges;
    }
  }

  // Validate all edge destination_node_ids reference existing nodes
  const nodeIds = new Set(flow.nodes.map((n: { id: string }) => n.id));
  for (const node of flow.nodes) {
    if (Array.isArray(node.edges)) {
      node.edges = node.edges.filter((edge: { destination_node_id: string; id: string }) => {
        if (edge.destination_node_id && !nodeIds.has(edge.destination_node_id)) {
          console.warn(`Edge ${edge.id} points to non-existent node ${edge.destination_node_id} — removing`);
          return false;
        }
        return true;
      });
    }
  }

  // Ensure at least one end node exists
  const hasEndNode = flow.nodes.some((n: { type: string }) => n.type === 'end');
  if (!hasEndNode) {
    flow.nodes.push({
      name: 'End Call',
      id: `node-${now + 999}`,
      type: 'end',
      instruction: { type: 'prompt', text: 'Politely end the call' },
      global_node_setting: {},
      display_position: { x: 0, y: 8000.0 }
    });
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
