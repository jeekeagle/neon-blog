export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** 把 text 写进 el，并把命中的关键词包进 <mark>（不拼 HTML 字符串，避免注入） */
export function appendHighlighted(el: HTMLElement, text: string, terms: string[]): void {
  const clean = terms.map((t) => t.trim()).filter(Boolean);
  if (clean.length === 0) {
    el.textContent = text;
    return;
  }
  const pattern = new RegExp(
    `(${clean
      .slice()
      .sort((a, b) => b.length - a.length)
      .map(escapeRegExp)
      .join('|')})`,
    'gi',
  );
  const lowerTerms = new Set(clean.map((t) => t.toLowerCase()));
  const parts = text.split(pattern);
  for (const part of parts) {
    if (!part) continue;
    if (lowerTerms.has(part.toLowerCase())) {
      const mark = document.createElement('mark');
      mark.textContent = part;
      el.appendChild(mark);
    } else {
      el.appendChild(document.createTextNode(part));
    }
  }
}

/** 部署 base（根路径为 ''，GitHub Pages 为 '/neon-blog'） */
export function siteBase(): string {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="site-base"]');
  return (meta?.content ?? '').replace(/\/+$/, '');
}

export function withBase(path: string): string {
  return `${siteBase()}${path.startsWith('/') ? path : `/${path}`}`;
}
