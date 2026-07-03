import { describe, expect, test } from 'vitest';
import { collectAgent } from '../src/collect.js';
import { FakeAgentBackend } from '../src/fake-backend.js';
import type { AgentEvent, AgentTask } from '../src/types.js';

const task: AgentTask = { id: 'card-1', prompt: '버그 고쳐줘', cwd: '/repo' };

describe('FakeAgentBackend + collectAgent', () => {
  test('기본 스크립트: started→text→tool→completed를 요약으로 수집', async () => {
    const backend = new FakeAgentBackend();
    const summary = await collectAgent(backend.dispatch(task));

    expect(backend.name).toBe('fake');
    expect(summary.taskId).toBe('card-1');
    expect(summary.texts.length).toBeGreaterThanOrEqual(1);
    expect(summary.tools).toContain('Edit');
    expect(summary.result?.ok).toBe(true);
    expect(summary.error).toBeNull();
  });

  test('커스텀 스크립트를 그대로 방출한다', async () => {
    const script = (t: AgentTask): AgentEvent[] => [
      { type: 'started', taskId: t.id, sessionId: 's', model: 'm' },
      { type: 'assistant-text', taskId: t.id, text: 'hi' },
      {
        type: 'completed',
        taskId: t.id,
        result: { ok: true, text: 'done', numTurns: 1, costUsd: 0, durationMs: 10, sessionId: 's', errors: [] },
      },
    ];
    const summary = await collectAgent(new FakeAgentBackend(script).dispatch(task));
    expect(summary.texts).toEqual(['hi']);
    expect(summary.tools).toEqual([]);
    expect(summary.result?.text).toBe('done');
  });

  test('error 이벤트는 요약의 error에 담긴다', async () => {
    const script = (t: AgentTask): AgentEvent[] => [
      { type: 'started', taskId: t.id, sessionId: null, model: null },
      { type: 'error', taskId: t.id, message: 'rate_limit' },
    ];
    const summary = await collectAgent(new FakeAgentBackend(script).dispatch(task));
    expect(summary.error).toBe('rate_limit');
    expect(summary.result).toBeNull();
  });

  test('여러 도구 사용을 순서대로 누적', async () => {
    const script = (t: AgentTask): AgentEvent[] => [
      { type: 'tool-use', taskId: t.id, tool: 'Read', toolUseId: '1' },
      { type: 'tool-use', taskId: t.id, tool: 'Edit', toolUseId: '2' },
    ];
    const summary = await collectAgent(new FakeAgentBackend(script).dispatch(task));
    expect(summary.tools).toEqual(['Read', 'Edit']);
  });
});
