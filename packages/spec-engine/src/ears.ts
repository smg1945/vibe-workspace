/**
 * EARS (Easy Approach to Requirements Syntax) 패턴 분류.
 *
 * MoAI-ADK의 `spec-ears-format.md`에서 정의한 5개 요구사항 패턴과
 * 패턴별 테스트 커버리지 타겟을 근거로 한다.
 */

export type EarsPattern =
  | 'Ubiquitous'
  | 'Event-driven'
  | 'State-driven'
  | 'Unwanted'
  | 'Optional';

export interface RequirementClassification {
  /** 감지된 EARS 패턴들. 복합 요구사항은 2개 이상이 될 수 있다. */
  patterns: EarsPattern[];
  /** 패턴별 권장 커버리지 타겟(%) 중 가장 엄격한 값. 패턴이 없으면 0. */
  coverageTarget: number;
}

/** 패턴별 기본 테스트 커버리지 타겟(%). spec-ears-format.md 근거. */
const COVERAGE_TARGET: Record<EarsPattern, number> = {
  'Event-driven': 95,
  'State-driven': 95,
  Ubiquitous: 90,
  Unwanted: 85,
  Optional: 80,
};

/**
 * 요구사항 문장에서 EARS 패턴을 감지한다.
 *
 * 감지 규칙:
 * - `WHEN`      → Event-driven
 * - `WHILE`     → State-driven
 * - `WHERE`     → Optional
 * - `SHALL NOT` → Unwanted
 * - 그 외 평문 `SHALL` → Ubiquitous
 */
export function classifyRequirement(statement: string): RequirementClassification {
  const hasWhen = /\bWHEN\b/i.test(statement);
  const hasWhile = /\bWHILE\b/i.test(statement);
  const hasWhere = /\bWHERE\b/i.test(statement);
  const hasShallNot = /\bSHALL\s+NOT\b/i.test(statement);
  const hasShall = /\bSHALL\b/i.test(statement);

  // 선언 순서가 곧 patterns 배열의 순서가 된다.
  const patterns: EarsPattern[] = [];
  if (hasWhen) patterns.push('Event-driven');
  if (hasWhile) patterns.push('State-driven');
  if (hasWhere) patterns.push('Optional');
  if (hasShallNot) patterns.push('Unwanted');

  // 조건 키워드(WHEN/WHILE/WHERE)도 SHALL NOT도 없이 평문 SHALL만 있으면 Ubiquitous.
  if (hasShall && !hasShallNot && patterns.length === 0) {
    patterns.push('Ubiquitous');
  }

  const coverageTarget = patterns.reduce(
    (max, p) => Math.max(max, COVERAGE_TARGET[p]),
    0,
  );

  return { patterns, coverageTarget };
}
