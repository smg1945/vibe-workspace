import { describe, expect, test } from 'vitest';
import { classifyRequirement } from '../src/ears.js';

describe('classifyRequirement — EARS 5개 패턴 감지', () => {
  test('Ubiquitous: 평문 SHALL 문장', () => {
    const result = classifyRequirement(
      'The system SHALL register users with email and password validation.',
    );
    expect(result.patterns).toEqual(['Ubiquitous']);
    expect(result.coverageTarget).toBe(90);
  });

  test('Event-driven: WHEN 트리거 문장', () => {
    const result = classifyRequirement(
      'WHEN a user successfully authenticates, the system SHALL generate a JWT token with 1-hour expiry.',
    );
    expect(result.patterns).toEqual(['Event-driven']);
    expect(result.coverageTarget).toBe(95);
  });

  test('State-driven: WHILE 상태 문장', () => {
    const result = classifyRequirement(
      'WHILE a request includes Authorization header, the system SHALL validate JWT token before processing.',
    );
    expect(result.patterns).toEqual(['State-driven']);
    expect(result.coverageTarget).toBe(95);
  });

  test('Unwanted: SHALL NOT 금지 문장', () => {
    const result = classifyRequirement(
      'The system SHALL NOT allow passwords from common password lists (top 10K).',
    );
    expect(result.patterns).toEqual(['Unwanted']);
    expect(result.coverageTarget).toBe(85);
  });

  test('Optional: WHERE ... SHOULD 선택 문장', () => {
    const result = classifyRequirement(
      'WHERE user chooses, the system SHOULD support OAuth2 authentication via Google and GitHub.',
    );
    expect(result.patterns).toEqual(['Optional']);
    expect(result.coverageTarget).toBe(80);
  });

  test('복합 패턴: WHEN + WHILE (Event + State)', () => {
    const result = classifyRequirement(
      'WHEN a user attempts login with MFA enabled, WHILE the MFA verification is pending, the system SHALL send a TOTP code.',
    );
    expect(result.patterns).toEqual(['Event-driven', 'State-driven']);
    // 복합 시 가장 엄격한(높은) 커버리지 타겟을 채택
    expect(result.coverageTarget).toBe(95);
  });

  test('복합 패턴: WHEN + SHALL NOT (Event + Unwanted)', () => {
    const result = classifyRequirement(
      'WHEN the rate limit is exceeded, the system SHALL NOT process further requests.',
    );
    expect(result.patterns).toEqual(['Event-driven', 'Unwanted']);
    expect(result.coverageTarget).toBe(95);
  });

  test('요구사항 modal(SHALL/SHOULD)이 전혀 없으면 패턴 없음', () => {
    const result = classifyRequirement('This is just a descriptive sentence.');
    expect(result.patterns).toEqual([]);
    expect(result.coverageTarget).toBe(0);
  });

  test('키워드는 대소문자 무관하게 인식', () => {
    const result = classifyRequirement(
      'when a user logs in, the system shall issue a session cookie.',
    );
    expect(result.patterns).toEqual(['Event-driven']);
    expect(result.coverageTarget).toBe(95);
  });
});
