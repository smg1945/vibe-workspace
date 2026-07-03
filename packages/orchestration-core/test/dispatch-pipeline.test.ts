import { describe, expect, test } from 'vitest';
import { parseSpec } from '@vibe/spec-engine';
import { FakeAgentBackend } from '@vibe/agent-backend';
import { buildDispatchPlan, runCard, type CardInput } from '../src/dispatch-pipeline.js';

const baseCard: CardInput = {
  id: 'card-42',
  title: 'JWT 토큰 발급',
  description: 'WHEN a user authenticates, the system SHALL issue a JWT token.',
  cwd: '/repo',
  specId: 'SPEC-AUTH-001',
  author: 'ZAKAR',
  created: '2026-07-03',
  module: 'src/auth',
};

describe('buildDispatchPlan — 카드 → SPEC + 방법론 + 에이전트 태스크', () => {
  test('생성된 SPEC은 parseSpec에서 findings 없이 라운드트립된다', () => {
    const plan = buildDispatchPlan(baseCard);
    const spec = parseSpec(plan.specMarkdown);
    expect(spec.findings).toEqual([]);
    expect(spec.frontmatter?.id).toBe('SPEC-AUTH-001');
  });

  test('EARS 문장이 아닌 설명도 정규화되어 클린 SPEC이 된다', () => {
    const plan = buildDispatchPlan({
      ...baseCard,
      description: '사용자 이메일을 검증한다', // SHALL 없음
    });
    const spec = parseSpec(plan.specMarkdown);
    expect(spec.findings).toEqual([]); // PatternMismatch 없어야 함
  });

  test('신규 기능은 TDD로 라우팅된다', () => {
    const plan = buildDispatchPlan({ ...baseCard, isNewFeature: true });
    expect(plan.methodology.methodology).toBe('TDD');
  });

  test('저커버리지 레거시는 DDD로 라우팅된다', () => {
    const plan = buildDispatchPlan({
      ...baseCard,
      isNewFeature: false,
      hasExistingCode: true,
      existingCoverage: 3,
    });
    expect(plan.methodology.methodology).toBe('DDD');
  });

  test('에이전트 프롬프트에 SPEC id·방법론·단계가 포함된다', () => {
    const plan = buildDispatchPlan(baseCard);
    expect(plan.task.prompt).toContain('SPEC-AUTH-001');
    expect(plan.task.prompt).toContain('TDD');
    expect(plan.task.prompt).toContain('RED');
    expect(plan.task.prompt).toContain('REFACTOR');
    // SPEC 본문도 프롬프트에 실린다
    expect(plan.task.prompt).toContain('JWT');
  });

  test('태스크는 카드 id·cwd·기본 권한/도구를 갖는다', () => {
    const plan = buildDispatchPlan(baseCard);
    expect(plan.task.id).toBe('card-42');
    expect(plan.task.cwd).toBe('/repo');
    expect(plan.task.permissionMode).toBe('acceptEdits');
    expect(plan.task.allowedTools).toContain('Edit');
  });
});

describe('runCard — 파이프라인 엔드투엔드(Fake 백엔드)', () => {
  test('카드를 디스패치해 요약과 계획을 반환한다', async () => {
    const result = await runCard(new FakeAgentBackend(), baseCard);
    expect(result.plan.methodology.methodology).toBe('TDD');
    expect(result.summary.result?.ok).toBe(true);
    expect(result.summary.taskId).toBe('card-42');
    expect(result.summary.tools).toContain('Edit');
  });
});
