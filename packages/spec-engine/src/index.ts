/**
 * @vibe/spec-engine — EARS 형식 SPEC 문서 템플릿 생성 · 파싱 · 검증 엔진.
 */
export {
  classifyRequirement,
  type EarsPattern,
  type RequirementClassification,
} from './ears.js';

export {
  parseFrontmatter,
  REQUIRED_FIELDS,
  STATUS_ENUM,
  SPEC_ID_PATTERN,
  type SpecFrontmatter,
  type SpecStatus,
  type RequiredField,
  type LintFinding,
  type Severity,
  type FrontmatterParseResult,
} from './frontmatter.js';

export {
  parseSpec,
  type Spec,
  type Requirement,
} from './parse-spec.js';

export {
  renderSpecTemplate,
  type SpecTemplateInput,
  type RequirementDraft,
} from './template.js';
