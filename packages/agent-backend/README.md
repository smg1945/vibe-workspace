# @vibe/agent-backend

**백엔드 무관 에이전트 디스패치 계층.** 칸반 카드 → SPEC → 에이전트 디스패치 파이프라인이
어떤 백엔드(Claude Agent SDK, 로드맵: Codex/로컬 모델) 위에서도 동일하게 동작하도록,
정규화된 `AgentBackend` 인터페이스 뒤에 백엔드를 둔다(벤더 락인 회피).

## 구조

```
AgentTask ──▶ AgentBackend.dispatch() ──▶ AsyncIterable<AgentEvent>
                                            (started / assistant-text /
                                             tool-use / completed / error)
```

| 구성 | 역할 |
|---|---|
| `types.ts` | `AgentTask` / `AgentEvent` / `AgentResult` / `AgentBackend` 정규화 타입 |
| `map-sdk-message.ts` | **순수 함수** `mapSdkMessage`: Claude SDK `SDKMessage` → `AgentEvent[]`. API 키 없이 fixture로 완전 테스트 |
| `claude-agent-sdk-backend.ts` | `ClaudeAgentSdkBackend`: `@anthropic-ai/claude-agent-sdk`의 `query()` 래핑 (로컬 파일·bash 도구, Claude Code를 프로그램적으로 구동) |
| `fake-backend.ts` | `FakeAgentBackend`: 결정적 시나리오. 키·네트워크 없이 UI/오케스트레이션 개발·테스트 |
| `collect.ts` | `collectAgent`: 이벤트 스트림을 완주시켜 요약(`texts`/`tools`/`result`/`error`) |

## 사용

```ts
import { ClaudeAgentSdkBackend, collectAgent } from '@vibe/agent-backend';

const backend = new ClaudeAgentSdkBackend();
for await (const event of backend.dispatch({
  id: 'card-1',
  prompt: 'auth 모듈의 버그를 TDD로 고쳐줘',
  cwd: '/path/to/repo',
  allowedTools: ['Read', 'Edit', 'Glob', 'Bash'],
  permissionMode: 'acceptEdits',
})) {
  // event: started | assistant-text | tool-use | completed | error
}
```

`FakeAgentBackend`는 동일 인터페이스라 그대로 교체 가능하다.

## PoC

```bash
npm run poc   # 빌드 후 단일 디스패치 스모크
```

- `ANTHROPIC_API_KEY` 또는 `ant auth login` 자격증명이 있으면 **실제** 디스패치.
- 없으면 `FakeAgentBackend`로 흐름만 시연하고 안내를 출력한다.

## 개발

```bash
npm test        # vitest (12 tests, TDD)
npm run build   # dist/ + .d.ts
npm run typecheck
```

## 설계 노트

- 서버호스팅형 **Managed Agents는 부적합**(로컬 리포를 직접 편집 못 함). 개인용 로컬 워크스페이스엔 `query()` 기반 로컬 실행이 맞다.
- 어댑터의 핵심 로직(`mapSdkMessage`)을 순수 함수로 분리 → 네트워크 없이 100% 테스트 커버.
