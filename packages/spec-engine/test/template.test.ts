import { describe, expect, test } from 'vitest';
import { renderSpecTemplate } from '../src/template.js';
import { parseSpec } from '../src/parse-spec.js';

describe('renderSpecTemplate — EARS SPEC 스캐폴드 생성', () => {
  test('생성된 템플릿은 parseSpec에서 findings 없이 라운드트립된다', () => {
    const md = renderSpecTemplate({
      id: 'SPEC-AUTH-001',
      title: 'OAuth2 Authentication',
      author: 'Author Name',
      created: '2026-05-16',
      module: 'internal/auth',
      tags: 'auth, oauth2',
      requirements: [
        {
          title: 'JWT Token Generation',
          statement:
            'WHEN a user successfully authenticates, the system SHALL generate a JWT token with 1-hour expiry.',
          acceptanceCriteria: ['Token includes user ID', 'Token signed with RS256'],
        },
      ],
    });

    const spec = parseSpec(md);
    expect(spec.findings).toEqual([]);
    expect(spec.frontmatter?.id).toBe('SPEC-AUTH-001');
    expect(spec.frontmatter?.status).toBe('draft');
    expect(spec.frontmatter?.version).toBe('0.1.0');
    expect(spec.title).toBe('OAuth2 Authentication');
  });

  test('요구사항의 선언 패턴/커버리지 타겟은 statement에서 파생된다', () => {
    const md = renderSpecTemplate({
      id: 'SPEC-AUTH-001',
      title: 'OAuth2 Authentication',
      author: 'A',
      created: '2026-05-16',
      requirements: [
        {
          title: 'JWT Token Generation',
          statement:
            'WHEN a user authenticates, the system SHALL generate a JWT token.',
        },
      ],
    });
    const spec = parseSpec(md);
    const req = spec.requirements[0]!;
    expect(req.id).toBe('SPEC-AUTH-001-REQ-01');
    expect(req.declaredPatterns).toEqual(['Event-driven']);
    expect(req.coverageTarget).toBe(95);
  });

  test('요구사항 미제공 시 REQ-01 플레이스홀더가 생성된다', () => {
    const md = renderSpecTemplate({
      id: 'SPEC-CORE-001',
      title: 'Core Feature',
      author: 'A',
      created: '2026-05-16',
    });
    const spec = parseSpec(md);
    expect(spec.requirements).toHaveLength(1);
    expect(spec.requirements[0]?.id).toBe('SPEC-CORE-001-REQ-01');
    expect(spec.findings).toEqual([]);
  });

  test('제공한 acceptance criteria가 렌더링된다', () => {
    const md = renderSpecTemplate({
      id: 'SPEC-CORE-001',
      title: 'Core Feature',
      author: 'A',
      created: '2026-05-16',
      requirements: [
        {
          title: 'Do Thing',
          statement: 'The system SHALL do the thing.',
          acceptanceCriteria: ['첫째 기준', '둘째 기준'],
        },
      ],
    });
    const spec = parseSpec(md);
    expect(spec.requirements[0]?.acceptanceCriteria).toEqual(['첫째 기준', '둘째 기준']);
  });

  test('updated 미제공 시 created 값으로 채운다', () => {
    const md = renderSpecTemplate({
      id: 'SPEC-CORE-001',
      title: 'Core Feature',
      author: 'A',
      created: '2026-05-16',
    });
    const spec = parseSpec(md);
    expect(spec.frontmatter?.created).toBe('2026-05-16');
    expect(spec.frontmatter?.updated).toBe('2026-05-16');
  });
});
