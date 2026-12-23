import { cloudAvailable, withTimeout } from '../cloud';
import { fetchCloudPosts, rowToDoc } from './cloud-data';
import type { IndexDoc } from './search-core';
import { withBase } from './dom-utils';

// 首页列表：首屏用构建期预渲染的列表，脚本随后向云端索引（public.posts）核对一次。
// 云端有差异（新增、改标题摘要、调整置顶）时用云端数据重绘列表并更新侧栏计数；
// 云端不可用或未同步时保留首屏，不打断阅读。

const root = document.querySelector<HTMLElement>('[data-home]');
const list = root?.querySelector<HTMLElement>('[data-home-list]');

function setRailCount(n: number) {
  const el = document.querySelector<HTMLElement>('.rail-link .rail-count');
  if (el) el.textContent = String(n);
}

function buildCard(doc: IndexDoc): HTMLAnchorElement {
  const a = document.createElement('a');
  a.className = 'post-item';
  a.href = withBase(doc.url);

  const top = document.createElement('span');
  top.className = 'post-item-top';
  const time = document.createElement('time');
  time.className = 'post-date';
  time.dateTime = doc.date;
  time.textContent = doc.date;
  const read = document.createElement('span');
  read.className = 'post-read';
  read.textContent = `约 ${doc.minutes} 分钟读完`;
  top.append(time, read);

  const title = document.createElement('h2');
  title.className = 'post-title';
  title.textContent = doc.title;

  const summary = document.createElement('p');
  summary.className = 'post-summary';
  summary.textContent = doc.summary;

  a.append(top, title, summary);

  if (doc.tags.length > 0) {
    const tags = document.createElement('span');
    tags.className = 'post-tags';
    for (const tag of doc.tags) {
      const pill = document.createElement('span');
      pill.className = 'tag-pill tag-pill--sm';
      pill.textContent = `#${tag}`;
      tags.appendChild(pill);
    }
    a.appendChild(tags);
  }
  return a;
}

async function refresh() {
  if (!root || !list || !cloudAvailable()) {
    if (root) root.dataset.listSource = 'local';
    return;
  }

  let docs: IndexDoc[];
  try {
    const rows = await withTimeout(fetchCloudPosts());
    docs = rows.filter((row) => row.has_static !== false).map(rowToDoc);
  } catch {
    root.dataset.listSource = 'local'; // 保留首屏列表
    return;
  }
  if (docs.length === 0) {
    root.dataset.listSource = 'local';
    return;
  }

  root.dataset.listSource = 'cloud';
  setRailCount(docs.length);

  const current = [...list.querySelectorAll<HTMLAnchorElement>('.post-item')];
  const sameHrefs =
    current.length === docs.length &&
    current.every((a, i) => a.getAttribute('href') === withBase(docs[i].url));
  const sameText =
    sameHrefs &&
    current.every((a, i) => {
      const doc = docs[i];
      const title = a.querySelector('.post-title')?.textContent ?? '';
      const summary = a.querySelector('.post-summary')?.textContent ?? '';
      const date = a.querySelector('.post-date')?.textContent ?? '';
      return title === doc.title && summary === doc.summary && date === doc.date;
    });

  if (!sameText) {
    list.replaceChildren(...docs.map(buildCard));
  }
}

if (root && list) void refresh();
