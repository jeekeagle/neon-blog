import { searchDocs } from './search-core';
import { loadDocs } from './cloud-data';
import { appendHighlighted, withBase } from './dom-utils';

// 独立搜索页：从 URL 读取 q，渲染命中片段并高亮；空结果给出空态与返回入口。

const root = document.querySelector<HTMLElement>('[data-search-page]');

if (root) {
  const input = root.querySelector<HTMLInputElement>('#search-page-input')!;
  const statusEl = root.querySelector<HTMLElement>('[data-search-status]')!;
  const listEl = root.querySelector<HTMLElement>('[data-search-page-results]')!;
  const emptyEl = root.querySelector<HTMLElement>('[data-search-page-empty]')!;
  const titleEl = root.querySelector<HTMLElement>('[data-search-title]')!;
  const indexUrl = root.dataset.indexUrl!;

  const params = new URLSearchParams(window.location.search);
  const q = (params.get('q') || '').trim();
  input.value = q;

  const renderHits = (terms: string[], hits: ReturnType<typeof searchDocs>['hits']) => {
    listEl.replaceChildren();
    emptyEl.hidden = true;
    for (const hit of hits) {
      const a = document.createElement('a');
      a.className = 'post-item';
      a.href = withBase(hit.doc.url);

      const top = document.createElement('span');
      top.className = 'post-item-top';
      const time = document.createElement('time');
      time.className = 'post-date';
      time.dateTime = hit.doc.date;
      time.textContent = hit.doc.date;
      const read = document.createElement('span');
      read.className = 'post-read';
      read.textContent = `约 ${hit.doc.minutes} 分钟读完`;
      top.append(time, read);

      const heading = document.createElement('h2');
      heading.className = 'post-title';
      appendHighlighted(heading, hit.doc.title, terms);

      const summary = document.createElement('p');
      summary.className = 'post-summary';
      appendHighlighted(summary, hit.snippet, terms);

      a.append(top, heading, summary);

      if (hit.doc.tags.length > 0) {
        const tags = document.createElement('span');
        tags.className = 'post-tags';
        for (const tag of hit.doc.tags) {
          const pill = document.createElement('span');
          pill.className = 'tag-pill tag-pill--sm';
          pill.textContent = `#${tag}`;
          tags.appendChild(pill);
        }
        a.appendChild(tags);
      }

      listEl.appendChild(a);
    }
  };

  const run = async () => {
    if (!q) {
      titleEl.textContent = '搜索文章';
      statusEl.textContent = '输入关键词，搜索标题、摘要、标签与正文；空格分隔多个关键词。';
      listEl.replaceChildren();
      emptyEl.hidden = true;
      return;
    }

    titleEl.textContent = `搜索：${q}`;
    document.title = `搜索：${q} · Neon 手记`;
    statusEl.textContent = '正在搜索…';

    try {
      const { docs, source } = await loadDocs(indexUrl);
      root.dataset.searchSource = source;
      const { terms, hits } = searchDocs(docs, q);

      if (hits.length === 0) {
        statusEl.textContent = '';
        listEl.replaceChildren();
        emptyEl.hidden = false;
        const emptyText = emptyEl.querySelector<HTMLElement>('.empty-text');
        if (emptyText) {
          emptyText.textContent = `没有找到包含「${q}」的文章。换个关键词试试，或者回到全部文章里慢慢翻。`;
        }
        return;
      }

      statusEl.textContent = `${hits.length} 篇包含「${q}」的文章 · ${source === 'cloud' ? '云端索引' : '本地索引'}`;
      renderHits(terms, hits);
    } catch {
      statusEl.textContent = '搜索服务暂不可用（云端与本地索引均不可达），请检查网络后重试。';
    }
  };

  void run();
}
