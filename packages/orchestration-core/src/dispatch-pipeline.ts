/**
 * SPEC → 에이전트 디스패치 파이프라인 (첫 수직 슬라이스).
 *
 * 칸반 카드 1장 →
 *   ① SPEC 초안 생성(EARS)  →
 *   ② 방법론 라우팅(TDD/DDD) →
 *   ③ 에이전트 프롬프트 합성 →
 *   ④ 백엔드 디스패치 + 요약
 *
 * buildDispatchPlan은 순수 함수(테스트 용이). runCard가 실제 디스패치를 수행한다.
 */
import { renderSpecTemplate, classifyRequirement } from '@vibe/spec-engine';
import {
  collectAgent,
  type AgentBackend,
  type AgentTask,
  type AgentRunSummary,
  type PermissionMode,
} from '@vibe/agent-backend';
import {
  chooseMethodology,
  type MethodologyDecision,
  type MethodologyOptions,
} from './methodology-router.js';

/** 칸반 카드 입력. */
export interface CardInput {
  /** 카드/디스패치 id. */
  id: string;
  title: string;
  /** 기능 설명. EARS 문장이면 그대로, 아니면 자동 정규화된다. */
  description: string;
  /** 작업 디렉터리(로컬 리포). */
  cwd: string;

  /** SPEC 식별자 (SPEC-{DOMAIN}-{NUM}). */
  specId: string;
  author?: string;
  created?: string;
  module?: string;
  tags?: string;

  /** 방법론 신호. */
  isNewFeature?: boolean;
  hasExistingCode?: boolean;
  existingCoverage?: number;

  /** 에이전트 옵션. */
  allowedTools?: string[];
  permissionMode?: PermissionMode;
  model?: string;
}

export interface DispatchPlan {
  specMarkdown: string;
  methodology: MethodologyDecision;
  task: AgentTask;
}

export interface CardRunResult {
  plan: DispatchPlan;
  summary: AgentRunSummary;
}

const DEFAULT_TOOLS = ['Read', 'Edit', 'Write', 'Glob', 'Grep', 'Bash'];

const METHODOLOGY_GUIDE: Record<string, string> = {
  TDD: '실패하는 테스트를 먼저 작성(RED) → 통과할 최소 코드(GREEN) → 리팩터(REFACTOR). 각 테스트가 실패하는 것을 먼저 확인하세요.',
  DDD: '기존 동작을 분석(ANALYZE) → 캐릭터라이제이션 테스트로 보존(PRESERVE) → 안전하게 개선(IMPROVE). 기존 동작을 깨지 마세요.',
};

/** 설명을 EARS 문장으로 정규화한다(패턴 미검출 시 Ubiquitous로 감싼다). */
function toEarsStatement(text: string): string {
  const trimmed = text.trim();
  if (classifyRequirement(trimmed).patterns.length > 0) return trimmed;
  const body = trimmed.replace(/\.$/, '');
  return `The system SHALL ${body}.`;
}

/** 카드에서 SPEC 마크다운·방법론·에이전트 태스크를 만든다(순수). */
export function buildDispatchPlan(
  card: CardInput,
  options: MethodologyOptions = {},
): DispatchPlan {
  const specMarkdown = renderSpecTemplate({
    id: card.specId,
    title: card.title,
    author: card.author,
    created: card.created,
    module: card.module,
    tags: card.tags,
    requirements: [
      {
        title: card.title,
        statement: toEarsStatement(card.description),
      },
    ],
  });

  const methodology = chooseMethodology(
    {
      isNewFeature: card.isNewFeature ?? !card.hasExistingCode,
      hasExistingCode: card.hasExistingCode,
      existingCoverage: card.existingCoverage,
    },
    options,
  );

  const prompt = composePrompt(card, specMarkdown, methodology);

  const task: AgentTask = {
    id: card.id,
    prompt,
    cwd: card.cwd,
    allowedTools: card.allowedTools ?? DEFAULT_TOOLS,
    permissionMode: card.permissionMode ?? 'acceptEdits',
    model: card.model,
  };

  return { specMarkdown, methodology, task };
}

function composePrompt(
  card: CardInput,
  specMarkdown: string,
  methodology: MethodologyDecision,
): string {
  const guide = METHODOLOGY_GUIDE[methodology.methodology] ?? '';
  return [
    `당신은 리포지토리(${card.cwd})에서 ${card.specId}을(를) 구현합니다.`,
    '',
    `방법론: ${methodology.methodology} (${methodology.phases.join(' → ')}).`,
    methodology.reason,
    guide,
    '',
    '=== SPEC ===',
    specMarkdown.trim(),
    '=== END SPEC ===',
    '',
    '위 요구사항을 구현하고, 마치기 전에 모든 테스트가 통과하는지 확인하세요.',
  ].join('\n');
}

/** 카드를 실제로 디스패치하고 요약을 반환한다. */
export async function runCard(
  backend: AgentBackend,
  card: CardInput,
  options: MethodologyOptions = {},
): Promise<CardRunResult> {
  const plan = buildDispatchPlan(card, options);
  const summary = await collectAgent(backend.dispatch(plan.task));
  return { plan, summary };
}
