/**
 * 백엔드 무관 에이전트 디스패치 타입.
 *
 * Claude Agent SDK, (로드맵) Codex, 로컬 모델 등 어떤 백엔드든
 * 이 정규화된 인터페이스 뒤에 두어 벤더 락인을 피한다.
 */

/** 에이전트 권한 모드 (Claude Agent SDK PermissionMode와 정렬). */
export type PermissionMode =
  | 'default'
  | 'acceptEdits'
  | 'plan'
  | 'bypassPermissions';

/** 디스패치할 단일 작업. 보통 칸반 카드 1장 = 작업 1개. */
export interface AgentTask {
  /** 디스패치 식별자 (예: 카드 id). 이벤트에 그대로 실려 나온다. */
  id: string;
  /** 에이전트에게 줄 지시(보통 SPEC에서 파생). */
  prompt: string;
  /** 작업 디렉터리(로컬 리포). */
  cwd: string;
  /** 허용 도구 화이트리스트. */
  allowedTools?: string[];
  /** 권한 모드. 미지정 시 백엔드 기본값. */
  permissionMode?: PermissionMode;
  /** 모델 id. 미지정 시 백엔드 기본값. */
  model?: string;
}

/** 에이전트 실행의 최종 결과. */
export interface AgentResult {
  /** 성공 여부. */
  ok: boolean;
  /** 최종 결과 텍스트(성공 시). */
  text: string;
  /** 대화 턴 수. */
  numTurns: number;
  /** 누적 비용(USD). */
  costUsd: number;
  /** 총 소요 시간(ms). */
  durationMs: number;
  /** 세션 id. */
  sessionId: string | null;
  /** 실패 시 오류 메시지들. */
  errors: string[];
}

/** 백엔드 종류와 무관하게 정규화된 스트리밍 이벤트. */
export type AgentEvent =
  | { type: 'started'; taskId: string; sessionId: string | null; model: string | null }
  | { type: 'assistant-text'; taskId: string; text: string }
  | { type: 'tool-use'; taskId: string; tool: string; toolUseId: string | null }
  | { type: 'completed'; taskId: string; result: AgentResult }
  | { type: 'error'; taskId: string; message: string };

/** 교체 가능한 에이전트 백엔드. */
export interface AgentBackend {
  /** 백엔드 식별용 이름 (예: 'claude-agent-sdk', 'fake'). */
  readonly name: string;
  /** 작업을 디스패치하고 정규화 이벤트를 스트리밍한다. */
  dispatch(task: AgentTask): AsyncIterable<AgentEvent>;
}
