/** 서버 API가 반환하는 JSON 형태(브라우저 전용 로컬 타입). */

export interface MethodologyDecision {
  methodology: 'TDD' | 'DDD';
  phases: string[];
  reason: string;
}

export interface DispatchPlan {
  specMarkdown: string;
  methodology: MethodologyDecision;
  task: { id: string; prompt: string; cwd: string };
}

export type AgentEvent =
  | { type: 'started'; taskId: string; sessionId: string | null; model: string | null }
  | { type: 'assistant-text'; taskId: string; text: string }
  | { type: 'tool-use'; taskId: string; tool: string; toolUseId: string | null }
  | {
      type: 'completed';
      taskId: string;
      result: {
        ok: boolean;
        text: string;
        numTurns: number;
        costUsd: number;
        durationMs: number;
        sessionId: string | null;
        errors: string[];
      };
    }
  | { type: 'error'; taskId: string; message: string };

export type BadgeStatus = 'pass' | 'warn' | 'fail' | 'unknown';

export interface Trust5Badge {
  key: string;
  label: string;
  status: BadgeStatus;
  detail: string;
}

export interface Trust5Score {
  badges: Trust5Badge[];
  passed: number;
  total: number;
  overall: 'pass' | 'warn' | 'fail';
}

export interface MemoryNode {
  name: string;
  title: string;
  exists: boolean;
  degree: number;
}

export interface MemoryEdge {
  from: string;
  to: string;
}

export interface MemoryData {
  dir: string;
  notes: { name: string; title: string; links: string[] }[];
  graph: { nodes: MemoryNode[]; edges: MemoryEdge[] };
}

export type CardStatus = 'draft' | 'planned' | 'running' | 'done' | 'error';

export interface Card {
  id: string;
  title: string;
  description: string;
  specId: string;
  cwd: string;
  coverage?: number;
  isNewFeature: boolean;
  status: CardStatus;
  plan?: DispatchPlan;
  events: AgentEvent[];
  trust5?: Trust5Score;
}
