import { describe, expect, test } from 'vitest';
import type { SDKMessage } from '@anthropic-ai/claude-agent-sdk';
import { mapSdkMessage } from '../src/map-sdk-message.js';

const TASK = 'card-1';

/** 테스트 fixture는 매퍼가 읽는 필드만 채우고 SDKMessage로 캐스팅한다. */
function msg(partial: unknown): SDKMessage {
  return partial as SDKMessage;
}

describe('mapSdkMessage — SDKMessage → 정규화 AgentEvent[]', () => {
  test('system/init → started (sessionId, model)', () => {
    const events = mapSdkMessage(
      TASK,
      msg({ type: 'system', subtype: 'init', session_id: 'sess-1', model: 'claude-opus-4-8' }),
    );
    expect(events).toEqual([
      { type: 'started', taskId: TASK, sessionId: 'sess-1', model: 'claude-opus-4-8' },
    ]);
  });

  test('assistant 텍스트 블록 → assistant-text', () => {
    const events = mapSdkMessage(
      TASK,
      msg({
        type: 'assistant',
        message: { content: [{ type: 'text', text: '작업 시작합니다' }] },
      }),
    );
    expect(events).toEqual([
      { type: 'assistant-text', taskId: TASK, text: '작업 시작합니다' },
    ]);
  });

  test('assistant tool_use 블록 → tool-use', () => {
    const events = mapSdkMessage(
      TASK,
      msg({
        type: 'assistant',
        message: { content: [{ type: 'tool_use', id: 'tu-1', name: 'Edit', input: {} }] },
      }),
    );
    expect(events).toEqual([
      { type: 'tool-use', taskId: TASK, tool: 'Edit', toolUseId: 'tu-1' },
    ]);
  });

  test('assistant 다중 블록(텍스트+도구) → 순서대로 여러 이벤트', () => {
    const events = mapSdkMessage(
      TASK,
      msg({
        type: 'assistant',
        message: {
          content: [
            { type: 'text', text: '먼저 파일을 읽을게요' },
            { type: 'tool_use', id: 'tu-2', name: 'Read', input: {} },
          ],
        },
      }),
    );
    expect(events).toHaveLength(2);
    expect(events[0]).toEqual({ type: 'assistant-text', taskId: TASK, text: '먼저 파일을 읽을게요' });
    expect(events[1]).toEqual({ type: 'tool-use', taskId: TASK, tool: 'Read', toolUseId: 'tu-2' });
  });

  test('result success → completed (ok=true, 결과/비용/턴)', () => {
    const events = mapSdkMessage(
      TASK,
      msg({
        type: 'result',
        subtype: 'success',
        is_error: false,
        result: '버그를 고쳤습니다',
        num_turns: 3,
        total_cost_usd: 0.12,
        duration_ms: 4500,
        session_id: 'sess-1',
      }),
    );
    expect(events).toEqual([
      {
        type: 'completed',
        taskId: TASK,
        result: {
          ok: true,
          text: '버그를 고쳤습니다',
          numTurns: 3,
          costUsd: 0.12,
          durationMs: 4500,
          sessionId: 'sess-1',
          errors: [],
        },
      },
    ]);
  });

  test('result error → completed (ok=false, errors 채움)', () => {
    const events = mapSdkMessage(
      TASK,
      msg({
        type: 'result',
        subtype: 'error_max_turns',
        is_error: true,
        num_turns: 10,
        total_cost_usd: 0.5,
        duration_ms: 9000,
        session_id: 'sess-2',
        errors: ['최대 턴 초과'],
      }),
    );
    expect(events[0]).toMatchObject({
      type: 'completed',
      taskId: TASK,
      result: { ok: false, text: '', numTurns: 10, errors: ['최대 턴 초과'], sessionId: 'sess-2' },
    });
  });

  test('assistant error 필드 → error 이벤트', () => {
    const events = mapSdkMessage(
      TASK,
      msg({ type: 'assistant', error: 'rate_limit', message: { content: [] } }),
    );
    expect(events).toEqual([
      { type: 'error', taskId: TASK, message: 'rate_limit' },
    ]);
  });

  test('무시하는 메시지 타입(user 등)은 빈 배열', () => {
    expect(mapSdkMessage(TASK, msg({ type: 'user', message: { content: [] } }))).toEqual([]);
    expect(mapSdkMessage(TASK, msg({ type: 'stream_event' }))).toEqual([]);
  });
});
