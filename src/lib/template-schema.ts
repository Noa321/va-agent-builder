// This defines the exact JSON structure that Retell.ai expects for a conversation-flow agent.
// Based on the NeuroQ production agent as the gold standard.

export const RETELL_AGENT_SCHEMA = `
## RETELL AGENT JSON STRUCTURE — STRICT FORMAT

You MUST output a complete, valid JSON object matching this EXACT structure. This JSON is imported directly into Retell.ai. ANY deviation causes import failure.

### CRITICAL STRUCTURAL RULES (MUST FOLLOW):

1. The conversationFlow object MUST have a "start_node_id" key that EXACTLY matches the "id" of the first node in the nodes array.
2. The first node's "id" MUST start with "start-node-" (e.g. "start-node-001").
3. All other node IDs use "node-" prefix (e.g. "node-002", "node-003").
4. Extract node IDs use "extract-" prefix (e.g. "extract-after-greeting").
5. Function node IDs use "api-" prefix (e.g. "api-before-payment").
6. End node IDs use "node-end-" prefix (e.g. "node-end-001").
7. Edge IDs use "edge-" prefix (e.g. "edge-1", "edge-2").
8. Every "destination_node_id" in an edge MUST exactly match an existing node "id".
9. The conversationFlow MUST have "start_speaker": "agent" at its top level.
10. Do NOT include "start_speaker" on individual nodes.

### TOP-LEVEL AGENT CONFIG
\`\`\`json
{
  "agent_id": "",
  "channel": "voice",
  "agent_name": "<AGENT_NAME>",
  "response_engine": {
    "type": "conversation-flow",
    "version": 1,
    "conversation_flow_id": ""
  },
  "webhook_url": "",
  "language": "<LANGUAGE_CODE>",
  "data_storage_setting": "everything",
  "opt_in_signed_url": false,
  "version": 1,
  "is_published": false,
  "post_call_analysis_model": "gpt-4.1-mini",
  "pii_config": { "mode": "post_call", "categories": [] },
  "analysis_successful_prompt": "Evaluate whether the agent had a successful call with the user.",
  "analysis_summary_prompt": "Write a 1-3 sentence summary of the call based on the call transcript.",
  "analysis_user_sentiment_prompt": "Evaluate user's sentiment, mood and satisfaction level.",
  "voice_id": "<VOICE_ID>",
  "fallback_voice_ids": [],
  "voice_temperature": 1.3,
  "voice_speed": 1,
  "volume": 1,
  "max_call_duration_ms": 3600000,
  "interruption_sensitivity": 1,
  "boosted_keywords": [],
  "responsiveness": 0.8,
  "normalize_for_speech": true,
  "stt_mode": "accurate",
  "vocab_specialization": "general",
  "allow_user_dtmf": true,
  "user_dtmf_options": {},
  "denoising_mode": "noise-and-background-speech-cancellation",
  "conversationFlow": { ... }
}
\`\`\`

### CONVERSATION FLOW STRUCTURE (EXACT FORMAT)
\`\`\`json
"conversationFlow": {
  "conversation_flow_id": "",
  "version": 1,
  "global_prompt": "<GLOBAL_SYSTEM_PROMPT>",
  "start_node_id": "start-node-001",
  "start_speaker": "agent",
  "model_choice": { "type": "cascading", "model": "gpt-4o", "high_priority": false },
  "model_temperature": 0,
  "tool_call_strict_mode": false,
  "knowledge_base_ids": [],
  "kb_config": { "top_k": 3, "filter_score": 0.6 },
  "is_published": false,
  "flex_mode": false,
  "tools": [],
  "components": [],
  "nodes": [ ... ]
}
\`\`\`

CRITICAL: "start_node_id" MUST exactly equal the "id" of the first node in the "nodes" array. If start_node_id is "start-node-001" then nodes[0].id MUST be "start-node-001".

### NODE TYPES

#### 1. CONVERSATION NODE (main dialog nodes)
\`\`\`json
{
  "instruction": {
    "type": "prompt",
    "text": "<DETAILED_PROMPT>"
  },
  "name": "<Node Display Name>",
  "edges": [
    {
      "destination_node_id": "<target_node_id>",
      "id": "<edge_id>",
      "transition_condition": {
        "type": "prompt",
        "prompt": "→ <target_node_name> (condition)"
      }
    }
  ],
  "id": "<node_id>",
  "type": "conversation",
  "display_position": { "x": 0, "y": 0 }
}
\`\`\`

#### 2. EXTRACT_DYNAMIC_VARIABLES NODE
\`\`\`json
{
  "variables": [
    {
      "name": "variable_name",
      "description": "What to extract",
      "type": "string",
      "choices": []
    }
  ],
  "name": "Extract - <Context>",
  "edges": [
    {
      "destination_node_id": "<next_node_id>",
      "id": "<edge_id>",
      "transition_condition": {
        "type": "prompt",
        "prompt": "Capture variables. Do not wait"
      }
    }
  ],
  "id": "<extract_id>",
  "type": "extract_dynamic_variables",
  "display_position": { "x": 0, "y": 0 }
}
\`\`\`

#### 3. END NODE
\`\`\`json
{
  "name": "End Call",
  "id": "<node_id>",
  "type": "end",
  "display_position": { "x": 0, "y": 0 },
  "instruction": { "type": "static_text", "text": "Call ended" }
}
\`\`\`

### VALIDATION CHECKLIST (verify before output):
1. ✅ conversationFlow.start_node_id equals nodes[0].id
2. ✅ nodes[0].id starts with "start-node-"
3. ✅ Every edge destination_node_id matches an existing node id
4. ✅ No duplicate node ids
5. ✅ At least one "end" type node exists
6. ✅ JSON is valid (no trailing commas, proper quotes)

### CONVERSATION FLOW PATTERNS:
- Greeting → Discovery → Education → Offer → Objection Handling → Close
- Payment: Address → Billing → Card → Confirmation
- Each offer should have objection/downsell paths
- Always include end nodes for graceful exits
- Use extract_dynamic_variables between conversation nodes and function nodes

### GLOBAL PROMPT GUIDELINES:
The global_prompt sets overall behavior. Include:
- Role definition
- Target audience
- Compliance rules (one question at a time, wait for responses)
- Pricing and offer details
- State tracking requirements
- Forbidden phrases and behaviors
`;
