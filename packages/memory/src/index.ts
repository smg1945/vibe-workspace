/**
 * @vibe/memory — 로컬 마크다운 지식 그래프.
 *
 * `.workspace/memory/*.md` 노트를 `[[위키링크]]`로 연결한 그래프로 만든다.
 * BridgeMemory 구조 참고. 순수 함수라 브라우저·서버 공용.
 */

export interface MemoryNote {
  /** 파일명(확장자 제외) = 노드 식별자. */
  name: string;
  /** 첫 # 헤딩 또는 name. */
  title: string;
  content: string;
  /** [[...]] 링크 대상 slug들. */
  links: string[];
}

export interface MemoryNode {
  name: string;
  title: string;
  /** 실제 노트가 존재하면 true, 링크로만 참조된 ghost면 false. */
  exists: boolean;
  /** 연결된 엣지 수. */
  degree: number;
}

export interface MemoryEdge {
  from: string;
  to: string;
}

export interface MemoryGraph {
  nodes: MemoryNode[];
  edges: MemoryEdge[];
}

const WIKILINK_RE = /\[\[([^\]]+)\]\]/g;

/** 본문에서 [[target]] / [[target|alias]] 링크 대상들을 유일하게 추출한다. */
export function parseWikiLinks(content: string): string[] {
  const targets: string[] = [];
  const seen = new Set<string>();
  for (const match of content.matchAll(WIKILINK_RE)) {
    const raw = match[1];
    if (raw === undefined) continue;
    const target = (raw.split('|')[0] ?? '').trim();
    if (target && !seen.has(target)) {
      seen.add(target);
      targets.push(target);
    }
  }
  return targets;
}

/** 노트 마크다운을 구조화한다(title = 첫 H1, links = 위키링크). */
export function parseNote(name: string, content: string): MemoryNote {
  const h1 = content.match(/^#\s+(.+?)\s*$/m);
  return {
    name,
    title: h1 ? h1[1]!.trim() : name,
    content,
    links: parseWikiLinks(content),
  };
}

/** 노트 배열에서 지식 그래프를 만든다(미해결 링크는 ghost 노드). */
export function buildMemoryGraph(notes: MemoryNote[]): MemoryGraph {
  const nodes = new Map<string, MemoryNode>();

  const ensure = (name: string, real: boolean, title?: string) => {
    const existing = nodes.get(name);
    if (existing) {
      if (real) {
        existing.exists = true;
        if (title) existing.title = title;
      }
      return existing;
    }
    const node: MemoryNode = { name, title: title ?? name, exists: real, degree: 0 };
    nodes.set(name, node);
    return node;
  };

  for (const note of notes) ensure(note.name, true, note.title);

  const edges: MemoryEdge[] = [];
  for (const note of notes) {
    for (const target of note.links) {
      ensure(target, false);
      edges.push({ from: note.name, to: target });
      nodes.get(note.name)!.degree += 1;
      nodes.get(target)!.degree += 1;
    }
  }

  return { nodes: [...nodes.values()], edges };
}
