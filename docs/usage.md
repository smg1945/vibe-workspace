# vibe workspace — 사용 설명서

SPEC과 품질 게이트를 갖춘, 눈으로 보는 **로컬 멀티 에이전트 개발 워크스페이스**의 사용법입니다.
칸반 카드를 만들면 SPEC 초안이 자동 생성되고, 방법론(TDD/DDD)이 정해지며, 에이전트에게
디스패치해 결과를 터미널 그리드로 보고, 리포에서 실측한 TRUST 5 품질 배지를 확인합니다.

---

## 1. 요구사항 & 설치

- **Node.js ≥ 20** (권장 20 LTS 이상), npm
- (선택) 실제 에이전트 구동 시 `ANTHROPIC_API_KEY` 또는 `ant auth login`

```bash
git clone <this-repo>        # 또는 이미 로컬에 있다면 생략
cd multi-agents
npm install
```

---

## 2. 실행

```bash
npm run dev
```

- **서버** `http://localhost:5178` (오케스트레이션 API)
- **웹 UI** `http://localhost:5179` ← 브라우저로 이 주소를 엽니다

> 서버와 웹만 따로 띄우려면 `npm run dev:server`, `npm run dev:web`.

우측 상단 `backend` 표시로 현재 모드를 확인합니다.

| 표시 | 의미 |
|---|---|
| `fake` | 자격증명 없음 → **가상 에이전트**로 흐름만 시연 (파일을 실제로 수정하지 않음) |
| `claude-agent-sdk` | 자격증명 있음 → **실제 Claude 에이전트**가 로컬 리포를 편집 |

---

## 3. 화면 구성

상단 바: 창 컨트롤 · `◆ vibe` · **`grid` / `memory` 탭** · `[review]` 토글 · 카드 수 · backend 상태.

### grid (워크스페이스) 뷰 — 3개 영역

| 영역 | 설명 |
|---|---|
| **좌측 세션 레일** | `new session` 폼(카드 생성) + 세션 목록(상태 점·방법론) + `run all` |
| **중앙 에이전트 그리드** | 카드별 **터미널 페인**. 헤더·부트 배너·이벤트 스트림·상태 라인 |
| **우측 리뷰 드로어** | 선택한 카드의 **TRUST 5 실측 배지** + **SPEC 초안**. `[review]`로 토글 |

### memory 뷰 — 2개 영역

| 영역 | 설명 |
|---|---|
| **지식 그래프** | 노트를 `[[위키링크]]`로 연결한 노드-링크 그래프 |
| **노트 사이드바** | 노트 추가 폼 + 노트 목록 |

---

## 4. 기본 워크플로우

1. **카드 생성** — 좌측 `new session`에서 제목·설명을 입력하고 `+ create · draft SPEC` 클릭.
   - 서버가 설명을 **EARS SPEC 초안**(12필드 frontmatter + 요구사항)으로 만들고,
   - **방법론(TDD/DDD)** 을 자동 결정합니다.
2. **확인** — 카드를 선택하면 우측 리뷰 드로어에 SPEC 초안과 방법론 근거가 보입니다.
3. **디스패치** — 페인 헤더의 `▶`(개별) 또는 좌측 `run all (N)`(**병렬 일괄**) 클릭.
   - 에이전트 이벤트가 터미널에 실시간 스트리밍됩니다
     (`세션 시작 → assistant 텍스트 → 도구 호출 → 완료`).
4. **품질 확인** — 완료되면 리뷰 드로어의 **TRUST 5**가 카드의 `cwd`를 스캔해 채워집니다.

> 여러 카드를 만들어 `run all`을 누르면 각 카드가 **동시에** 실행되어 그리드에 병렬 표시됩니다.

---

## 5. 카드 필드 설명

| 필드 | 의미 | 비고 |
|---|---|---|
| **title** | 기능/작업 이름 | 필수 |
| **설명 (EARS)** | 요구사항 문장 | `WHEN …, the system SHALL …` 형식 권장. EARS가 아니면 `The system SHALL …`로 자동 정규화 |
| **SPEC id** | `SPEC-{DOMAIN}-{NUM}` | 예: `SPEC-AUTH-001`. 정규식 `^SPEC-[A-Z][A-Z0-9]+-[0-9]{3}$` |
| **cwd** | 작업 디렉터리 | 에이전트가 작업하고 **TRUST 5가 커버리지를 스캔**하는 경로. 리포 루트 기준 상대경로 또는 절대경로 |
| **cov %** | 기존 커버리지(%) | 방법론 자동 선택에 사용. 신규면 비워도 됨 |
| **new** | 신규 기능 여부 | 체크=신규(TDD 경향), 해제=레거시 |

### EARS 5패턴 (설명 작성 참고)

| 패턴 | 문법 | 예 |
|---|---|---|
| Ubiquitous | `The system SHALL …` | 항상 성립하는 요구 |
| Event-driven | `WHEN …, the system SHALL …` | 이벤트 트리거 |
| State-driven | `WHILE …, the system SHALL …` | 특정 상태 동안 |
| Unwanted | `The system SHALL NOT …` | 금지 |
| Optional | `WHERE …, the system SHOULD …` | 선택 기능 |

---

## 6. 방법론 자동 선택 (TDD / DDD)

카드 생성 시 아래 규칙으로 결정됩니다.

| 조건 | 방법론 | 단계 |
|---|---|---|
| 신규 기능 (`new` 체크) 또는 기존 코드 없음 | **TDD** | RED → GREEN → REFACTOR |
| 레거시 + 커버리지 **< 10%** | **DDD** | ANALYZE → PRESERVE → IMPROVE |
| 레거시 + 커버리지 **≥ 10%** | **TDD** | RED → GREEN → REFACTOR |
| 레거시 + 커버리지 미입력 | **DDD** | (보수적) |

정해진 방법론과 단계는 에이전트 프롬프트에 포함되고, 터미널 하단 상태 라인에 표시됩니다.

---

## 7. TRUST 5 (실측 품질 배지)

디스패치가 끝나면 서버가 카드의 `cwd`를 스캔해 5개 배지를 산출합니다.
아티팩트가 없으면 정직하게 **unknown(정보 없음)** 으로 표시됩니다(추정하지 않음).

| 배지 | 근거 | 판정 |
|---|---|---|
| **Tested** | `<cwd>/coverage/coverage-summary.json`의 라인 커버리지 | ≥85% pass · ≥70% warn · 그 외 fail |
| **Readable** | ESLint 에러 수 (`<cwd>/eslint-report.json`) | 0 pass · 있으면 fail |
| **Unified** | ESLint 경고 수 | 0 pass · 있으면 warn |
| **Secured** | 보안 이슈 수 | (미연동 → unknown) |
| **Trackable** | 최신 git 커밋이 Conventional Commits 형식인지 | 준수 pass · 아니면 fail |

### 실제 커버리지를 표시하려면

대상 패키지에서 `json-summary` 리포터로 커버리지를 생성하세요.

```bash
# 예: spec-engine
cd packages/spec-engine
npx vitest run --coverage --coverage.reporter=json-summary
# → packages/spec-engine/coverage/coverage-summary.json 생성
```

그 후 카드의 `cwd`를 `packages/spec-engine`으로 지정하고 디스패치하면
**Tested** 배지에 실제 커버리지(예: `커버리지 91.48% ≥ 85%`)가 표시됩니다.

---

## 8. 실제 에이전트 연결

기본은 안전한 `fake` 모드입니다. 실제 Claude 에이전트로 로컬 리포를 편집하려면:

```bash
# 방법 A: 환경 변수
export ANTHROPIC_API_KEY=sk-ant-...
npm run dev

# 방법 B: OAuth 프로필 (ant CLI 설치 시)
ant auth login
npm run dev
```

- backend가 `claude-agent-sdk`로 바뀌고, 디스패치 시 에이전트가 `cwd`의 파일을
  실제로 읽고/수정/생성합니다(기본 도구: Read·Edit·Write·Glob·Grep·Bash,
  권한 모드: `acceptEdits`).
- ⚠️ **주의**: 실제 파일을 변경합니다. 반드시 **git 리포에서, 커밋한 상태**로 실행하고
  중요 작업 전 백업하세요. `cwd`는 신뢰하는 로컬 경로만 지정하세요.

---

## 9. 메모리 그래프 사용법

상단 `memory` 탭으로 이동합니다.

1. **노트 추가** — 사이드바에서 `slug`(파일명)와 내용을 입력하고 `+ save note`.
   - 내용의 첫 `# 제목`이 노드 라벨이 됩니다.
   - 본문에 `[[다른-slug]]`를 쓰면 그 노트로 **링크(엣지)** 가 생깁니다.
2. **그래프** — 노트는 **채워진 앰버 노드**, 아직 만들지 않은 링크 대상은
   **점선 ghost 노드**로 표시됩니다. 노드에 마우스를 올리면 연결만 강조됩니다.
3. **저장 위치** — `.workspace/memory/*.md` (일반 마크다운, git 커밋 가능).

예시:

```markdown
# 인증
로그인은 [[jwt]]와 [[session]]을 참고.
```

---

## 10. 환경 변수

| 변수 | 기본값 | 용도 |
|---|---|---|
| `ANTHROPIC_API_KEY` / `ANTHROPIC_AUTH_TOKEN` | 없음 | 있으면 실제 에이전트 모드 |
| `PORT` | `5178` | 서버 포트 |
| `VIBE_REPO_ROOT` | 리포 루트 자동 감지 | `cwd`·메모리 경로의 기준 |
| `VIBE_MEMORY_DIR` | `<repo>/.workspace/memory` | 메모리 노트 저장 경로 |

---

## 11. API 레퍼런스 (스크립팅용)

서버는 아래 엔드포인트를 제공합니다(웹 UI가 사용하는 것과 동일).

| 메서드 · 경로 | 설명 |
|---|---|
| `GET /api/health` | 상태 + 현재 backend |
| `POST /api/plan` | 카드 → SPEC 초안 + 방법론 + 태스크 |
| `POST /api/dispatch` | 카드 → 에이전트 이벤트 **NDJSON 스트림** |
| `POST /api/quality` | 입력값으로 TRUST 5 산출 |
| `POST /api/quality/scan` | `{cwd}`의 커버리지·린트·커밋을 실측해 TRUST 5 산출 |
| `GET /api/memory` | 노트 목록 + 지식 그래프 |
| `POST /api/memory` | `{name, content}` 노트 저장 후 그래프 반환 |

예:

```bash
curl -s http://localhost:5178/api/health
curl -s -X POST http://localhost:5178/api/quality/scan \
  -H "Content-Type: application/json" -d '{"cwd":"packages/spec-engine"}'
```

> 한글이 포함된 JSON을 보낼 때는 UI를 쓰거나 파일로 전달하세요.
> 일부 셸(Git Bash)에서 curl로 직접 넣으면 UTF-8이 깨질 수 있습니다.

---

## 12. 문제 해결

| 증상 | 해결 |
|---|---|
| `backend: offline` | 서버(5178)가 안 떴을 수 있음. `npm run dev:server` 로그 확인 |
| 포트 충돌(EADDRINUSE) | 이전 서버 프로세스 종료 또는 `PORT` 변경 |
| TRUST **Tested = 정보 없음** | 해당 `cwd`에 `coverage/coverage-summary.json`이 없음(§7 참고) |
| TRUST **Trackable = 정보 없음** | `cwd`가 git 리포가 아님 |
| 메모리 노드 한글 깨짐 | curl로 만든 노트일 수 있음. **UI로** 노트를 추가하면 정상 |
| 에이전트가 파일을 안 고침 | `fake` 모드임. §8로 자격증명 연결 |

---

## 13. 참고

- 코어 패키지: `@vibe/spec-engine`(SPEC), `@vibe/agent-backend`(에이전트 어댑터),
  `@vibe/orchestration-core`(방법론·파이프라인), `@vibe/quality-gate`(TRUST 5),
  `@vibe/memory`(지식 그래프)
- 앱: `@vibe/server`(로컬 서버), `@vibe/web`(UI)
- 기획 배경: [`docs/plan.md`](plan.md)
- 전체 테스트: `npm test`
