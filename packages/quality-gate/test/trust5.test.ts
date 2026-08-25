import { describe, expect, test } from 'vitest';
import { scoreTrust5, parseCoverageSummary, summarizeEslint } from '../src/index.js';

describe('scoreTrust5 — TRUST 5 라이트 배지', () => {
  test('배지 5개(T·R·U·S·T)를 항상 반환', () => {
    const score = scoreTrust5({});
    expect(score.total).toBe(5);
    expect(score.badges.map((b) => b.key)).toEqual([
      'tested',
      'readable',
      'unified',
      'secured',
      'trackable',
    ]);
  });

  test('커버리지 미상 시 tested는 unknown', () => {
    const score = scoreTrust5({});
    expect(score.badges[0]?.status).toBe('unknown');
  });

  test('커버리지 85% 이상 → tested pass', () => {
    expect(scoreTrust5({ coverage: 90 }).badges[0]?.status).toBe('pass');
  });

  test('커버리지 70~85% → tested warn, 70 미만 → fail', () => {
    expect(scoreTrust5({ coverage: 75 }).badges[0]?.status).toBe('warn');
    expect(scoreTrust5({ coverage: 40 }).badges[0]?.status).toBe('fail');
  });

  test('임계값 override 가능', () => {
    expect(scoreTrust5({ coverage: 60, coverageThreshold: 50 }).badges[0]?.status).toBe('pass');
  });

  test('lint 에러 0 → readable pass, 있으면 fail', () => {
    expect(scoreTrust5({ lintErrors: 0 }).badges[1]?.status).toBe('pass');
    expect(scoreTrust5({ lintErrors: 3 }).badges[1]?.status).toBe('fail');
  });

  test('lint 경고 0 → unified pass, 있으면 warn', () => {
    expect(scoreTrust5({ lintWarnings: 0 }).badges[2]?.status).toBe('pass');
    expect(scoreTrust5({ lintWarnings: 2 }).badges[2]?.status).toBe('warn');
  });

  test('보안 이슈 0 → secured pass, 있으면 fail', () => {
    expect(scoreTrust5({ securityIssues: 0 }).badges[3]?.status).toBe('pass');
    expect(scoreTrust5({ securityIssues: 1 }).badges[3]?.status).toBe('fail');
  });

  test('커밋 컨벤션 준수 → trackable pass/미준수 fail', () => {
    expect(scoreTrust5({ commitConventionOk: true }).badges[4]?.status).toBe('pass');
    expect(scoreTrust5({ commitConventionOk: false }).badges[4]?.status).toBe('fail');
  });

  test('overall: fail 있으면 fail, warn 있으면 warn, 전부 pass면 pass', () => {
    expect(scoreTrust5({ coverage: 90, lintErrors: 0, lintWarnings: 0, securityIssues: 0, commitConventionOk: true }).overall).toBe('pass');
    expect(scoreTrust5({ coverage: 75 }).overall).toBe('warn');
    expect(scoreTrust5({ lintErrors: 5 }).overall).toBe('fail');
  });

  test('passed 카운트는 pass 배지 수', () => {
    const score = scoreTrust5({ coverage: 90, lintErrors: 0 });
    expect(score.passed).toBe(2);
  });
});

describe('parseCoverageSummary — Istanbul coverage-summary.json', () => {
  test('total.lines.pct를 커버리지로 추출', () => {
    const json = { total: { lines: { pct: 87.5 }, statements: { pct: 80 } } };
    expect(parseCoverageSummary(json)).toBe(87.5);
  });

  test('형식이 아니면 undefined', () => {
    expect(parseCoverageSummary({})).toBeUndefined();
    expect(parseCoverageSummary(null)).toBeUndefined();
  });
});

describe('summarizeEslint — ESLint JSON 결과 집계', () => {
  test('파일별 errorCount/warningCount를 합산', () => {
    const results = [
      { errorCount: 2, warningCount: 1 },
      { errorCount: 0, warningCount: 3 },
    ];
    expect(summarizeEslint(results)).toEqual({ errors: 2, warnings: 4 });
  });

  test('빈 배열이면 0/0', () => {
    expect(summarizeEslint([])).toEqual({ errors: 0, warnings: 0 });
  });
});
