# vibe-workspace

**"SPEC과 품질 게이트를 갖춘, 눈으로 보는 멀티 에이전트 개발 워크스페이스"** (개인용 로컬 도구)

BridgeMind의 시각적 멀티에이전트 오케스트레이션 UX 위에, MoAI-ADK의 SPEC-First·TDD/DDD·TRUST 5 방법론 엔진을 결합한다.

📖 **[사용 설명서 → docs/usage.md](docs/usage.md)** · 상세 기획: [`docs/plan.md`](docs/plan.md)

## 확정된 방향

| 결정 | 값 |
|---|---|
| 셸 스택 | 웹 우선(로컬 서버) — React+Vite+Tailwind / Node·TS |
| 에이전트 백엔드 | `@anthropic-ai/claude-agent-sdk` (로컬 파일·bash 도구, 어댑터 뒤에 배치) |
| 방법론 | SPEC/EARS 형식 재구현(TS 네이티브), TDD/DDD 자동 라우팅 |

## 구조 (npm workspaces)

**packages/** — 순수 로직 (브라우저·서버 공용, TDD)
| 패키지 | 역할 |
|---|---|
| [`@vibe/spec-engine`](packages/spec-engine) | EARS 형식 SPEC 문서 생성·파싱·검증 (12필드 frontmatter, 5패턴) |
| [`@vibe/agent-backend`](packages/agent-backend) | 백엔드 무관 에이전트 디스패치 어댑터 (Claude Agent SDK 1차) |
| [`@vibe/orchestration-core`](packages/orchestration-core) | 방법론 라우터(TDD/DDD) + 카드→SPEC→에이전트 디스패치 파이프라인 |
| [`@vibe/quality-gate`](packages/quality-gate) | TRUST 5 라이트 스코어러 (커버리지 + 린트 + 커밋 컨벤션 → 배지) |
| [`@vibe/memory`](packages/memory) | 로컬 마크다운 지식 그래프 (`[[위키링크]]` 파싱 + 그래프 빌드) |

**apps/** — 실행 셸 (웹 우선 로컬 서버 구조)
| 앱 | 역할 |
|---|---|
| [`@vibe/server`](apps/server) | 로컬 오케스트레이션 서버 (Hono). 파이프라인을 HTTP로 노출 — 브라우저가 Node 전용 SDK를 직접 못 부르므로 |
| [`@vibe/web`](apps/web) | React+Vite+Tailwind UI. 칸반 · **병렬** 에이전트 그리드(페이즈 레일) · 리뷰룸(실측 TRUST 5) · 메모리 그래프 |

## 개발

```bash
npm install
npm run dev      # 서버(:5178) + 웹(:5179) 동시 실행 → http://localhost:5179
npm test         # 전체 워크스페이스 테스트 (TDD, 69 tests)
npm run build    # 전체 빌드
npm run typecheck
```

에이전트 백엔드는 `ANTHROPIC_API_KEY` 또는 `ant auth login` 자격증명이 있으면 실제 Claude Agent SDK로,
없으면 FakeAgentBackend로 흐름을 시연한다.

## 로드맵

Phase 1 MVP: 웹 셸 · 칸반(카드→SPEC 자동초안) · 에이전트 그리드 · TRUST 5 라이트 · 로컬 메모리.
현재: 코어 5패키지 + 서버 + 웹 UI. **카드→SPEC→방법론(TDD/DDD)→병렬 디스패치→실측 TRUST 5** 수직 슬라이스 + **로컬 메모리 지식 그래프**까지 브라우저 검증 완료 (87 tests).
TRUST 5는 리포의 `coverage/coverage-summary.json` + git 커밋 컨벤션을 실측한다(없으면 unknown으로 degrade).
다음: 실제 에이전트 구동(자격증명 연결) · 린트 리포트 연동 · 그래프 인터랙션 강화.
