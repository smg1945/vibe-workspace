import { useEffect, useMemo, useState } from 'react';
import {
  addMemoryNote,
  dispatchCard,
  fetchHealth,
  fetchMemory,
  planCard,
  scanQuality,
} from './api';
import type {
  AgentEvent,
  Card,
  CardStatus,
  MemoryData,
  MemoryNode,
  Trust5Badge,
} from './types';

const STATUS_LABEL: Record<CardStatus, string> = {
  draft: 'draft',
  planned: 'ready',
  running: 'run',
  done: 'done',
  error: 'err',
};

const STATUS_COLOR: Record<CardStatus, string> = {
  draft: 'var(--color-faint)',
  planned: 'var(--color-muted)',
  running: 'var(--color-amber)',
  done: 'var(--color-green)',
  error: 'var(--color-red)',
};

const BADGE_COLOR: Record<Trust5Badge['status'], string> = {
  pass: 'var(--color-green)',
  warn: 'var(--color-amber)',
  fail: 'var(--color-red)',
  unknown: 'var(--color-faint)',
};

let specCounter = 1;

type View = 'workspace' | 'memory';

export function App() {
  const [cards, setCards] = useState<Card[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [backend, setBackend] = useState('…');
  const [view, setView] = useState<View>('workspace');
  const [memory, setMemory] = useState<MemoryData | null>(null);
  const [showReview, setShowReview] = useState(true);

  useEffect(() => {
    fetchHealth().then((h) => setBackend(h.backend)).catch(() => setBackend('offline'));
  }, []);
  useEffect(() => {
    if (view === 'memory' && !memory) fetchMemory().then(setMemory).catch(() => setMemory(null));
  }, [view, memory]);

  const selected = cards.find((c) => c.id === selectedId) ?? null;

  function patchCard(id: string, patch: Partial<Card>) {
    setCards((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  }

  async function handleCreate(input: {
    title: string;
    description: string;
    specId: string;
    cwd: string;
    coverage?: number;
    isNewFeature: boolean;
  }) {
    const id = crypto.randomUUID();
    setCards((prev) => [{ ...input, id, status: 'draft', events: [] }, ...prev]);
    setSelectedId(id);
    try {
      const plan = await planCard({
        id,
        title: input.title,
        description: input.description,
        cwd: input.cwd,
        specId: input.specId,
        created: new Date().toISOString().slice(0, 10),
        isNewFeature: input.isNewFeature,
        hasExistingCode: !input.isNewFeature,
        existingCoverage: input.coverage,
      });
      patchCard(id, { plan, status: 'planned' });
    } catch {
      patchCard(id, { status: 'error' });
    }
  }

  async function handleDispatch(card: Card) {
    patchCard(card.id, { status: 'running', events: [], trust5: undefined });
    const collected: AgentEvent[] = [];
    try {
      await dispatchCard(
        {
          id: card.id,
          title: card.title,
          description: card.description,
          cwd: card.cwd,
          specId: card.specId,
          created: new Date().toISOString().slice(0, 10),
          isNewFeature: card.isNewFeature,
          hasExistingCode: !card.isNewFeature,
          existingCoverage: card.coverage,
        },
        (event) => {
          collected.push(event);
          patchCard(card.id, { events: [...collected] });
        },
      );
      const last = collected[collected.length - 1];
      const ok = last?.type === 'completed' && last.result.ok;
      patchCard(card.id, { status: ok ? 'done' : 'error' });
      const { score } = await scanQuality(card.cwd);
      patchCard(card.id, { trust5: score });
    } catch {
      patchCard(card.id, { status: 'error' });
    }
  }

  async function handleDispatchAll() {
    const targets = cards.filter((c) => c.plan && c.status !== 'running');
    await Promise.all(targets.map((c) => handleDispatch(c)));
  }

  async function handleAddNote(name: string, content: string) {
    setMemory(await addMemoryNote(name, content));
  }

  const dispatchable = cards.filter((c) => c.plan && c.status !== 'running').length;
  const running = cards.filter((c) => c.status === 'running').length;

  return (
    <div className="flex h-full flex-col">
      <TopBar
        backend={backend}
        cardCount={cards.length}
        running={running}
        view={view}
        onView={setView}
        showReview={showReview}
        onToggleReview={() => setShowReview((s) => !s)}
      />
      {view === 'workspace' ? (
        <div className="flex min-h-0 flex-1">
          <SessionRail
            cards={cards}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onCreate={handleCreate}
            onDispatchAll={handleDispatchAll}
            dispatchable={dispatchable}
          />
          <AgentGrid cards={cards} selectedId={selectedId} onSelect={setSelectedId} onDispatch={handleDispatch} />
          {showReview && selected && <ReviewPanel card={selected} onClose={() => setShowReview(false)} />}
        </div>
      ) : (
        <MemoryView memory={memory} onAddNote={handleAddNote} onRefresh={() => fetchMemory().then(setMemory)} />
      )}
    </div>
  );
}

function TopBar({
  backend,
  cardCount,
  running,
  view,
  onView,
  showReview,
  onToggleReview,
}: {
  backend: string;
  cardCount: number;
  running: number;
  view: View;
  onView: (v: View) => void;
  showReview: boolean;
  onToggleReview: () => void;
}) {
  const online = backend !== 'offline' && backend !== '…';
  return (
    <header className="flex items-center gap-4 border-b border-edge bg-head px-3 py-1.5 text-[11px]">
      <div className="flex items-center gap-1.5">
        <Dot c="#ff5f57" />
        <Dot c="#febc2e" />
        <Dot c="#28c840" />
      </div>
      <span className="font-semibold text-amber">◆ vibe</span>
      <span className="text-faint">workspace · console</span>
      <nav className="ml-2 flex gap-3">
        {(['workspace', 'memory'] as const).map((v) => (
          <button
            key={v}
            onClick={() => onView(v)}
            className={`border-b transition ${view === v ? 'border-amber text-ink' : 'border-transparent text-muted hover:text-ink'}`}
          >
            {v === 'workspace' ? 'grid' : 'memory'}
          </button>
        ))}
      </nav>
      <div className="ml-auto flex items-center gap-4 text-muted">
        {view === 'workspace' && (
          <button onClick={onToggleReview} className={`transition hover:text-ink ${showReview ? 'text-ink' : ''}`}>
            [review]
          </button>
        )}
        <span>
          cards <span className="text-ink">{cardCount}</span>
          {running > 0 && <span className="text-amber"> · {running} run</span>}
        </span>
        <span className="flex items-center gap-1.5">
          <span className={`inline-block h-1.5 w-1.5 rounded-full ${online ? 'blink' : ''}`} style={{ background: online ? 'var(--color-green)' : 'var(--color-faint)' }} />
          {backend}
        </span>
      </div>
    </header>
  );
}

function Dot({ c }: { c: string }) {
  return <span className="inline-block h-2.5 w-2.5 rounded-full opacity-90" style={{ background: c }} />;
}

/* ── 좌측 세션 레일 ───────────────────────────────────────── */
function SessionRail({
  cards,
  selectedId,
  onSelect,
  onCreate,
  onDispatchAll,
  dispatchable,
}: {
  cards: Card[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onCreate: (input: { title: string; description: string; specId: string; cwd: string; coverage?: number; isNewFeature: boolean }) => void;
  onDispatchAll: () => void;
  dispatchable: number;
}) {
  const [open, setOpen] = useState(true);
  return (
    <aside className="flex w-60 min-w-60 flex-col border-r border-edge bg-base">
      <RailHeader>
        sessions
        <button
          onClick={onDispatchAll}
          disabled={dispatchable === 0}
          className="ml-auto text-amber transition enabled:hover:text-ink disabled:text-faint"
        >
          run all ({dispatchable})
        </button>
      </RailHeader>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <button
          onClick={() => setOpen((o) => !o)}
          className="flex w-full items-center gap-1 border-b border-edge px-2.5 py-1.5 text-left text-muted hover:text-ink"
        >
          <span className="text-amber">{open ? '▾' : '▸'}</span> new session
        </button>
        {open && <NewCardForm onCreate={onCreate} />}
        <div>
          {cards.length === 0 && <p className="px-2.5 py-4 text-center text-[11px] text-faint">no sessions yet</p>}
          {cards.map((card) => (
            <SessionItem key={card.id} card={card} active={card.id === selectedId} onClick={() => onSelect(card.id)} />
          ))}
        </div>
      </div>
    </aside>
  );
}

function NewCardForm({
  onCreate,
}: {
  onCreate: (input: { title: string; description: string; specId: string; cwd: string; coverage?: number; isNewFeature: boolean }) => void;
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [specId, setSpecId] = useState('SPEC-CORE-001');
  const [cwd, setCwd] = useState('.');
  const [coverage, setCoverage] = useState('');
  const [isNewFeature, setIsNewFeature] = useState(true);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;
    onCreate({
      title: title.trim(),
      description: description.trim(),
      specId: specId.trim() || 'SPEC-CORE-001',
      cwd: cwd.trim() || '.',
      coverage: coverage.trim() ? Number(coverage) : undefined,
      isNewFeature,
    });
    setTitle('');
    setDescription('');
    setSpecId(`SPEC-CORE-${String(++specCounter).padStart(3, '0')}`);
    setCoverage('');
  }

  return (
    <form onSubmit={submit} className="space-y-1.5 border-b border-edge bg-pane px-2.5 py-2.5">
      <Input value={title} onChange={setTitle} placeholder="title" />
      <textarea
        className={`${inputCls} h-14 resize-none`}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="EARS 문장 (WHEN …, the system SHALL …)"
      />
      <div className="grid grid-cols-2 gap-1.5">
        <Input value={specId} onChange={setSpecId} placeholder="SPEC id" />
        <Input value={cwd} onChange={setCwd} placeholder="cwd" />
      </div>
      <div className="flex items-center gap-2">
        <input className={`${inputCls} flex-1`} value={coverage} onChange={(e) => setCoverage(e.target.value)} placeholder="cov %" inputMode="numeric" />
        <label className="flex items-center gap-1.5 text-[11px] text-muted">
          <input type="checkbox" checked={isNewFeature} onChange={(e) => setIsNewFeature(e.target.checked)} className="accent-amber" />
          new
        </label>
      </div>
      <button type="submit" className="w-full border border-amber/70 py-1 text-amber transition hover:bg-amber hover:text-base">
        + create · draft SPEC
      </button>
    </form>
  );
}

function SessionItem({ card, active, onClick }: { card: Card; active: boolean; onClick: () => void }) {
  const method = card.plan?.methodology.methodology;
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-2 border-b border-edge px-2.5 py-1.5 text-left transition ${
        active ? 'bg-pane' : 'hover:bg-pane/60'
      }`}
      style={active ? { boxShadow: 'inset 2px 0 0 var(--color-amber)' } : undefined}
    >
      <span className={`inline-block h-1.5 w-1.5 rounded-full ${card.status === 'running' ? 'blink' : ''}`} style={{ background: STATUS_COLOR[card.status] }} />
      <span className="min-w-0 flex-1 truncate text-[11px] text-ink">{card.title}</span>
      {method && <span className="text-[10px]" style={{ color: method === 'TDD' ? 'var(--color-green)' : 'var(--color-amber)' }}>{method}</span>}
    </button>
  );
}

/* ── 에이전트 그리드 (터미널 페인) ────────────────────────── */
function AgentGrid({
  cards,
  selectedId,
  onSelect,
  onDispatch,
}: {
  cards: Card[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onDispatch: (card: Card) => void;
}) {
  const tiles = cards.filter((c) => c.plan);
  return (
    <main className="min-h-0 flex-1 overflow-y-auto bg-base p-2">
      {tiles.length === 0 ? (
        <div className="flex h-full items-center justify-center text-faint">
          create a session → agent terminals appear here
        </div>
      ) : (
        <div className="grid auto-rows-[minmax(200px,auto)] grid-cols-1 gap-2 md:grid-cols-2 2xl:grid-cols-3">
          {tiles.map((card) => (
            <TerminalPane key={card.id} card={card} active={card.id === selectedId} onSelect={() => onSelect(card.id)} onDispatch={() => onDispatch(card)} />
          ))}
        </div>
      )}
    </main>
  );
}

function TerminalPane({ card, active, onSelect, onDispatch }: { card: Card; active: boolean; onSelect: () => void; onDispatch: () => void }) {
  const running = card.status === 'running';
  const started = card.events.find((e) => e.type === 'started');
  const model = started?.type === 'started' ? started.model : null;
  return (
    <div
      onClick={onSelect}
      className={`flex cursor-pointer flex-col overflow-hidden rounded-[3px] border bg-pane transition ${active ? 'border-amber' : 'border-edge hover:border-edge2'}`}
    >
      {/* header */}
      <div className="flex items-center gap-2 border-b border-edge bg-head px-2 py-1 text-[11px]">
        <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ background: STATUS_COLOR[card.status] }} />
        <span className="text-amber">claude-agent</span>
        <span className="truncate text-muted">· {card.title}</span>
        <span className="ml-1 rounded-[2px] border border-edge2 px-1 text-[10px] text-faint">{card.specId}</span>
        <div className="ml-auto flex items-center gap-2 text-faint">
          <span className="hidden sm:inline">⤢ ⚙</span>
          <button
            onClick={(e) => { e.stopPropagation(); onDispatch(); }}
            disabled={running}
            className="border border-amber/60 px-1.5 text-amber transition enabled:hover:bg-amber enabled:hover:text-base disabled:border-faint disabled:text-faint"
          >
            {running ? '···' : '▶'}
          </button>
        </div>
      </div>

      {/* terminal body */}
      <div className="min-h-24 flex-1 overflow-y-auto px-2 py-1.5 text-[11px] leading-[1.5]">
        {model !== undefined && started && (
          <div className="mb-1.5 border-l-2 border-amber bg-amber/10 px-2 py-1 text-amber">
            ▟▙ claude-agent · {model ?? 'default'}
          </div>
        )}
        {card.events.length === 0 ? (
          <p className="text-faint">$ awaiting dispatch<span className="blink text-amber">▋</span></p>
        ) : (
          <div className="space-y-0.5">
            {card.events.map((event, i) => (
              <TermLine key={i} event={event} />
            ))}
            {running && <p className="text-amber blink">▋</p>}
          </div>
        )}
      </div>

      {/* status footer */}
      {card.plan && <StatusLine card={card} model={model} />}
    </div>
  );
}

function TermLine({ event }: { event: AgentEvent }) {
  switch (event.type) {
    case 'started':
      return null; // 배너로 대체
    case 'assistant-text':
      return <pre className="whitespace-pre-wrap break-words text-ink/75">{event.text}</pre>;
    case 'tool-use':
      return (
        <p style={{ color: 'var(--color-blue)' }}>
          <span className="text-faint">›</span> {event.tool}
        </p>
      );
    case 'completed':
      return (
        <p style={{ color: event.result.ok ? 'var(--color-green)' : 'var(--color-red)' }}>
          {event.result.ok ? '✓' : '✕'} done · {event.result.numTurns}t · ${event.result.costUsd.toFixed(4)} · {event.result.durationMs}ms
          {event.result.errors.length > 0 && ` · ${event.result.errors.join('; ')}`}
        </p>
      );
    case 'error':
      return <p style={{ color: 'var(--color-red)' }}>✕ {event.message}</p>;
  }
}

function StatusLine({ card, model }: { card: Card; model: string | null | undefined }) {
  const method = card.plan!.methodology;
  const lit = card.status === 'running' || card.status === 'done';
  const litColor = card.status === 'done' ? 'var(--color-green)' : 'var(--color-amber)';
  return (
    <div className="flex items-center gap-2 border-t border-edge bg-head px-2 py-1 text-[10px]">
      <span style={{ color: method.methodology === 'TDD' ? 'var(--color-green)' : 'var(--color-amber)' }}>{method.methodology}</span>
      <span className="flex gap-1 text-faint">
        {method.phases.map((p, i) => (
          <span key={p}>
            <span style={{ color: lit ? litColor : 'var(--color-faint)' }} className={card.status === 'running' ? 'blink' : ''}>{p}</span>
            {i < method.phases.length - 1 && <span className="text-faint"> → </span>}
          </span>
        ))}
      </span>
      <span className="ml-auto text-faint">{model ?? card.cwd}</span>
    </div>
  );
}

/* ── 리뷰 패널 (슬림 드로어) ──────────────────────────────── */
function ReviewPanel({ card, onClose }: { card: Card; onClose: () => void }) {
  return (
    <aside className="flex w-72 min-w-72 flex-col border-l border-edge bg-base">
      <RailHeader>
        review · {card.specId}
        <button onClick={onClose} className="ml-auto text-faint hover:text-ink">✕</button>
      </RailHeader>
      <div className="min-h-0 flex-1 overflow-y-auto px-2.5 py-2">
        <Trust5Block card={card} />
        <SpecBlock card={card} />
      </div>
    </aside>
  );
}

function Trust5Block({ card }: { card: Card }) {
  return (
    <div className="mb-3">
      <div className="mb-1.5 flex items-center justify-between text-[10px] uppercase tracking-wider text-faint">
        <span>trust 5 · scanned</span>
        {card.trust5 && (
          <span style={{ color: BADGE_COLOR[card.trust5.overall === 'pass' ? 'pass' : card.trust5.overall === 'warn' ? 'warn' : 'fail'] }}>
            {card.trust5.overall} {card.trust5.passed}/{card.trust5.total}
          </span>
        )}
      </div>
      {card.trust5 ? (
        <div className="border border-edge">
          {card.trust5.badges.map((b, i) => (
            <div key={b.key} className={`flex items-center gap-2 px-2 py-1 text-[11px] ${i > 0 ? 'border-t border-edge' : ''}`}>
              <span style={{ color: BADGE_COLOR[b.status] }}>{b.status === 'pass' ? '✓' : b.status === 'fail' ? '✕' : b.status === 'warn' ? '!' : '·'}</span>
              <span className="w-16 text-ink">{b.label}</span>
              <span className="min-w-0 flex-1 truncate text-right text-faint">{b.detail}</span>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-[11px] text-faint">dispatch → scan coverage/commit</p>
      )}
    </div>
  );
}

function SpecBlock({ card }: { card: Card }) {
  return (
    <div>
      <div className="mb-1.5 text-[10px] uppercase tracking-wider text-faint">spec draft</div>
      {card.plan ? (
        <>
          <p className="mb-1.5 text-[11px] text-muted">{card.plan.methodology.reason}</p>
          <pre className="max-h-[45vh] overflow-auto border border-edge bg-pane p-2 text-[10px] leading-[1.5] text-ink/70">{card.plan.specMarkdown}</pre>
        </>
      ) : (
        <p className="text-[11px] text-faint">generating…</p>
      )}
    </div>
  );
}

/* ── 메모리 그래프 ────────────────────────────────────────── */
function MemoryView({
  memory,
  onAddNote,
  onRefresh,
}: {
  memory: MemoryData | null;
  onAddNote: (name: string, content: string) => void;
  onRefresh: () => void;
}) {
  return (
    <div className="flex min-h-0 flex-1">
      <section className="flex min-h-0 flex-1 flex-col bg-base">
        <RailHeader>
          knowledge graph
          <button onClick={onRefresh} className="ml-auto text-muted hover:text-ink">↻ refresh</button>
        </RailHeader>
        <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-4">
          {memory && memory.graph.nodes.length > 0 ? (
            <GraphCanvas nodes={memory.graph.nodes} edges={memory.graph.edges} />
          ) : (
            <p className="text-faint">no notes · add one and link with [[wikilinks]]</p>
          )}
        </div>
      </section>
      <MemorySidebar memory={memory} onAddNote={onAddNote} />
    </div>
  );
}

function GraphCanvas({ nodes, edges }: { nodes: MemoryNode[]; edges: { from: string; to: string }[] }) {
  const [hover, setHover] = useState<string | null>(null);
  const size = 560;
  const cx = size / 2;
  const cy = size / 2;
  const radius = size / 2 - 80;

  const pos = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    const n = nodes.length;
    nodes.forEach((node, i) => {
      const a = n === 1 ? -Math.PI / 2 : (i / n) * Math.PI * 2 - Math.PI / 2;
      map.set(node.name, { x: cx + radius * Math.cos(a), y: cy + radius * Math.sin(a) });
    });
    return map;
  }, [nodes, cx, cy, radius]);

  const connected = (name: string) =>
    hover === null || hover === name || edges.some((e) => (e.from === hover && e.to === name) || (e.to === hover && e.from === name));

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="max-h-full w-full max-w-[560px]" role="img" aria-label="knowledge graph">
      {edges.map((e, i) => {
        const a = pos.get(e.from);
        const b = pos.get(e.to);
        if (!a || !b) return null;
        const on = hover === null || hover === e.from || hover === e.to;
        return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--color-amber)" strokeWidth={on ? 1.2 : 0.5} strokeOpacity={on ? 0.5 : 0.12} />;
      })}
      {nodes.map((node) => {
        const p = pos.get(node.name)!;
        const r = 6 + Math.min(node.degree, 6) * 2.2;
        const dim = !connected(node.name);
        const color = node.exists ? 'var(--color-amber)' : 'var(--color-faint)';
        return (
          <g key={node.name} transform={`translate(${p.x} ${p.y})`} onMouseEnter={() => setHover(node.name)} onMouseLeave={() => setHover(null)} style={{ cursor: 'pointer', opacity: dim ? 0.25 : 1, transition: 'opacity .15s' }}>
            <circle r={r} fill={node.exists ? 'color-mix(in srgb, var(--color-amber) 22%, var(--color-pane))' : 'var(--color-pane)'} stroke={color} strokeWidth={1.3} strokeDasharray={node.exists ? undefined : '3 2'} />
            <text y={r + 12} textAnchor="middle" fontSize={11} fill="var(--color-ink)">{node.title}</text>
          </g>
        );
      })}
    </svg>
  );
}

function MemorySidebar({ memory, onAddNote }: { memory: MemoryData | null; onAddNote: (name: string, content: string) => void }) {
  const [name, setName] = useState('');
  const [content, setContent] = useState('');
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !content.trim()) return;
    onAddNote(name.trim(), content.trim());
    setName('');
    setContent('');
  }
  return (
    <aside className="flex w-72 min-w-72 flex-col border-l border-edge bg-base">
      <RailHeader>notes</RailHeader>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <form onSubmit={submit} className="space-y-1.5 border-b border-edge bg-pane px-2.5 py-2.5">
          <Input value={name} onChange={setName} placeholder="slug (auth-notes)" />
          <textarea className={`${inputCls} h-24 resize-none`} value={content} onChange={(e) => setContent(e.target.value)} placeholder={'# 제목\n[[wikilink]] 로 연결'} />
          <button type="submit" className="w-full border border-amber/70 py-1 text-amber transition hover:bg-amber hover:text-base">+ save note</button>
        </form>
        <div>
          {memory?.notes.map((note) => (
            <div key={note.name} className="border-b border-edge px-2.5 py-1.5">
              <div className="truncate text-[11px] text-ink">{note.title}</div>
              <div className="mt-0.5 flex flex-wrap gap-1 text-[10px] text-faint">
                <span>{note.name}</span>
                {note.links.map((l) => (
                  <span key={l} className="text-amber">[[{l}]]</span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}

/* ── 프리미티브 ───────────────────────────────────────────── */
function RailHeader({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 border-b border-edge bg-head px-2.5 py-1.5 text-[11px] uppercase tracking-wider text-muted">
      {children}
    </div>
  );
}

function Input({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return <input className={inputCls} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />;
}

const inputCls =
  'w-full rounded-[2px] border border-edge bg-base px-2 py-1 text-[11px] text-ink placeholder:text-faint outline-none focus:border-amber';
