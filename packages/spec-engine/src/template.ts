/**
 * EARS 형식 SPEC 문서(spec.md) 스캐폴드 생성기.
 *
 * MoAI-ADK `/moai plan` 산출물 형식(12필드 frontmatter + REQ 블록)을 따른다.
 * 생성 결과는 parseSpec으로 findings 없이 라운드트립되도록 설계했다.
 */
import { classifyRequirement, type EarsPattern } from './ears.js';

export interface RequirementDraft {
  title: string;
  /** 완성된 EARS 문장. 여기서 패턴과 커버리지 타겟을 파생한다. */
  statement: string;
  acceptanceCriteria?: string[];
}

export interface SpecTemplateInput {
  /** SPEC-{DOMAIN}-{NUM}, 예: SPEC-AUTH-001 */
  id: string;
  title: string;
  /** ISO 날짜(YYYY-MM-DD). 미제공 시 오늘 날짜. */
  created?: string;
  /** 미제공 시 created 값. */
  updated?: string;
  author?: string;
  version?: string;
  priority?: string;
  phase?: string;
  module?: string;
  lifecycle?: string;
  tags?: string;
  requirements?: RequirementDraft[];
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/** 플레이스홀더 REQ 1개 (요구사항 미제공 시). */
function placeholderRequirement(): RequirementDraft {
  return {
    title: 'Placeholder Requirement',
    statement: 'The system SHALL fulfill this requirement.',
    acceptanceCriteria: ['TODO: 수용 기준을 작성하세요'],
  };
}

function renderRequirement(specId: string, index: number, draft: RequirementDraft): string {
  const reqId = `${specId}-REQ-${String(index + 1).padStart(2, '0')}`;
  const { patterns, coverageTarget } = classifyRequirement(draft.statement);
  const patternLabel: EarsPattern[] = patterns.length > 0 ? patterns : ['Ubiquitous'];
  const criteria =
    draft.acceptanceCriteria && draft.acceptanceCriteria.length > 0
      ? draft.acceptanceCriteria
      : ['TODO: 수용 기준을 작성하세요'];

  return [
    `### ${reqId}: ${draft.title} (${patternLabel.join(' + ')})`,
    `Pattern: ${patternLabel.join(' + ')}`,
    `Statement: ${draft.statement}`,
    '',
    'Acceptance Criteria:',
    ...criteria.map((c) => `- ${c}`),
    '',
    `Test Coverage Target: >=${coverageTarget || 90}%`,
  ].join('\n');
}

/**
 * SPEC 템플릿 마크다운을 생성한다.
 */
export function renderSpecTemplate(input: SpecTemplateInput): string {
  const created = input.created ?? today();
  const updated = input.updated ?? created;
  const requirements =
    input.requirements && input.requirements.length > 0
      ? input.requirements
      : [placeholderRequirement()];

  const frontmatter = [
    '---',
    `id: ${input.id}`,
    `title: "${input.title}"`,
    `version: "${input.version ?? '0.1.0'}"`,
    `status: draft`,
    `created: ${created}`,
    `updated: ${updated}`,
    `author: ${input.author ?? 'unknown'}`,
    `priority: ${input.priority ?? 'P1'}`,
    `phase: "${input.phase ?? 'v0.1.0'}"`,
    `module: "${input.module ?? 'TBD'}"`,
    `lifecycle: ${input.lifecycle ?? 'spec-anchored'}`,
    `tags: "${input.tags ?? 'todo'}"`,
    '---',
  ].join('\n');

  const reqBlocks = requirements
    .map((r, i) => renderRequirement(input.id, i, r))
    .join('\n\n');

  return [
    frontmatter,
    '',
    `# ${input.title}`,
    '',
    '## Requirements',
    '',
    reqBlocks,
    '',
  ].join('\n');
}
