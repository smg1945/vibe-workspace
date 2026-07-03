/**
 * Claude Agent SDK의 SDKMessage를 백엔드 무관 AgentEvent[]로 변환하는 순수 함수.
 *
 * 순수 함수로 분리해 API 키/네트워크 없이 fixture만으로 완전 테스트 가능하게 한다.
 * 이 함수가 ClaudeAgentSdkBackend의 핵심 로직이다.
 */
import type { SDKMessage } from '@anthropic-ai/claude-agent-sdk';
import type { AgentEvent } from './types.js';

/** 한 SDKMessage가 0개 이상의 정규화 이벤트로 펼쳐질 수 있다(assistant 다중 블록 등). */
export function mapSdkMessage(taskId: string, message: SDKMessage): AgentEvent[] {
  switch (message.type) {
    case 'system': {
      if (message.subtype === 'init') {
        return [
          {
            type: 'started',
            taskId,
            sessionId: message.session_id ?? null,
            model: message.model ?? null,
          },
        ];
      }
      return [];
    }

    case 'assistant': {
      const events: AgentEvent[] = [];
      if (message.error) {
        events.push({ type: 'error', taskId, message: message.error });
      }
      const content = message.message?.content ?? [];
      for (const block of content) {
        if (block.type === 'text') {
          events.push({ type: 'assistant-text', taskId, text: block.text });
        } else if (block.type === 'tool_use') {
          events.push({
            type: 'tool-use',
            taskId,
            tool: block.name,
            toolUseId: block.id ?? null,
          });
        }
      }
      return events;
    }

    case 'result': {
      const ok = message.subtype === 'success';
      return [
        {
          type: 'completed',
          taskId,
          result: {
            ok,
            text: message.subtype === 'success' ? message.result : '',
            numTurns: message.num_turns,
            costUsd: message.total_cost_usd,
            durationMs: message.duration_ms,
            sessionId: message.session_id ?? null,
            errors: message.subtype === 'success' ? [] : message.errors,
          },
        },
      ];
    }

    default:
      return [];
  }
}
