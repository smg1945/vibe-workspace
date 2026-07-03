# vibe-workspace

**"SPEC과 품질 게이트를 갖춘, 눈으로 보는 멀티 에이전트 개발 워크스페이스"** (개인용 로컬 도구)

BridgeMind의 시각적 멀티에이전트 오케스트레이션 UX 위에, MoAI-ADK의 SPEC-First·TDD/DDD·TRUST 5 방법론 엔진을 결합한다. 상세 기획: [`docs/plan.md`](docs/plan.md).

## 확정된 방향

| 결정 | 값 |
|---|---|
| 셸 스택 | 웹 우선(로컬 서버) — React+Vite+Tailwind / Node·TS |
| 에이전트 백엔드 | `@anthropic-ai/claude-agent-sdk` (로컬 파일·bash 도구, 어댑터 뒤에 배치) |
| 방법론 | SPEC/EARS 형식 재구현(TS 네이티브), TDD/DDD 자동 라우팅 |

## 패키지 (npm workspaces)

| 패키지 | 역할 |
|---|---|
| [`@vibe/spec-engine`](packages/spec-engine) | EARS 형식 SPEC 문서 생성·파싱·검증 (12필드 frontmatter, 5패턴) |
| [`@vibe/agent-backend`](packages/agent-backend) | 백엔드 무관 에이전트 디스패치 어댑터 (Claude Agent SDK 1차) |
| [`@vibe/orchestration-core`](packages/orchestration-core) | 방법론 라우터 + 카드→SPEC→에이전트 디스패치 파이프라인 |

## 개발

```bash
npm install
npm test        # 전체 워크스페이스 테스트 (TDD)
npm run build   # 전체 빌드
npm run typecheck
```

## 로드맵

Phase 1 MVP: 데스크톱/웹 셸 · 칸반(카드→SPEC 자동초안) · 에이전트 그리드 · TRUST 5 라이트 · 로컬 메모리.
현재: 코어 3패키지(SPEC 엔진 / 에이전트 백엔드 / 오케스트레이션 파이프라인) 구현 완료. UI 셸 미착수.
