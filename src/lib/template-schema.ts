// Retell.AI Agent JSON Schema — based on verified production agents
// Reference: Retell_AI_JSON_Format_Guide.md

export const RETELL_AGENT_SCHEMA = `
## RETELL.AI AGENT JSON — STRICT FORMAT SPECIFICATION

You MUST output a complete, valid JSON object matching these EXACT specifications. This JSON is imported directly into Retell.AI. ANY deviation causes import failure.

---

### TWO AGENT TYPES (never mix them)

Retell.AI has two incompatible agent architectures:

1. **Retell LLM Agent** (\`response_engine.type = "retell-llm"\`)
   - Single prompt, AI decides the flow
   - Uses \`retellLlmData\` object, \`conversationFlow\` MUST be \`null\`
   - Good for: flexible conversations, appointment setting, general support

2. **Conversation Flow Agent** (\`response_engine.type = "conversation-flow"\`)
   - Node-based state machine, you define every step
   - Uses \`conversationFlow\` object, \`retellLlmData\` MUST be \`null\`
   - Good for: sales orders, payment processing, compliance-heavy scripts

**CRITICAL: If one data object is used, the other MUST be \`null\`. Never omit it — set it to \`null\`.**

---

### CHOOSING AGENT TYPE

- If the client documents describe a simple, flexible conversation (appointment setting, lead qualification, general Q&A) → use **Retell LLM Agent**
- If the client documents describe multi-step workflows with data capture, payment processing, webhook calls, conditional branching → use **Conversation Flow Agent**
- When in doubt and the script is detailed with specific steps → use **Conversation Flow Agent**

---

### RETELL LLM AGENT — COMPLETE STRUCTURE

\`\`\`json
{
  "agent_id": "",
  "channel": "voice",
  "last_modification_timestamp": <13_DIGIT_MS_TIMESTAMP>,
  "agent_name": "<AGENT_NAME>",
  "response_engine": {
    "type": "retell-llm",
    "llm_id": "<llm_24HEX>",
    "version": 0
  },
  "language": "en-US",
  "opt_out_sensitive_data_storage": false,
  "data_storage_setting": "everything",
  "opt_in_signed_url": false,
  "end_call_after_silence_ms": 40000,
  "version": 0,
  "is_published": false,
  "version_title": "",
  "post_call_analysis_model": "gpt-4o-mini",
  "pii_config": { "mode": "post_call", "categories": [] },
  "voice_id": "<VOICE_ID>",
  "voice_model": "eleven_turbo_v2",
  "voice_temperature": 0.4,
  "voice_speed": 1,
  "volume": 1,
  "enable_backchannel": true,
  "backchannel_frequency": 0.4,
  "backchannel_words": ["uh-huh", "mhm", "yeah"],
  "max_call_duration_ms": 3600000,
  "interruption_sensitivity": 1,
  "ambient_sound": "call-center",
  "ambient_sound_volume": 0.5,
  "responsiveness": 0.8,
  "normalize_for_speech": true,
  "allow_user_dtmf": true,
  "user_dtmf_options": {},
  "retellLlmData": {
    "llm_id": "<MUST_MATCH_response_engine.llm_id>",
    "version": 0,
    "model": "gpt-4.1",
    "model_temperature": 0.44,
    "tool_call_strict_mode": false,
    "general_prompt": "<COMPLETE_AGENT_INSTRUCTIONS>",
    "begin_message": "<OPENING_GREETING>",
    "states": [],
    "start_speaker": "agent",
    "knowledge_base_ids": [],
    "last_modification_timestamp": <SAME_AS_ROOT_TIMESTAMP>,
    "is_published": false
  },
  "conversationFlow": null,
  "llmURL": null
}
\`\`\`

**Key Rules for Retell LLM:**
- \`retellLlmData.llm_id\` MUST exactly match \`response_engine.llm_id\`
- \`retellLlmData.version\` MUST match root \`version\`
- \`conversationFlow\` MUST be \`null\`
- \`llmURL\` MUST be \`null\`
- Generate llm_id as: "llm_" + 24 random hex chars

---

### CONVERSATION FLOW AGENT — COMPLETE STRUCTURE

\`\`\`json
{
  "agent_id": "",
  "channel": "voice",
  "last_modification_timestamp": <13_DIGIT_MS_TIMESTAMP>,
  "agent_name": "<AGENT_NAME>",
  "response_engine": {
    "type": "conversation-flow",
    "version": 0,
    "conversation_flow_id": "<conversation_flow_12HEX>"
  },
  "language": "en-US",
  "opt_out_sensitive_data_storage": false,
  "data_storage_setting": "everything",
  "opt_in_signed_url": false,
  "end_call_after_silence_ms": 62000,
  "version": 0,
  "is_published": false,
  "version_title": "",
  "post_call_analysis_model": "gpt-4o-mini",
  "voice_id": "<VOICE_ID>",
  "enable_backchannel": false,
  "max_call_duration_ms": 3600000,
  "interruption_sensitivity": 1,
  "normalize_for_speech": true,
  "stt_mode": "accurate",
  "allow_user_dtmf": true,
  "user_dtmf_options": {},
  "denoising_mode": "noise-and-background-speech-cancellation",
  "retellLlmData": null,
  "conversationFlow": {
    "conversation_flow_id": "<MUST_MATCH_response_engine.conversation_flow_id>",
    "version": 0,
    "global_prompt": "<GLOBAL_INSTRUCTIONS_FOR_ALL_NODES>",
    "nodes": [ ... ],
    "start_node_id": "<MUST_MATCH_FIRST_NODE_ID>",
    "start_speaker": "agent",
    "tools": [],
    "model_choice": {
      "type": "cascading",
      "model": "gpt-4.1",
      "high_priority": false
    },
    "knowledge_base_ids": [],
    "begin_tag_display_position": { "x": -438.0, "y": 6160.0 },
    "is_published": false
  },
  "llmURL": null
}
\`\`\`

**Key Rules for Conversation Flow:**
- \`conversationFlow.conversation_flow_id\` MUST exactly match \`response_engine.conversation_flow_id\`
- \`conversationFlow.version\` MUST match root \`version\`
- \`conversationFlow.start_node_id\` MUST exactly match one node's \`id\` in the nodes array
- \`retellLlmData\` MUST be \`null\`
- \`llmURL\` MUST be \`null\`
- Generate conversation_flow_id as: "conversation_flow_" + 12 random hex chars

---

### NODE TYPES (Conversation Flow Only)

#### 1. CONVERSATION NODE
\`\`\`json
{
  "id": "node-<13_DIGIT_TIMESTAMP>",
  "type": "conversation",
  "name": "STEP N: Description",
  "instruction": {
    "type": "prompt",
    "text": "<DETAILED_AGENT_INSTRUCTIONS>"
  },
  "edges": [
    {
      "destination_node_id": "<EXISTING_NODE_ID>",
      "id": "edge-<13_DIGIT_TIMESTAMP>",
      "transition_condition": {
        "type": "prompt",
        "prompt": "<CONDITION_DESCRIPTION>"
      }
    }
  ],
  "knowledge_base_ids": [],
  "display_position": { "x": 0.0, "y": 0.0 }
}
\`\`\`

- \`instruction.type\`: "prompt" (AI interprets) or "static_text" (reads verbatim)
- The START NODE (matching start_node_id) MUST include \`"start_speaker": "agent"\`
- Only the start node gets start_speaker — no other nodes

#### 2. EXTRACT DYNAMIC VARIABLES NODE
\`\`\`json
{
  "id": "node-<13_DIGIT_TIMESTAMP>",
  "type": "extract_dynamic_variables",
  "name": "Extract - <Context>",
  "variables": [
    {
      "name": "variableName",
      "description": "What to extract from conversation",
      "type": "string",
      "choices": []
    }
  ],
  "edges": [
    {
      "destination_node_id": "<NEXT_NODE_ID>",
      "id": "edge-<TIMESTAMP>",
      "transition_condition": {
        "type": "prompt",
        "prompt": "Capture variables. Do not wait"
      }
    }
  ],
  "finetune_transition_examples": [],
  "display_position": { "x": 0.0, "y": 0.0 }
}
\`\`\`

- Variable types: "string", "number", "boolean", "enum"
- Use camelCase for variable names
- Edge prompt is always "Capture variables. Do not wait"

#### 3. FUNCTION / WEBHOOK NODE
\`\`\`json
{
  "id": "node-<13_DIGIT_TIMESTAMP>",
  "type": "function",
  "name": "API Call Description",
  "tool_id": "<MUST_MATCH_A_TOOL_IN_tools_ARRAY>",
  "tool_type": "local",
  "speak_during_execution": false,
  "wait_for_result": true,
  "edges": [
    {
      "destination_node_id": "<SUCCESS_NODE>",
      "id": "edge-<TIMESTAMP>",
      "transition_condition": {
        "type": "equation",
        "equations": [{ "left": "{{statusCode}}", "operator": "==", "right": "200" }],
        "operator": "||"
      }
    },
    {
      "destination_node_id": "<FAILURE_NODE>",
      "id": "edge-<TIMESTAMP>",
      "transition_condition": {
        "type": "equation",
        "equations": [{ "left": "{{statusCode}}", "operator": "!=", "right": "200" }],
        "operator": "||"
      }
    }
  ],
  "display_position": { "x": 0.0, "y": 0.0 }
}
\`\`\`

- MUST have both success AND failure edges
- tool_id MUST match a tool in conversationFlow.tools array

#### 4. END NODE — NO EDGES
\`\`\`json
{
  "id": "node-<13_DIGIT_TIMESTAMP>",
  "type": "end",
  "name": "End Call",
  "instruction": { "type": "prompt", "text": "Politely end the call" },
  "global_node_setting": {},
  "display_position": { "x": 0.0, "y": 0.0 }
}
\`\`\`

- End nodes MUST NOT have an "edges" field. Do not include edges on end nodes.

#### 5. TRANSFER CALL NODE — SINGULAR "edge" (not "edges")
\`\`\`json
{
  "id": "node-<13_DIGIT_TIMESTAMP>",
  "type": "transfer_call",
  "name": "Transfer Call",
  "transfer_option": { "type": "cold_transfer", "show_transferee_as_caller": true },
  "transfer_destination": { "type": "predefined", "number": "+1XXXXXXXXXX" },
  "custom_sip_headers": {},
  "instruction": { "type": "prompt", "text": "Transferring your call now." },
  "edge": {
    "id": "edge-<TIMESTAMP>",
    "transition_condition": { "type": "prompt", "prompt": "Transfer failed" }
  },
  "display_position": { "x": 0.0, "y": 0.0 }
}
\`\`\`

- Transfer nodes use \`edge\` (singular OBJECT), NOT \`edges\` (array)

---

### TOOL / WEBHOOK DEFINITIONS (in conversationFlow.tools array)

\`\`\`json
{
  "tool_id": "tool-<13_DIGIT_TIMESTAMP>",
  "name": "API Call Name",
  "type": "custom",
  "method": "POST",
  "url": "https://api.example.com/endpoint",
  "parameter_type": "json",
  "parameters": {
    "type": "object",
    "properties": {
      "data": { "type": "string", "description": "{{variableName}}" }
    }
  },
  "response_variables": { "statusCode": "statusCode" },
  "headers": {},
  "query_params": {},
  "args_at_root": false,
  "timeout_ms": 120000,
  "description": "What this API call does"
}
\`\`\`

---

### ID GENERATION RULES

| Type | Format | Example |
|---|---|---|
| Node ID | node-{13-digit-timestamp} | node-1756142465589 |
| Start Node | start-node-{13-digit-timestamp} | start-node-1752813556671 |
| Edge ID | edge-{13-digit-timestamp} | edge-1756142465590 |
| Tool ID | tool-{13-digit-timestamp} | tool-1754480311830 |
| LLM ID | llm_{24-hex-chars} | llm_c3133d817c37ed8be2b42fc23480 |
| Flow ID | conversation_flow_{12-hex-chars} | conversation_flow_8f4148b339b7 |

Use incrementing timestamps to ensure uniqueness. Every ID in the entire JSON must be unique.

---

### VARIABLE INTERPOLATION

Use \`{{variableName}}\` syntax in node instructions, edge conditions, tool parameters, and global_prompt.

System variables: \`{{user_number}}\`, \`{{current_date}}\`, \`{{current_time}}\`

---

### PRE-OUTPUT VALIDATION CHECKLIST

1. agent_id is "" (empty string)
2. version is 0
3. is_published is false (at ALL levels — root, data object)
4. response_engine.version matches root version (0)
5. If retell-llm: retellLlmData is object AND conversationFlow is null
6. If conversation-flow: conversationFlow is object AND retellLlmData is null
7. llmURL is null
8. For Retell LLM: retellLlmData.llm_id matches response_engine.llm_id
9. For Conversation Flow: conversationFlow.conversation_flow_id matches response_engine.conversation_flow_id
10. start_node_id matches an actual node id in the nodes array
11. Start node has start_speaker: "agent"
12. All edge destination_node_ids point to existing node ids
13. End nodes have NO edges field
14. Transfer nodes use edge (singular object), not edges (array)
15. All node/edge/tool IDs are unique
16. Valid JSON — no trailing commas, no comments, straight quotes only
`;
