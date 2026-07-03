/**
 * 테스트/개발용 결정적 Fake 백엔드.
 *
 * API 키·네트워크 없이 오케스트레이션 UI(칸반→그리드→리뷰룸) 흐름을
 * 개발하고 테스트할 수 있게 한다.
 */
import type { AgentBackend, AgentEvent, AgentTask } from './types.js';

/** 스크립트 미지정 시 방출하는 기본 시나리오. */
function defaultScript(task: AgentTask): AgentEvent[] {
  return [
    { type: 'started', taskId: task.id, sessionId: 'fake-session', model: 'fake-model' },
    { type: 'assistant-text', taskId: task.id, text: `작업 착수: ${task.prompt}` },
    { type: 'tool-use', taskId: task.id, tool: 'Edit', toolUseId: 'fake-tool-1' },
    {
      type: 'completed',
      taskId: task.id,
      result: {
        ok: true,
        text: '완료(가상)',
        numTurns: 1,
        costUsd: 0,
        durationMs: 42,
        sessionId: 'fake-session',
        errors: [],
      },
    },
  ];
}

export class FakeAgentBackend implements AgentBackend {
  readonly name = 'fake';

  constructor(private readonly script?: (task: AgentTask) => AgentEvent[]) {}

  async *dispatch(task: AgentTask): AsyncIterable<AgentEvent> {
    const events = (this.script ?? defaultScript)(task);
    for (const event of events) {
      yield event;
    }
  }
}
