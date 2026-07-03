/**
 * 전체 SPEC 문서(spec.md) 파서.
 *
 * frontmatter + H1 제목 + `### SPEC-...-REQ-NN` 요구사항 블록들을 구조화한다.
 */
import { classifyRequirement, type EarsPattern, type RequirementClassification } from './ears.js';
import {
  parseFrontmatter,
  type LintFinding,
  type SpecFrontmatter,
} from './frontmatter.js';

export interface Requirement {
  /** 예: SPEC-AUTH-001-REQ-01 */
  id: string;
  /** 헤더에서 추출한 사람이 읽는 제목. */
  title: string;
  /** 헤더 괄호 또는 `Pattern:` 줄에서 선언한 패턴. */
  declaredPatterns: EarsPattern[];
  /** `Statement:` 본문. */
  statement: string;
  /** `Acceptance Criteria:` 불릿 목록. */
  acceptanceCriteria: string[];
  /** `Test Coverage Target:`에서 파싱한 숫자(%). 없으면 undefined. */
  coverageTarget?: number;
  /** statement에서 파생한 EARS 분류. */
  classification: RequirementClassification;
}

export interface Spec {
  frontmatter: Partial<SpecFrontmatter> | null;
  /** 첫 번째 H1 제목. */
  title: string | null;
  requirements: Requirement[];
  findings: LintFinding[];
  body: string;
}

const EARS_PATTERNS: readonly EarsPattern[] = [
  'Ubiquitous',
  'Event-driven',
  'State-driven',
  'Unwanted',
  'Optional',
];

const REQ_HEADING_RE =
  /^###\s+(SPEC-[A-Z0-9-]+-REQ-\d+)\s*:\s*(.+?)\s*(?:\(([^)]+)\))?\s*$/;

const KNOWN_LABELS = ['Acceptance Criteria', 'Test Coverage Target', 'Test Scenarios'];

function toPatterns(raw: string): EarsPattern[] {
  return raw
    .split('+')
    .map((s) => s.trim())
    .map((s) => EARS_PATTERNS.find((p) => p.toLowerCase() === s.toLowerCase()))
    .filter((p): p is EarsPattern => p !== undefined);
}

/** REQ 블록 텍스트에서 `Label:` 값(다음 라벨 전까지)을 추출한다. */
function extractField(block: string, label: string): string | undefined {
  const lines = block.split(/\r?\n/);
  const startIdx = lines.findIndex((l) => l.trim().startsWith(`${label}:`));
  if (startIdx === -1) return undefined;

  const first = lines[startIdx]!.trim().slice(label.length + 1).trim();
  const collected = [first];
  for (let i = startIdx + 1; i < lines.length; i++) {
    const line = lines[i]!;
    const trimmed = line.trim();
    if (KNOWN_LABELS.some((lbl) => trimmed.startsWith(`${lbl}:`))) break;
    if (trimmed === '' && collected.join('\n').trim() !== '') break;
    collected.push(line);
  }
  return collected.join('\n').trim();
}

/** `Label:` 아래 이어지는 불릿(-, *, 1.) 목록을 배열로 추출한다. */
function extractList(block: string, label: string): string[] {
  const lines = block.split(/\r?\n/);
  const startIdx = lines.findIndex((l) => l.trim().startsWith(`${label}:`));
  if (startIdx === -1) return [];

  const items: string[] = [];
  for (let i = startIdx + 1; i < lines.length; i++) {
    const trimmed = lines[i]!.trim();
    const bullet = trimmed.match(/^(?:[-*]|\d+\.)\s+(.*)$/);
    if (bullet) {
      items.push(bullet[1]!.trim());
    } else if (trimmed !== '' && items.length > 0) {
      break; // 목록 종료
    }
  }
  return items;
}

function parseCoverageTarget(block: string): number | undefined {
  const raw = extractField(block, 'Test Coverage Target');
  if (raw === undefined) return undefined;
  const num = raw.match(/(\d+)/);
  return num ? Number(num[1]) : undefined;
}

function parseRequirementBlock(id: string, headerTitle: string, headerPatterns: string | undefined, block: string): Requirement {
  const declaredFromHeader = headerPatterns ? toPatterns(headerPatterns) : [];
  const patternLine = extractField(block, 'Pattern');
  const declaredPatterns =
    declaredFromHeader.length > 0
      ? declaredFromHeader
      : patternLine
        ? toPatterns(patternLine)
        : [];

  const statement = extractField(block, 'Statement') ?? '';
  const acceptanceCriteria = extractList(block, 'Acceptance Criteria');
  const coverageTarget = parseCoverageTarget(block);
  const classification = classifyRequirement(statement);

  return {
    id,
    title: headerTitle.trim(),
    declaredPatterns,
    statement,
    acceptanceCriteria,
    coverageTarget,
    classification,
  };
}

/**
 * SPEC 마크다운 전체를 구조화한다.
 */
export function parseSpec(markdown: string): Spec {
  const { frontmatter, body, findings: fmFindings } = parseFrontmatter(markdown);
  const findings: LintFinding[] = [...fmFindings];

  // H1 제목
  const h1 = body.match(/^#\s+(.+?)\s*$/m);
  const title = h1 ? h1[1]!.trim() : null;

  // REQ 블록 분리
  const lines = body.split(/\r?\n/);
  const requirements: Requirement[] = [];
  let current: { id: string; title: string; patterns?: string; lines: string[] } | null = null;

  const flush = () => {
    if (!current) return;
    const req = parseRequirementBlock(
      current.id,
      current.title,
      current.patterns,
      current.lines.join('\n'),
    );
    requirements.push(req);
    current = null;
  };

  for (const line of lines) {
    const m = line.match(REQ_HEADING_RE);
    if (m) {
      flush();
      current = { id: m[1]!, title: m[2]!, patterns: m[3], lines: [] };
    } else if (current) {
      current.lines.push(line);
    }
  }
  flush();

  // 선언 패턴 vs 실제 statement 분류 불일치 검사
  for (const req of requirements) {
    if (req.declaredPatterns.length === 0) continue;
    const actual = new Set(req.classification.patterns);
    const declared = new Set(req.declaredPatterns);
    const mismatch =
      actual.size !== declared.size ||
      [...declared].some((p) => !actual.has(p));
    if (mismatch) {
      findings.push({
        code: 'PatternMismatch',
        severity: 'warning',
        field: req.id,
        message: `선언 패턴 [${req.declaredPatterns.join(', ')}]가 Statement 실제 분류 [${req.classification.patterns.join(', ')}]와 다릅니다.`,
      });
    }
  }

  return { frontmatter, title, requirements, findings, body };
}
