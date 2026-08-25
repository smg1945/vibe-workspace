/**
 * @vibe/quality-gate — TRUST 5 라이트 스코어러.
 *
 * MoAI-ADK TRUST 5(Tested·Readable·Unified·Secured·Trackable)를
 * "라이트" 버전(커버리지 + 린트 중심)으로 산출해 카드에 배지로 표시한다.
 * 순수 함수라 브라우저·서버 어디서든 동작한다.
 */

export type BadgeStatus = 'pass' | 'warn' | 'fail' | 'unknown';

export type Trust5Key = 'tested' | 'readable' | 'unified' | 'secured' | 'trackable';

export interface Trust5Badge {
  key: Trust5Key;
  label: string;
  status: BadgeStatus;
  detail: string;
}

export interface Trust5Input {
  /** 라인 커버리지(%, 0–100). */
  coverage?: number;
  /** tested pass 임계값(기본 85). */
  coverageThreshold?: number;
  /** tested warn 하한(기본 70). */
  coverageWarnFloor?: number;
  lintErrors?: number;
  lintWarnings?: number;
  securityIssues?: number;
  commitConventionOk?: boolean;
}

export interface Trust5Score {
  badges: Trust5Badge[];
  /** pass 배지 수. */
  passed: number;
  /** 항상 5. */
  total: number;
  /** 종합: fail 하나라도 있으면 fail, warn 있으면 warn, 아니면 pass. */
  overall: 'pass' | 'warn' | 'fail';
}

const LABELS: Record<Trust5Key, string> = {
  tested: 'Tested',
  readable: 'Readable',
  unified: 'Unified',
  secured: 'Secured',
  trackable: 'Trackable',
};

function badge(key: Trust5Key, status: BadgeStatus, detail: string): Trust5Badge {
  return { key, label: LABELS[key], status, detail };
}

function scoreTested(input: Trust5Input): Trust5Badge {
  const { coverage } = input;
  if (coverage === undefined) return badge('tested', 'unknown', '커버리지 정보 없음');
  const threshold = input.coverageThreshold ?? 85;
  const warnFloor = input.coverageWarnFloor ?? 70;
  if (coverage >= threshold) return badge('tested', 'pass', `커버리지 ${coverage}% ≥ ${threshold}%`);
  if (coverage >= warnFloor) return badge('tested', 'warn', `커버리지 ${coverage}% (${threshold}% 목표 미달)`);
  return badge('tested', 'fail', `커버리지 ${coverage}% < ${warnFloor}%`);
}

function scoreCount(
  key: Trust5Key,
  count: number | undefined,
  failStatus: 'fail' | 'warn',
  unit: string,
): Trust5Badge {
  if (count === undefined) return badge(key, 'unknown', `${unit} 정보 없음`);
  if (count === 0) return badge(key, 'pass', `${unit} 0`);
  return badge(key, failStatus, `${unit} ${count}`);
}

function scoreTrackable(ok: boolean | undefined): Trust5Badge {
  if (ok === undefined) return badge('trackable', 'unknown', '커밋 컨벤션 정보 없음');
  return ok
    ? badge('trackable', 'pass', '커밋 컨벤션 준수')
    : badge('trackable', 'fail', '커밋 컨벤션 미준수');
}

/** TRUST 5 라이트 배지를 산출한다. */
export function scoreTrust5(input: Trust5Input): Trust5Score {
  const badges: Trust5Badge[] = [
    scoreTested(input),
    scoreCount('readable', input.lintErrors, 'fail', '린트 에러'),
    scoreCount('unified', input.lintWarnings, 'warn', '린트 경고'),
    scoreCount('secured', input.securityIssues, 'fail', '보안 이슈'),
    scoreTrackable(input.commitConventionOk),
  ];

  const passed = badges.filter((b) => b.status === 'pass').length;
  const overall = badges.some((b) => b.status === 'fail')
    ? 'fail'
    : badges.some((b) => b.status === 'warn')
      ? 'warn'
      : 'pass';

  return { badges, passed, total: 5, overall };
}

/** Istanbul `coverage-summary.json`에서 라인 커버리지(%)를 추출한다. */
export function parseCoverageSummary(json: unknown): number | undefined {
  if (!json || typeof json !== 'object') return undefined;
  const total = (json as Record<string, unknown>).total;
  if (!total || typeof total !== 'object') return undefined;
  const lines = (total as Record<string, unknown>).lines;
  if (!lines || typeof lines !== 'object') return undefined;
  const pct = (lines as Record<string, unknown>).pct;
  return typeof pct === 'number' ? pct : undefined;
}

export interface EslintSummary {
  errors: number;
  warnings: number;
}

const CONVENTIONAL_COMMIT_RE =
  /^(feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert)(\([^)]+\))?!?: .+/;

/** Conventional Commits 형식(type(scope)?!?: desc)인지 검사한다. */
export function isConventionalCommit(subject: string): boolean {
  return CONVENTIONAL_COMMIT_RE.test(subject.trim());
}

/** ESLint JSON 결과(파일별 errorCount/warningCount)를 합산한다. */
export function summarizeEslint(
  results: ReadonlyArray<{ errorCount?: number; warningCount?: number }>,
): EslintSummary {
  return results.reduce<EslintSummary>(
    (acc, r) => ({
      errors: acc.errors + (r.errorCount ?? 0),
      warnings: acc.warnings + (r.warningCount ?? 0),
    }),
    { errors: 0, warnings: 0 },
  );
}
