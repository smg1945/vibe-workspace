import { describe, expect, test } from 'vitest';
import {
  chooseMethodology,
  DDD_PHASES,
  TDD_PHASES,
  DEFAULT_DDD_COVERAGE_THRESHOLD,
} from '../src/methodology-router.js';

describe('chooseMethodology — 신규=TDD, 저커버리지 레거시=DDD', () => {
  test('신규 기능은 TDD (RED-GREEN-REFACTOR)', () => {
    const decision = chooseMethodology({ isNewFeature: true });
    expect(decision.methodology).toBe('TDD');
    expect(decision.phases).toEqual(TDD_PHASES);
  });

  test('기존 코드가 없으면(hasExistingCode=false) TDD', () => {
    const decision = chooseMethodology({ isNewFeature: false, hasExistingCode: false });
    expect(decision.methodology).toBe('TDD');
  });

  test('기존 코드 + 커버리지 10% 미만 → DDD (ANALYZE-PRESERVE-IMPROVE)', () => {
    const decision = chooseMethodology({
      isNewFeature: false,
      hasExistingCode: true,
      existingCoverage: 5,
    });
    expect(decision.methodology).toBe('DDD');
    expect(decision.phases).toEqual(DDD_PHASES);
  });

  test('기존 코드 + 커버리지 임계값 이상 → TDD (안전하게 확장)', () => {
    const decision = chooseMethodology({
      isNewFeature: false,
      hasExistingCode: true,
      existingCoverage: 40,
    });
    expect(decision.methodology).toBe('TDD');
  });

  test('임계값 정확히 경계(10%)는 DDD 아님 (미만만 DDD)', () => {
    const decision = chooseMethodology({
      isNewFeature: false,
      hasExistingCode: true,
      existingCoverage: DEFAULT_DDD_COVERAGE_THRESHOLD,
    });
    expect(decision.methodology).toBe('TDD');
  });

  test('기존 코드인데 커버리지 미상이면 보수적으로 DDD', () => {
    const decision = chooseMethodology({ isNewFeature: false, hasExistingCode: true });
    expect(decision.methodology).toBe('DDD');
  });

  test('임계값을 조정할 수 있다', () => {
    const decision = chooseMethodology(
      { isNewFeature: false, hasExistingCode: true, existingCoverage: 30 },
      { dddCoverageThreshold: 50 },
    );
    expect(decision.methodology).toBe('DDD'); // 30 < 50
  });

  test('결정에는 사람이 읽는 reason이 포함된다', () => {
    const decision = chooseMethodology({ isNewFeature: true });
    expect(decision.reason.length).toBeGreaterThan(0);
  });
});
