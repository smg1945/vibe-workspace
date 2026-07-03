/**
 * @vibe/orchestration-core — 방법론 라우팅 + SPEC→에이전트 디스패치 파이프라인.
 */
export {
  chooseMethodology,
  TDD_PHASES,
  DDD_PHASES,
  DEFAULT_DDD_COVERAGE_THRESHOLD,
  type Methodology,
  type MethodologyInput,
  type MethodologyOptions,
  type MethodologyDecision,
} from './methodology-router.js';

export {
  buildDispatchPlan,
  runCard,
  type CardInput,
  type DispatchPlan,
  type CardRunResult,
} from './dispatch-pipeline.js';
