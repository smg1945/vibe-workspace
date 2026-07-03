import { describe, expect, test } from 'vitest';
import { parseFrontmatter } from '../src/frontmatter.js';

const VALID = `---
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

본문 내용.
`;

describe('parseFrontmatter — canonical 12필드 검증', () => {
  test('유효한 12필드 frontmatter는 findings 없이 파싱된다', () => {
    const result = parseFrontmatter(VALID);
    expect(result.findings).toEqual([]);
    expect(result.frontmatter?.id).toBe('SPEC-AUTH-001');
    expect(result.frontmatter?.status).toBe('draft');
    expect(result.frontmatter?.tags).toBe('auth, oauth2, security');
    expect(result.body.trim().startsWith('# OAuth2 Authentication')).toBe(true);
  });

  test('필수 필드 누락 시 FrontmatterInvalid finding을 낸다', () => {
    const md = VALID.replace('author: Author Name\n', '');
    const result = parseFrontmatter(md);
    const authorFinding = result.findings.find((f) => f.field === 'author');
    expect(authorFinding).toBeDefined();
    expect(authorFinding?.code).toBe('FrontmatterInvalid');
  });

  test('snake_case 별칭(created_at)은 canonical(created) 누락으로 처리된다', () => {
    const md = VALID.replace('created: 2026-05-16', 'created_at: 2026-05-16');
    const result = parseFrontmatter(md);
    const finding = result.findings.find((f) => f.field === 'created');
    expect(finding?.code).toBe('FrontmatterInvalid');
  });

  test('id 형식이 정규식에 어긋나면 FrontmatterIdFormat finding을 낸다', () => {
    const md = VALID.replace('id: SPEC-AUTH-001', 'id: AUTH-001');
    const result = parseFrontmatter(md);
    const finding = result.findings.find((f) => f.code === 'FrontmatterIdFormat');
    expect(finding).toBeDefined();
    expect(finding?.field).toBe('id');
  });

  test('status가 enum에 없으면 FrontmatterStatusInvalid finding을 낸다', () => {
    const md = VALID.replace('status: draft', 'status: wip');
    const result = parseFrontmatter(md);
    const finding = result.findings.find((f) => f.code === 'FrontmatterStatusInvalid');
    expect(finding).toBeDefined();
  });

  test('frontmatter 블록이 없으면 FrontmatterMissing, frontmatter는 null', () => {
    const result = parseFrontmatter('# 그냥 마크다운\n본문뿐.');
    expect(result.frontmatter).toBeNull();
    expect(result.findings[0]?.code).toBe('FrontmatterMissing');
    expect(result.body.startsWith('# 그냥 마크다운')).toBe(true);
  });
});
