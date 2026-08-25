/**
 * 로컬 오케스트레이션 서버.
 *
 * 브라우저(apps/web)는 Node 전용 Claude Agent SDK를 직접 부를 수 없으므로,
 * 이 서버가 파이프라인을 HTTP로 노출한다("웹 우선(로컬 서버)" 아키텍처).
 *
 * - POST /api/plan      : 카드 → SPEC 초안 + 방법론 + 태스크
 * - POST /api/dispatch  : 카드 → 에이전트 이벤트 NDJSON 스트림
 * - POST /api/quality   : TRUST 5 라이트 스코어
 *
 * 자격증명(ANTHROPIC_API_KEY)이 있으면 실제 Claude Agent SDK로, 없으면
 * FakeAgentBackend로 흐름을 시연한다.
 */
import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises';
import { resolve, relative, isAbsolute, join, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { stream } from 'hono/streaming';
import { buildDispatchPlan, runCard, type CardInput } from '@vibe/orchestration-core';
import {
  ClaudeAgentSdkBackend,
  FakeAgentBackend,
  type AgentBackend,
} from '@vibe/agent-backend';
import {
  scoreTrust5,
  parseCoverageSummary,
  summarizeEslint,
  isConventionalCommit,
  type Trust5Input,
} from '@vibe/quality-gate';
import { parseNote, buildMemoryGraph } from '@vibe/memory';

const execFileP = promisify(execFile);

/** 리포 루트(기본: apps/server/src → ../../..). cwd/메모리 경로의 기준. */
const REPO_ROOT =
  process.env.VIBE_REPO_ROOT ??
  resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const MEMORY_DIR = process.env.VIBE_MEMORY_DIR ?? join(REPO_ROOT, '.workspace', 'memory');

function selectBackend(): { backend: AgentBackend; real: boolean } {
  const real = Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
  return { backend: real ? new ClaudeAgentSdkBackend() : new FakeAgentBackend(), real };
}

const app = new Hono();

/**
 * 로컬 전용 서버 보호(CSRF 차단): 브라우저에서 온 교차 출처 요청이 에이전트 실행이나
 * 메모리 쓰기를 트리거하지 못하도록, Origin 헤더가 있는 요청은 로컬 웹 셸 출처만 허용한다.
 * (curl 등 비브라우저 도구는 Origin이 없으므로 그대로 허용 — 로컬 개발 도구 전제)
 */
const ALLOWED_ORIGINS = new Set([
  'http://localhost:5178',
  'http://127.0.0.1:5178',
  'http://localhost:5179',
  'http://127.0.0.1:5179',
]);
app.use('*', async (c, next) => {
  const origin = c.req.header('origin');
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return c.json({ error: 'forbidden origin' }, 403);
  }
  await next();
});

app.get('/api/health', (c) => {
  const { real } = selectBackend();
  return c.json({ ok: true, backend: real ? 'claude-agent-sdk' : 'fake' });
});

app.post('/api/plan', async (c) => {
  const card = (await c.req.json()) as CardInput;
  const plan = buildDispatchPlan(card);
  return c.json(plan);
});

app.post('/api/dispatch', async (c) => {
  const card = (await c.req.json()) as CardInput;
  const { backend } = selectBackend();
  const plan = buildDispatchPlan(card);

  c.header('Content-Type', 'application/x-ndjson; charset=utf-8');
  c.header('Cache-Control', 'no-cache');
  return stream(c, async (s) => {
    try {
      for await (const event of backend.dispatch(plan.task)) {
        await s.write(JSON.stringify(event) + '\n');
      }
    } catch (error) {
      await s.write(
        JSON.stringify({
          type: 'error',
          taskId: card.id,
          message: error instanceof Error ? error.message : String(error),
        }) + '\n',
      );
    }
  });
});

app.post('/api/quality', async (c) => {
  const input = (await c.req.json()) as Trust5Input;
  return c.json(scoreTrust5(input));
});

/** 리포에서 실제 커버리지/린트/커밋 컨벤션을 읽어 TRUST 5를 산출한다. */
app.post('/api/quality/scan', async (c) => {
  const { cwd } = (await c.req.json()) as { cwd: string };
  const root = resolve(REPO_ROOT, cwd ?? '.');
  // 경로 순회 차단: 스캔 대상은 리포 루트 안으로 제한한다.
  const rel = relative(REPO_ROOT, root);
  if (rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) {
    return c.json({ error: 'cwd must stay inside the repo root' }, 400);
  }

  let coverage: number | undefined;
  try {
    const raw = JSON.parse(
      await readFile(join(root, 'coverage', 'coverage-summary.json'), 'utf8'),
    );
    coverage = parseCoverageSummary(raw);
  } catch {
    /* 커버리지 리포트 없음 → unknown */
  }

  let lint: { errors: number; warnings: number } | undefined;
  for (const rel of ['eslint-report.json', 'coverage/eslint.json']) {
    try {
      const raw = JSON.parse(await readFile(join(root, rel), 'utf8'));
      lint = summarizeEslint(raw as Array<{ errorCount?: number; warningCount?: number }>);
      break;
    } catch {
      /* 다음 후보 */
    }
  }

  let commitConventionOk: boolean | undefined;
  try {
    const { stdout } = await execFileP('git', ['-C', root, 'log', '-1', '--pretty=%s']);
    commitConventionOk = isConventionalCommit(stdout.trim());
  } catch {
    /* git 아님 → unknown */
  }

  return c.json({
    inputs: { coverage, lint, commitConventionOk, cwd: root },
    score: scoreTrust5({
      coverage,
      lintErrors: lint?.errors,
      lintWarnings: lint?.warnings,
      commitConventionOk,
    }),
  });
});

/** `.workspace/memory/*.md`를 읽어 지식 그래프를 만든다. */
async function loadMemory() {
  await mkdir(MEMORY_DIR, { recursive: true });
  const files = (await readdir(MEMORY_DIR)).filter((f) => f.endsWith('.md'));
  const notes = await Promise.all(
    files.map(async (f) =>
      parseNote(f.replace(/\.md$/, ''), await readFile(join(MEMORY_DIR, f), 'utf8')),
    ),
  );
  return {
    dir: MEMORY_DIR,
    notes: notes.map((n) => ({ name: n.name, title: n.title, links: n.links })),
    graph: buildMemoryGraph(notes),
  };
}

app.get('/api/memory', async (c) => c.json(await loadMemory()));

app.post('/api/memory', async (c) => {
  const { name, content } = (await c.req.json()) as { name: string; content: string };
  const slug = name.trim().replace(/[^\w가-힣-]+/g, '-').replace(/^-+|-+$/g, '') || 'note';
  await mkdir(MEMORY_DIR, { recursive: true });
  await writeFile(join(MEMORY_DIR, `${slug}.md`), content, 'utf8');
  return c.json(await loadMemory());
});

const port = Number(process.env.PORT ?? 5178);
const { real } = selectBackend();
// 루프백에만 바인딩: LAN의 다른 기기에서 로컬 에이전트 서버에 접근할 수 없게 한다.
serve({ fetch: app.fetch, port, hostname: '127.0.0.1' }, (info) => {
  console.log(`[server] listening on http://localhost:${info.port}`);
  console.log(`[server] agent backend: ${real ? 'claude-agent-sdk (real)' : 'fake (no credentials)'}`);
});

export { app, runCard };
