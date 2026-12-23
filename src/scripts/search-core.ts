export interface IndexDoc {
  slug: string;
  url: string;
  title: string;
  summary: string;
  tags: string[];
  date: string;
  minutes: number;
  body: string;
}

export interface SearchHit {
  doc: IndexDoc;
  score: number;
  snippet: string;
}

/** 查询词：小写、去重、空格分隔（AND 语义） */
export function tokenizeQuery(query: string): string[] {
  return [...new Set(query.trim().toLowerCase().split(/\s+/).filter(Boolean))];
}

function countOccurrences(haystack: string, needle: string): number {
  let count = 0;
  let from = 0;
  while (true) {
    const idx = haystack.indexOf(needle, from);
    if (idx === -1) break;
    count += 1;
    from = idx + needle.length;
  }
  return count;
}

function makeSnippet(doc: IndexDoc, terms: string[]): string {
  const body = doc.body || '';
  const lower = body.toLowerCase();
  let bestIdx = -1;
  let bestTerm = '';
  for (const term of terms) {
    const idx = lower.indexOf(term);
    if (idx !== -1 && (bestIdx === -1 || idx < bestIdx)) {
      bestIdx = idx;
      bestTerm = term;
    }
  }
  if (bestIdx === -1) return doc.summary || '';
  const start = Math.max(0, bestIdx - 30);
  const end = Math.min(body.length, bestIdx + bestTerm.length + 48);
  return `${start > 0 ? '…' : ''}${body.slice(start, end)}${end < body.length ? '…' : ''}`;
}

/**
 * 纯前端检索：
 * - 标题 100 / 标签 40 / 摘要 20 / 正文 10，命中越靠前、次数越多分越高
 * - 中文不做分词，直接连续子串匹配，避免切词误差
 * - 多个关键词须全部命中（AND），同分按日期倒序
 */
export function searchDocs(
  docs: IndexDoc[],
  query: string,
): { terms: string[]; hits: SearchHit[] } {
  const terms = tokenizeQuery(query);
  if (terms.length === 0) return { terms, hits: [] };

  const hits: SearchHit[] = [];
  for (const doc of docs) {
    const title = doc.title.toLowerCase();
    const summary = (doc.summary || '').toLowerCase();
    const tags = doc.tags.map((t) => t.toLowerCase());
    const body = (doc.body || '').toLowerCase();

    let total = 0;
    let matchedAll = true;
    for (const term of terms) {
      let s = 0;
      const tIdx = title.indexOf(term);
      if (tIdx >= 0) s += 100 + Math.max(0, 20 - tIdx);
      if (tags.some((t) => t.includes(term))) s += 40;
      if (summary.includes(term)) s += 20;
      const bIdx = body.indexOf(term);
      if (bIdx >= 0) {
        s += 10;
        s += Math.min(Math.max(countOccurrences(body, term) - 1, 0), 12) * 2;
        if (bIdx < 200) s += 4;
      }
      if (s === 0) {
        matchedAll = false;
        break;
      }
      total += s;
    }
    if (!matchedAll) continue;
    hits.push({ doc, score: total, snippet: makeSnippet(doc, terms) });
  }

  hits.sort((a, b) => b.score - a.score || b.doc.date.localeCompare(a.doc.date));
  return { terms, hits };
}
