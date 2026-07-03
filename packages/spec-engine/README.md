# @vibe/spec-engine

EARS 형식 SPEC 문서를 **생성 · 파싱 · 검증**하는 백엔드 무관(backend-agnostic) 엔진.
MoAI-ADK의 SPEC 형식(EARS 5패턴 + canonical 12필드 frontmatter)을 TypeScript로 네이티브 재구현했다.

## API

```ts
import {
  classifyRequirement, // 요구사항 문장 → EARS 패턴 + 커버리지 타겟
  parseFrontmatter,    // frontmatter 12필드 검증
  parseSpec,           // spec.md 전체 → 구조화 객체 + findings
  renderSpecTemplate,  // 입력 → EARS spec.md 스캐폴드 (라운드트립 보장)
} from '@vibe/spec-engine';
```

### EARS 5패턴

| 패턴 | 문법 | 커버리지 타겟 |
|---|---|---|
| Ubiquitous | `The system SHALL …` | 90% |
| Event-driven | `WHEN …, the system SHALL …` | 95% |
| State-driven | `WHILE …, the system SHALL …` | 95% |
| Unwanted | `The system SHALL NOT …` | 85% |
| Optional | `WHERE …, the system SHOULD …` | 80% |

복합 패턴(예: Event + State)을 지원하며, 커버리지 타겟은 가장 엄격한 값을 채택한다.

### 검증(lint) findings

`parseSpec` / `parseFrontmatter`가 반환하는 `LintFinding[]`:

- `FrontmatterMissing` — frontmatter 블록 없음
- `FrontmatterInvalid` — 필수 12필드 누락/공백 (snake_case 별칭 포함)
- `FrontmatterIdFormat` — id가 `^SPEC-[A-Z][A-Z0-9]+-[0-9]{3}$`에 불일치
- `FrontmatterStatusInvalid` — status가 enum(8종) 밖
- `PatternMismatch` — REQ 선언 패턴 ≠ Statement 실제 EARS 분류

## 개발

```bash
npm test        # vitest (27 tests, TDD)
npm run build   # dist/ + .d.ts
npm run typecheck
```
