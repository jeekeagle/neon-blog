import { searchDocs, type IndexDoc, type SearchHit } from './search-core';
import { loadDocs } from './cloud-data';
import { appendHighlighted, withBase } from './dom-utils';

// 顶栏搜索胶囊：输入即搜（120ms 防抖），结果浮层展示前 8 条；Ctrl/Cmd+K 唤起。

const box = document.querySelector<HTMLElement>('[data-search]');

if (box) {
  const input = box.querySelector<HTMLInputElement>('#search-input')!;
  const panel = box.querySelector<HTMLElement>('#search-panel')!;
  const resultsEl = box.querySelector<HTMLElement>('[data-search-results]')!;
  const footEl = box.querySelector<HTMLElement>('[data-search-foot]')!;
  const kbd = box.querySelector<HTMLElement>('[data-search-kbd]');
  const indexUrl = box.dataset.indexUrl!;
  const searchUrl = box.dataset.searchUrl!;

  if (/Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent)) {
    if (kbd) kbd.textContent = '⌘ K';
  }

  let docs: IndexDoc[] | null = null;
  let loading: Promise<IndexDoc[]> | null = null;
  let timer: number | undefined;
  let items: HTMLAnchorElement[] = [];
  let active = -1;
  let composing = false;

  // 优先读云端文章索引（public.posts），失败时自动退回静态 /search-index.json
  const loadIndex = (): Promise<IndexDoc[]> => {
    if (docs) return Promise.resolve(docs);
    if (!loading) {
      loading = loadDocs(indexUrl)
        .then(({ docs: list, source }) => {
          docs = list;
          box.dataset.searchSource = source;
          return list;
        })
        .catch((err) => {
          loading = null;
          throw err;
        });
    }
    return loading;
  };

  const setOpen = (open: boolean) => {
    panel.hidden = !open;
    input.setAttribute('aria-expanded', String(open));
  };

  const clearList = () => {
    resultsEl.replaceChildren();
    footEl.replaceChildren();
    footEl.hidden = true;
    items = [];
    active = -1;
  };

  const showNote = (text: string, extraClass = '') => {
    clearList();
    const note = document.createElement('p');
    note.className = `search-note ${extraClass}`.trim();
    note.textContent = text;
    resultsEl.appendChild(note);
  };

  const setActive = (idx: number) => {
    if (active >= 0 && items[active]) items[active].classList.remove('is-active');
    active = idx;
    if (active >= 0 && items[active]) {
      items[active].classList.add('is-active');
      items[active].scrollIntoView({ block: 'nearest' });
    }
  };

  const buildItem = (hit: SearchHit, terms: string[], idx: number): HTMLAnchorElement => {
    const a = document.createElement('a');
    a.className = 'sr-item';
    a.href = withBase(hit.doc.url);

    const title = document.createElement('span');
    title.className = 'sr-title';
    appendHighlighted(title, hit.doc.title, terms);

    const snippet = document.createElement('span');
    snippet.className = 'sr-snippet';
    appendHighlighted(snippet, hit.snippet, terms);

    const meta = document.createElement('span');
    meta.className = 'sr-meta';
    meta.textContent = [hit.doc.date, ...hit.doc.tags.map((t) => `#${t}`)].join(' · ');

    a.append(title, snippet, meta);
    a.addEventListener('pointerenter', () => setActive(idx));
    return a;
  };

  const render = async (raw: string) => {
    const q = raw.trim();
    if (!q) {
      showNote('输入关键词搜索标题、摘要与正文；空格分隔多个关键词。');
      return;
    }
    if (!docs) showNote('正在加载搜索索引…');
    let all: IndexDoc[];
    try {
      all = await loadIndex();
    } catch {
      showNote('搜索服务暂不可用（云端与本地索引均不可达），请检查网络后重试。');
      return;
    }
    if (input.value.trim() !== q) return; // 输入已变化，丢弃过期结果

    const { terms, hits } = searchDocs(all, q);
    if (hits.length === 0) {
      showNote('没有找到相关文章，换个关键词试试。', 'search-note--empty');
      return;
    }

    clearList();
    hits.slice(0, 8).forEach((hit, idx) => {
      const item = buildItem(hit, terms, idx);
      item.id = `sr-opt-${idx}`;
      resultsEl.appendChild(item);
      items.push(item);
    });

    footEl.hidden = false;
    const more = document.createElement('a');
    more.className = 'sr-all';
    more.href = `${searchUrl}?q=${encodeURIComponent(q)}`;
    more.textContent =
      hits.length > 1 ? `查看全部 ${hits.length} 条结果 →` : '在搜索页查看这条结果 →';
    footEl.appendChild(more);
  };

  const run = () => {
    void render(input.value);
  };

  const closeMobileSearch = () => {
    if (!document.body.classList.contains('search-open')) return;
    document.body.classList.remove('search-open');
    document.querySelector('[data-search-toggle]')?.setAttribute('aria-expanded', 'false');
  };

  input.addEventListener('focus', () => {
    setOpen(true);
    run();
  });

  input.addEventListener('input', () => {
    if (composing) return;
    setOpen(true);
    window.clearTimeout(timer);
    timer = window.setTimeout(run, 120);
  });

  input.addEventListener('compositionstart', () => {
    composing = true;
  });
  input.addEventListener('compositionend', () => {
    composing = false;
    window.clearTimeout(timer);
    timer = window.setTimeout(run, 60);
  });

  input.addEventListener('keydown', (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (panel.hidden || items.length === 0) return;
      event.preventDefault();
      if (event.key === 'ArrowDown') setActive((active + 1) % items.length);
      else setActive(active <= 0 ? items.length - 1 : active - 1);
      return;
    }
    if (event.key === 'Enter') {
      if (composing) return;
      if (active >= 0 && items[active]) {
        event.preventDefault();
        window.location.href = items[active].href;
        return;
      }
      const q = input.value.trim();
      if (q) {
        event.preventDefault();
        window.location.href = `${searchUrl}?q=${encodeURIComponent(q)}`;
      }
      return;
    }
    if (event.key === 'Escape') {
      setOpen(false);
      closeMobileSearch();
      input.blur();
    }
  });

  document.addEventListener('pointerdown', (event) => {
    if (!panel.hidden && !box.contains(event.target as Node)) setOpen(false);
  });

  document.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      document.body.classList.add('search-open');
      document.querySelector('[data-search-toggle]')?.setAttribute('aria-expanded', 'true');
      input.focus();
      input.select();
    }
  });

  const toggle = document.querySelector<HTMLButtonElement>('[data-search-toggle]');
  toggle?.addEventListener('click', () => {
    const open = !document.body.classList.contains('search-open');
    document.body.classList.toggle('search-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    if (open) {
      input.focus();
    } else {
      setOpen(false);
    }
  });

  window.addEventListener('pageshow', () => {
    setOpen(false);
  });
}
