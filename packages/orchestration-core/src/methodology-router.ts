/**
 * 방법론 라우터: 신규 기능은 TDD, 저커버리지 레거시는 DDD로 자동 분기.
 *
 * MoAI-ADK 방법론 근거:
 * - 신규 기능 = TDD (RED → GREEN → REFACTOR)
 * - 커버리지 임계값 미만 레거시 = DDD (ANALYZE → PRESERVE → IMPROVE)
 */

export type Methodology = 'TDD' | 'DDD';

export const TDD_PHASES = ['RED', 'GREEN', 'REFACTOR'] as const;
export const DDD_PHASES = ['ANALYZE', 'PRESERVE', 'IMPROVE'] as const;

/** DDD로 전환되는 기본 커버리지 임계값(%). 이 값 "미만"이면 DDD. */
export const DEFAULT_DDD_COVERAGE_THRESHOLD = 10;

export interface MethodologyInput {
  /** 브랜드 뉴 기능인가. */
  isNewFeature: boolean;
  /** 대상 영역에 기존 코드가 있는가. */
  hasExistingCode?: boolean;
  /** 대상 영역의 기존 테스트 커버리지(%, 0–100). 미상이면 undefined. */
  existingCoverage?: number;
}

export interface MethodologyOptions {
  /** DDD 전환 임계값 override. */
  dddCoverageThreshold?: number;
}

export interface MethodologyDecision {
  methodology: Methodology;
  phases: readonly string[];
  reason: string;
}

/**
 * 입력을 보고 TDD/DDD를 결정한다.
 */
export function chooseMethodology(
  input: MethodologyInput,
  options: MethodologyOptions = {},
): MethodologyDecision {
  const threshold = options.dddCoverageThreshold ?? DEFAULT_DDD_COVERAGE_THRESHOLD;

  // 신규 기능이거나 기존 코드가 없으면 TDD.
  if (input.isNewFeature || !input.hasExistingCode) {
    return {
      methodology: 'TDD',
      phases: TDD_PHASES,
      reason: input.isNewFeature
        ? '신규 기능이므로 테스트 우선(TDD)으로 진행합니다.'
        : '기존 코드가 없으므로 테스트 우선(TDD)으로 진행합니다.',
    };
  }

  // 기존 코드가 있음. 커버리지 미상이면 보수적으로 DDD.
  if (input.existingCoverage === undefined) {
    return {
      methodology: 'DDD',
      phases: DDD_PHASES,
      reason: '기존 코드의 커버리지를 알 수 없어 보수적으로 레거시 안전(DDD)으로 진행합니다.',
    };
  }

  // 커버리지가 임계값 미만이면 DDD, 이상이면 TDD.
  if (input.existingCoverage < threshold) {
    return {
      methodology: 'DDD',
      phases: DDD_PHASES,
      reason: `기존 커버리지 ${input.existingCoverage}%가 임계값 ${threshold}% 미만이라 레거시 안전(DDD)으로 진행합니다.`,
    };
  }

  return {
    methodology: 'TDD',
    phases: TDD_PHASES,
    reason: `기존 커버리지 ${input.existingCoverage}%가 임계값 ${threshold}% 이상이라 테스트 우선(TDD)으로 확장합니다.`,
  };
}
