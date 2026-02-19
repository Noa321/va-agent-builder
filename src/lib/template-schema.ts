// This defines the exact JSON structure that Retell.ai expects for a conversation-flow agent.
// Based on the NeuroQ production agent as the gold standard.

export const RETELL_AGENT_SCHEMA = `
## RETELL AGENT JSON STRUCTURE

You must output a complete, valid JSON object that matches this exact structure. This JSON will be imported directly into Retell.ai.

### TOP-LEVEL AGENT CONFIG
{
  "agent_id": "",                          // Leave empty - Retell assigns this
  "channel": "voice",
  "agent_name": "<AGENT_NAME>",
  "response_engine": {
    "type": "conversation-flow",
    "version": 1,
    "conversation_flow_id": ""             // Leave empty - Retell assigns this
  },
  "webhook_url": "",                       // Client provides later
  "language": "<LANGUAGE_CODE>",           // e.g. "en-US"
  "data_storage_setting": "everything",
  "opt_in_signed_url": false,
  "version": 1,
  "is_published": false,
  "post_call_analysis_model": "gpt-4.1-mini",
  "pii_config": { "mode": "post_call", "categories": [] },
  "analysis_successful_prompt": "Evaluate whether the agent had a successful call...",
  "analysis_summary_prompt": "Write a 1-3 sentence summary of the call...",
  "analysis_user_sentiment_prompt": "Evaluate user's sentiment, mood and satisfaction level.",
  "voice_id": "<VOICE_ID>",
  "fallback_voice_ids": [],
  "voice_temperature": 1.3,
  "voice_speed": 1,
  "volume": 1,
  "max_call_duration_ms": 3600000,
  "interruption_sensitivity": 1,
  "boosted_keywords": [],                  // Product names, industry terms, etc.
  "responsiveness": 0.8,
  "normalize_for_speech": true,
  "stt_mode": "accurate",
  "vocab_specialization": "general",
  "allow_user_dtmf": true,
  "user_dtmf_options": {},
  "denoising_mode": "noise-and-background-speech-cancellation",
  "conversationFlow": { ... }              // See below
}

### CONVERSATION FLOW STRUCTURE
"conversationFlow": {
  "conversation_flow_id": "",              // Leave empty
  "version": 1,
  "global_prompt": "<GLOBAL_SYSTEM_PROMPT>",
  "nodes": [ ... ],                        // Array of node objects
  "knowledge_base_ids": []
}

### NODE TYPES

#### 1. CONVERSATION NODE (main dialog nodes)
{
  "instruction": {
    "type": "prompt",
    "text": "<DETAILED_PROMPT_FOR_THIS_NODE>"
  },
  "name": "<Node Name>",
  "edges": [
    {
      "destination_node_id": "<target_node_id>",
      "id": "<unique_edge_id>",
      "transition_condition": {
        "type": "prompt",
        "prompt": "→ <target_node_name> (condition description)"
      }
    }
  ],
  "id": "<unique_node_id>",
  "knowledge_base_ids": [],
  "type": "conversation",
  "start_speaker": "agent",               // Only on the FIRST node
  "display_position": { "x": 0, "y": 0 }
}

#### 2. EXTRACT_DYNAMIC_VARIABLES NODE (captures data from conversation)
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
      "destination_node_id": "<next_node>",
      "id": "<edge_id>",
      "transition_condition": {
        "type": "prompt",
        "prompt": "Capture variables. Do not wait"
      }
    }
  ],
  "id": "<unique_id>",
  "type": "extract_dynamic_variables",
  "display_position": { "x": 0, "y": 0 }
}

#### 3. FUNCTION NODE (API calls)
{
  "name": "API - <Action Name>",
  "edges": [...],
  "id": "<unique_id>",
  "type": "function",
  "tool": {
    "type": "custom_tool",
    "name": "<api_action>",
    "description": "<what this API does>",
    "url": "<webhook_url>",
    "method": "POST",
    "header": {},
    "body": {
      "type": "object",
      "properties": { ... },
      "required": [...]
    },
    "timeout_ms": 10000,
    "speak_during_execution": true,
    "speak_after_execution": false
  },
  "display_position": { "x": 0, "y": 0 }
}

#### 4. END NODE
{
  "name": "End Call",
  "id": "<unique_id>",
  "type": "end",
  "display_position": { "x": 0, "y": 0 }
}

#### 5. TRANSFER_CALL NODE
{
  "name": "Transfer Call",
  "id": "<unique_id>",
  "type": "transfer_call",
  "transfer_to": "<phone_number>",
  "display_position": { "x": 0, "y": 0 }
}

### CRITICAL RULES FOR NODE PROMPTS:
1. Each conversation node prompt must be DETAILED and self-contained
2. Include verbatim scripts where the client specified exact wording
3. Include response handling (what to do for YES, NO, objections, etc.)
4. Include forbidden actions and compliance rules
5. Use {{variable_name}} for dynamic variables
6. Always specify WAIT for response after questions
7. Edge transition conditions must be clear and specific

### CONVERSATION FLOW PATTERNS (use these as templates):
- Greeting → Discovery → Education → Offer → Objection Handling → Close
- Each offer should have objection → downsell → final rebuttal paths
- Payment: Address → Billing → Card → Confirmation
- Always include end_call nodes for graceful exits
- Use extract_dynamic_variables before API function nodes

### GLOBAL PROMPT GUIDELINES:
The global_prompt sets the agent's overall behavior. It should include:
- Role definition (who the agent is)
- Target audience
- Compliance rules (one question at a time, wait for responses, etc.)
- Pricing and offer details
- State tracking requirements
- Forbidden phrases and behaviors
- Senior/accessibility adaptations if needed
`;
