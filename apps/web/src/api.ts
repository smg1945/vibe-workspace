/** 로컬 서버(apps/server) API 클라이언트. */
import type { AgentEvent, DispatchPlan, MemoryData, Trust5Score } from './types';

export interface CardPayload {
  id: string;
  title: string;
  description: string;
  cwd: string;
  specId: string;
  created?: string;
  isNewFeature?: boolean;
  hasExistingCode?: boolean;
  existingCoverage?: number;
}

export async function fetchHealth(): Promise<{ ok: boolean; backend: string }> {
  const res = await fetch('/api/health');
  return res.json();
}

export async function planCard(payload: CardPayload): Promise<DispatchPlan> {
  const res = await fetch('/api/plan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`plan 실패: ${res.status}`);
  return res.json();
}

export async function scoreQuality(input: {
  coverage?: number;
  lintErrors?: number;
  lintWarnings?: number;
  securityIssues?: number;
  commitConventionOk?: boolean;
}): Promise<Trust5Score> {
  const res = await fetch('/api/quality', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  return res.json();
}

/** 리포에서 실제 커버리지/린트/커밋을 읽어 TRUST 5를 산출한다. */
export async function scanQuality(
  cwd: string,
): Promise<{ inputs: unknown; score: Trust5Score }> {
  const res = await fetch('/api/quality/scan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ cwd }),
  });
  return res.json();
}

export async function fetchMemory(): Promise<MemoryData> {
  const res = await fetch('/api/memory');
  return res.json();
}

export async function addMemoryNote(name: string, content: string): Promise<MemoryData> {
  const res = await fetch('/api/memory', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, content }),
  });
  return res.json();
}

/** 디스패치 NDJSON 스트림을 읽어 이벤트마다 onEvent를 호출한다. */
export async function dispatchCard(
  payload: CardPayload,
  onEvent: (event: AgentEvent) => void,
): Promise<void> {
  const res = await fetch('/api/dispatch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.body) throw new Error('스트림 응답 없음');

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed) onEvent(JSON.parse(trimmed) as AgentEvent);
    }
  }
  const tail = buffer.trim();
  if (tail) onEvent(JSON.parse(tail) as AgentEvent);
}
