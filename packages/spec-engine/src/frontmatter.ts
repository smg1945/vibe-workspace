/**
 * SPEC frontmatter 파싱 및 검증.
 *
 * MoAI-ADK `spec-frontmatter-schema.md`의 canonical 12필드 스키마(SSOT)를 근거로 한다.
 */
import { parse as parseYaml } from 'yaml';

export type SpecStatus =
  | 'draft'
  | 'planned'
  | 'in-progress'
  | 'implemented'
  | 'completed'
  | 'superseded'
  | 'archived'
  | 'rejected';

/** canonical 12 필수 필드. */
export const REQUIRED_FIELDS = [
  'id',
  'title',
  'version',
  'status',
  'created',
  'updated',
  'author',
  'priority',
  'phase',
  'module',
  'lifecycle',
  'tags',
] as const;

export type RequiredField = (typeof REQUIRED_FIELDS)[number];

export const STATUS_ENUM: readonly SpecStatus[] = [
  'draft',
  'planned',
  'in-progress',
  'implemented',
  'completed',
  'superseded',
  'archived',
  'rejected',
];

/** id 형식 정규식 (spec-frontmatter-schema.md). */
export const SPEC_ID_PATTERN = /^SPEC-[A-Z][A-Z0-9]+-[0-9]{3}$/;

export interface SpecFrontmatter {
  id: string;
  title: string;
  version: string;
  status: SpecStatus;
  created: string;
  updated: string;
  author: string;
  priority: string;
  phase: string;
  module: string;
  lifecycle: string;
  tags: string;
  [key: string]: unknown;
}

export type Severity = 'error' | 'warning' | 'info';

export interface LintFinding {
  code: string;
  severity: Severity;
  message: string;
  field?: string;
}

export interface FrontmatterParseResult {
  /** 파싱된 frontmatter. 블록이 없으면 null. */
  frontmatter: Partial<SpecFrontmatter> | null;
  /** frontmatter 이후의 마크다운 본문. */
  body: string;
  /** 검증 findings. */
  findings: LintFinding[];
}

const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;

/**
 * 마크다운 문자열에서 YAML frontmatter를 추출·검증한다.
 */
export function parseFrontmatter(markdown: string): FrontmatterParseResult {
  const match = markdown.match(FRONTMATTER_RE);
  if (!match) {
    return {
      frontmatter: null,
      body: markdown,
      findings: [
        {
          code: 'FrontmatterMissing',
          severity: 'error',
          message: 'YAML frontmatter 블록(--- ... ---)을 찾을 수 없습니다.',
        },
      ],
    };
  }

  const body = markdown.slice(match[0].length);
  const findings: LintFinding[] = [];

  let raw: unknown;
  try {
    raw = parseYaml(match[1] ?? '');
  } catch (e) {
    return {
      frontmatter: null,
      body,
      findings: [
        {
          code: 'FrontmatterYamlError',
          severity: 'error',
          message: `frontmatter YAML 파싱 실패: ${(e as Error).message}`,
        },
      ],
    };
  }

  const data = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;

  // 1) 필수 필드 존재/비어있음 검사 (snake_case 별칭은 canonical 누락으로 처리됨).
  for (const field of REQUIRED_FIELDS) {
    const value = data[field];
    if (value === undefined || value === null || String(value).trim() === '') {
      findings.push({
        code: 'FrontmatterInvalid',
        severity: 'warning',
        field,
        message: `필수 필드 '${field}'가 없거나 비어 있습니다.`,
      });
    }
  }

  // 2) id 형식 검사.
  if (typeof data.id === 'string' && !SPEC_ID_PATTERN.test(data.id)) {
    findings.push({
      code: 'FrontmatterIdFormat',
      severity: 'warning',
      field: 'id',
      message: `id '${data.id}'가 형식 ${SPEC_ID_PATTERN}에 맞지 않습니다.`,
    });
  }

  // 3) status enum 검사.
  if (
    typeof data.status === 'string' &&
    !STATUS_ENUM.includes(data.status as SpecStatus)
  ) {
    findings.push({
      code: 'FrontmatterStatusInvalid',
      severity: 'warning',
      field: 'status',
      message: `status '${data.status}'는 허용된 값이 아닙니다: ${STATUS_ENUM.join(', ')}`,
    });
  }

  return { frontmatter: data as Partial<SpecFrontmatter>, body, findings };
}
