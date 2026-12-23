import { cloudAvailable, getCloud, withTimeout } from '../cloud';

// 文章阅读数：计数落在云端 public.post_views（公开可读、匿名只可插入），
// 同一浏览器会话内每篇文章只上报一次。仅在云服务可用的来源启用；
// GitHub Pages 等来源不显示这一项。写入或读取失败时明确提示，不静默伪装成 0。

const el = document.querySelector<HTMLElement>('[data-post-views]');

if (el && cloudAvailable()) {
  const slug = el.dataset.slug;
  if (slug) void track(el, slug);
}

function show(el: HTMLElement, text: string, state: 'ok' | 'pending' | 'error') {
  el.replaceChildren();
  const dot = document.createElement('span');
  dot.className = 'dot';
  dot.textContent = '·';
  const label = document.createElement('span');
  label.textContent = text;
  el.append(dot, label);
  el.dataset.viewState = state;
  el.hidden = false;
}

async function track(el: HTMLElement, slug: string) {
  const storageKey = `neon:post-viewed:${slug}`;
  let already = false;
  try {
    already = window.sessionStorage.getItem(storageKey) === '1';
  } catch {
    already = false;
  }

  show(el, '阅读数加载中…', 'pending');

  try {
    const cloud = await withTimeout(getCloud());

    if (!already) {
      const { error } = await withTimeout(cloud.database.from('post_views').insert({ slug }));
      if (error) throw error;
      try {
        window.sessionStorage.setItem(storageKey, '1');
      } catch {
        // 无痕模式等场景写不进 sessionStorage：本次已记录，忽略即可
      }
    }

    // 计数走数据库函数：浏览器跨域读不到 count 用的 Content-Range 响应头，
    // 而 rpc 直接返回标量数字（函数为 SECURITY INVOKER，仍受公开只读策略约束）。
    const { data: counted, error } = await withTimeout(
      cloud.database.rpc('count_post_views', { p_slug: slug }),
    );
    if (error) throw error;

    const raw = Array.isArray(counted) ? counted[0] : counted;
    const n = Number(raw);
    if (Number.isFinite(n)) {
      show(el, `阅读 ${n}`, 'ok');
      el.dataset.viewCount = String(n);
    } else {
      show(el, '阅读数暂不可用', 'error');
    }
  } catch {
    show(el, '阅读数暂不可用', 'error');
  }
}
