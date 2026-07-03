/**
 * PoC: 단일 에이전트 디스패치 엔드투엔드 스모크.
 *
 * 실행: (패키지 루트에서) `npm run poc`
 *   - ANTHROPIC_API_KEY 또는 `ant auth login` 자격증명이 있으면 실제 디스패치.
 *   - 없으면 FakeAgentBackend로 흐름만 시연하고 안내를 출력한다.
 *
 * 어떤 백엔드든 동일한 AgentBackend 인터페이스로 소비된다(벤더 락인 회피).
 */
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ClaudeAgentSdkBackend } from './claude-agent-sdk-backend.js';
import { FakeAgentBackend } from './fake-backend.js';
import type { AgentBackend, AgentTask } from './types.js';

function haveCredentials(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}

async function main(): Promise<void> {
  const real = haveCredentials();
  const backend: AgentBackend = real
    ? new ClaudeAgentSdkBackend()
    : new FakeAgentBackend();

  if (!real) {
    console.log(
      '[poc] 자격증명 없음 → FakeAgentBackend로 흐름만 시연합니다.\n' +
        '      실제 디스패치하려면 ANTHROPIC_API_KEY를 설정하거나 `ant auth login` 하세요.\n',
    );
  }

  const workdir = await mkdtemp(join(tmpdir(), 'vibe-poc-'));
  await writeFile(join(workdir, 'hello.txt'), 'original\n', 'utf8');

  const task: AgentTask = {
    id: 'poc-card-1',
    prompt: 'hello.txt 파일의 내용을 "updated by agent"로 바꿔줘.',
    cwd: workdir,
    allowedTools: ['Read', 'Edit', 'Write'],
    permissionMode: 'acceptEdits',
  };

  console.log(`[poc] backend=${backend.name} cwd=${workdir}`);
  console.log(`[poc] dispatch: ${task.prompt}\n`);

  try {
    for await (const event of backend.dispatch(task)) {
      switch (event.type) {
        case 'started':
          console.log(`  ▶ started  session=${event.sessionId} model=${event.model}`);
          break;
        case 'assistant-text':
          console.log(`  💬 ${event.text}`);
          break;
        case 'tool-use':
          console.log(`  🔧 tool: ${event.tool}`);
          break;
        case 'completed':
          console.log(
            `  ✅ completed ok=${event.result.ok} turns=${event.result.numTurns} ` +
              `cost=$${event.result.costUsd.toFixed(4)} ${event.result.durationMs}ms`,
          );
          if (event.result.text) console.log(`     결과: ${event.result.text}`);
          if (event.result.errors.length) console.log(`     오류: ${event.result.errors.join('; ')}`);
          break;
        case 'error':
          console.log(`  ❌ error: ${event.message}`);
          break;
      }
    }
  } finally {
    await rm(workdir, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error('[poc] 실패:', error);
  process.exitCode = 1;
});
