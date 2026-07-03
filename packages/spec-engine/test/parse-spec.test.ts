import { describe, expect, test } from 'vitest';
import { parseSpec } from '../src/parse-spec.js';

const SPEC = `---
id: SPEC-AUTH-001
title: "OAuth2 Authentication"
version: "0.1.0"
status: draft
created: 2026-05-16
updated: 2026-05-16
author: Author Name
priority: P1
phase: "v3.0.0"
module: "internal/auth"
lifecycle: spec-anchored
tags: "auth, oauth2, security"
---

# OAuth2 Authentication

## Requirements

### SPEC-AUTH-001-REQ-01: User Registration (Ubiquitous)
Pattern: Ubiquitous
Statement: The system SHALL register users with email and password validation.

Acceptance Criteria:
- Email format validated (RFC 5322)
- Password strength: >=8 chars, mixed case, numbers, symbols
- Duplicate email rejected with clear error

Test Coverage Target: >=90%

### SPEC-AUTH-001-REQ-02: JWT Token Generation (Event-driven)
Pattern: Event-driven
Statement: WHEN a user successfully authenticates, the system SHALL generate a JWT token with 1-hour expiry.

Acceptance Criteria:
- Token includes user ID, email, role claims
- Token signed with RS256 algorithm

Test Coverage Target: >=95%
`;

describe('parseSpec — 전체 SPEC 문서 파싱', () => {
  test('frontmatter와 H1 제목을 함께 추출한다', () => {
    const spec = parseSpec(SPEC);
    expect(spec.frontmatter?.id).toBe('SPEC-AUTH-001');
    expect(spec.title).toBe('OAuth2 Authentication');
    expect(spec.findings).toEqual([]);
  });

  test('모든 REQ 블록을 파싱해 id와 제목을 얻는다', () => {
    const spec = parseSpec(SPEC);
    expect(spec.requirements).toHaveLength(2);
    expect(spec.requirements[0]?.id).toBe('SPEC-AUTH-001-REQ-01');
    expect(spec.requirements[0]?.title).toBe('User Registration');
    expect(spec.requirements[1]?.id).toBe('SPEC-AUTH-001-REQ-02');
    expect(spec.requirements[1]?.title).toBe('JWT Token Generation');
  });

  test('REQ 헤더 괄호에서 선언 패턴을 읽는다', () => {
    const spec = parseSpec(SPEC);
    expect(spec.requirements[0]?.declaredPatterns).toEqual(['Ubiquitous']);
    expect(spec.requirements[1]?.declaredPatterns).toEqual(['Event-driven']);
  });

  test('Statement를 추출하고 EARS 분류를 파생한다', () => {
    const spec = parseSpec(SPEC);
    expect(spec.requirements[1]?.statement).toBe(
      'WHEN a user successfully authenticates, the system SHALL generate a JWT token with 1-hour expiry.',
    );
    expect(spec.requirements[1]?.classification.patterns).toEqual(['Event-driven']);
    expect(spec.requirements[1]?.classification.coverageTarget).toBe(95);
  });

  test('Acceptance Criteria 불릿을 배열로 파싱한다', () => {
    const spec = parseSpec(SPEC);
    expect(spec.requirements[0]?.acceptanceCriteria).toHaveLength(3);
    expect(spec.requirements[0]?.acceptanceCriteria[0]).toBe(
      'Email format validated (RFC 5322)',
    );
  });

  test('Test Coverage Target을 숫자로 파싱한다', () => {
    const spec = parseSpec(SPEC);
    expect(spec.requirements[0]?.coverageTarget).toBe(90);
    expect(spec.requirements[1]?.coverageTarget).toBe(95);
  });

  test('선언 패턴과 Statement 실제 분류가 다르면 PatternMismatch finding', () => {
    const mismatched = SPEC.replace(
      '### SPEC-AUTH-001-REQ-02: JWT Token Generation (Event-driven)',
      '### SPEC-AUTH-001-REQ-02: JWT Token Generation (Ubiquitous)',
    );
    const spec = parseSpec(mismatched);
    const finding = spec.findings.find((f) => f.code === 'PatternMismatch');
    expect(finding).toBeDefined();
    expect(finding?.field).toBe('SPEC-AUTH-001-REQ-02');
  });
});
