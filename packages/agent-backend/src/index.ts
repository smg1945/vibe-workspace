/**
 * @vibe/agent-backend — 백엔드 무관 에이전트 디스패치 계층.
 */
export type {
  AgentBackend,
  AgentTask,
  AgentEvent,
  AgentResult,
  PermissionMode,
} from './types.js';

export { mapSdkMessage } from './map-sdk-message.js';
export { collectAgent, type AgentRunSummary } from './collect.js';
export { FakeAgentBackend } from './fake-backend.js';
export { ClaudeAgentSdkBackend } from './claude-agent-sdk-backend.js';
