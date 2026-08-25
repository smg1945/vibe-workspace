import { describe, expect, test } from 'vitest';
import { isConventionalCommit } from '../src/index.js';

describe('isConventionalCommit — Conventional Commits 형식 검사', () => {
  test('type: desc 형식은 true', () => {
    expect(isConventionalCommit('fix: 로그인 버그 수정')).toBe(true);
  });

  test('type(scope): desc 형식은 true', () => {
    expect(isConventionalCommit('feat(auth): add jwt issuance')).toBe(true);
    expect(isConventionalCommit('chore(SPEC-AUTH-001): plan-phase artifacts')).toBe(true);
  });

  test('breaking(!) 표기 허용', () => {
    expect(isConventionalCommit('feat!: drop node 18')).toBe(true);
    expect(isConventionalCommit('refactor(core)!: rename api')).toBe(true);
  });

  test('콜론/설명 없으면 false', () => {
    expect(isConventionalCommit('feat add jwt')).toBe(false);
    expect(isConventionalCommit('random commit message')).toBe(false);
  });

  test('허용되지 않은 type은 false', () => {
    expect(isConventionalCommit('update: something')).toBe(false);
  });

  test('빈 설명은 false', () => {
    expect(isConventionalCommit('fix: ')).toBe(false);
  });

  test('앞뒤 공백은 무시', () => {
    expect(isConventionalCommit('  feat: x  ')).toBe(true);
  });
});
