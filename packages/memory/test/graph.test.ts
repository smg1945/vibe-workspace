import { describe, expect, test } from 'vitest';
import { parseWikiLinks, parseNote, buildMemoryGraph } from '../src/index.js';

describe('parseWikiLinks', () => {
  test('[[target]]들을 추출한다', () => {
    expect(parseWikiLinks('참고 [[auth]]와 [[jwt]] 노트')).toEqual(['auth', 'jwt']);
  });

  test('[[target|alias]]는 target만', () => {
    expect(parseWikiLinks('[[spec-format|SPEC 형식]]')).toEqual(['spec-format']);
  });

  test('중복은 제거, 공백 트림', () => {
    expect(parseWikiLinks('[[a]] [[ a ]] [[b]]')).toEqual(['a', 'b']);
  });

  test('링크 없으면 빈 배열', () => {
    expect(parseWikiLinks('링크 없는 본문')).toEqual([]);
  });
});

describe('parseNote', () => {
  test('첫 # 헤딩을 title로, 없으면 name', () => {
    expect(parseNote('auth', '# 인증 노트\n본문 [[jwt]]').title).toBe('인증 노트');
    expect(parseNote('auth', '본문만').title).toBe('auth');
  });

  test('링크를 파싱한다', () => {
    expect(parseNote('auth', '[[jwt]] [[session]]').links).toEqual(['jwt', 'session']);
  });
});

describe('buildMemoryGraph', () => {
  const notes = [
    parseNote('auth', '# 인증\n[[jwt]] 그리고 [[session]]'),
    parseNote('jwt', '# JWT\n토큰'),
  ];

  test('노트마다 노드를 만든다', () => {
    const graph = buildMemoryGraph(notes);
    const names = graph.nodes.map((n) => n.name).sort();
    expect(names).toContain('auth');
    expect(names).toContain('jwt');
  });

  test('링크마다 엣지를 만든다', () => {
    const graph = buildMemoryGraph(notes);
    expect(graph.edges).toContainEqual({ from: 'auth', to: 'jwt' });
    expect(graph.edges).toContainEqual({ from: 'auth', to: 'session' });
  });

  test('존재하지 않는 링크 대상도 ghost 노드로 포함(exists=false)', () => {
    const graph = buildMemoryGraph(notes);
    const session = graph.nodes.find((n) => n.name === 'session');
    expect(session?.exists).toBe(false);
    const jwt = graph.nodes.find((n) => n.name === 'jwt');
    expect(jwt?.exists).toBe(true);
  });

  test('degree는 노드에 연결된 엣지 수', () => {
    const graph = buildMemoryGraph(notes);
    expect(graph.nodes.find((n) => n.name === 'auth')?.degree).toBe(2);
    expect(graph.nodes.find((n) => n.name === 'jwt')?.degree).toBe(1);
  });

  test('빈 입력이면 빈 그래프', () => {
    expect(buildMemoryGraph([])).toEqual({ nodes: [], edges: [] });
  });
});
