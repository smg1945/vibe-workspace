/**
 * Claude Agent SDK 백엔드 어댑터.
 *
 * `@anthropic-ai/claude-agent-sdk`의 query()를 래핑해 로컬 리포에서
 * 에이전트를 구동하고, SDKMessage 스트림을 정규화 AgentEvent로 변환한다.
 * 핵심 변환 로직은 순수 함수 mapSdkMessage에 있어 별도 테스트된다.
 */
import { query } from '@anthropic-ai/claude-agent-sdk';
import { mapSdkMessage } from './map-sdk-message.js';
import type { AgentBackend, AgentEvent, AgentTask } from './types.js';

export class ClaudeAgentSdkBackend implements AgentBackend {
  readonly name = 'claude-agent-sdk';

  async *dispatch(task: AgentTask): AsyncIterable<AgentEvent> {
    let stream;
    try {
      stream = query({
        prompt: task.prompt,
        options: {
          cwd: task.cwd,
          allowedTools: task.allowedTools,
          permissionMode: task.permissionMode,
          model: task.model,
        },
      });
    } catch (error) {
      yield { type: 'error', taskId: task.id, message: errorMessage(error) };
      return;
    }

    try {
      for await (const message of stream) {
        for (const event of mapSdkMessage(task.id, message)) {
          yield event;
        }
      }
    } catch (error) {
      yield { type: 'error', taskId: task.id, message: errorMessage(error) };
    }
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
