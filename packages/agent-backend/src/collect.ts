/**
 * 에이전트 이벤트 스트림을 완주시켜 요약으로 수집하는 유틸.
 */
import type { AgentEvent, AgentResult } from './types.js';

export interface AgentRunSummary {
  taskId: string | null;
  /** 방출된 assistant 텍스트들. */
  texts: string[];
  /** 사용한 도구 이름들(순서대로). */
  tools: string[];
  /** 최종 결과(completed). 미완료/에러 시 null. */
  result: AgentResult | null;
  /** 첫 error 이벤트 메시지. 없으면 null. */
  error: string | null;
}

/** 이벤트 스트림을 끝까지 소비해 요약을 만든다. */
export async function collectAgent(
  events: AsyncIterable<AgentEvent>,
): Promise<AgentRunSummary> {
  const summary: AgentRunSummary = {
    taskId: null,
    texts: [],
    tools: [],
    result: null,
    error: null,
  };

  for await (const event of events) {
    summary.taskId ??= event.taskId;
    switch (event.type) {
      case 'assistant-text':
        summary.texts.push(event.text);
        break;
      case 'tool-use':
        summary.tools.push(event.tool);
        break;
      case 'completed':
        summary.result = event.result;
        break;
      case 'error':
        summary.error ??= event.message;
        break;
      case 'started':
        break;
    }
  }

  return summary;
}
