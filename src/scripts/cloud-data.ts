import { cloudAvailable, getCloud, withTimeout } from '../cloud';
import type { IndexDoc } from './search-core';

// 云端文章索引（public.posts）的读取与降级：
// - 云端可用（WorkBuddy 发布域 / 本地预览）时，列表与搜索都实时读数据库；
// - 云端不可用（GitHub Pages、被拒绝的来源、断网、超时、表为空）时，自动退回构建期生成的
//   /search-index.json，界面功能不降级，只把数据来源标记为 local。

export interface CloudPostRow {
  slug: string;
  title: string;
  summary: string | null;
  tags: string[] | null;
  body: string | null;
  published_at: string;
  minutes: number;
  pinned: boolean;
  has_static: boolean;
}

export type DocsSource = 'cloud' | 'local';

const COLUMNS = 'slug,title,summary,tags,body,published_at,minutes,pinned,has_static';

/** 读取全部文章行：置顶优先 → 发布日期倒序 → slug 升序（与构建期列表排序一致） */
export async function fetchCloudPosts(): Promise<CloudPostRow[]> {
  const cloud = await getCloud();
  const { data, error } = await cloud.database
    .from('posts')
    .select(COLUMNS)
    .order('pinned', { ascending: false })
    .order('published_at', { ascending: false })
    .order('slug', { ascending: true });

  if (error) throw error;
  return (data ?? []) as CloudPostRow[];
}

export function rowToDoc(row: CloudPostRow): IndexDoc {
  return {
    slug: row.slug,
    url: `/posts/${row.slug}/`,
    title: row.title,
    summary: row.summary ?? '',
    tags: Array.isArray(row.tags) ? row.tags : [],
    date: String(row.published_at).slice(0, 10),
    minutes: row.minutes,
    body: row.body ?? '',
  };
}

async function fetchStaticDocs(indexUrl: string): Promise<IndexDoc[]> {
  const res = await fetch(indexUrl);
  if (!res.ok) throw new Error(`static index responded ${res.status}`);
  const data = (await res.json()) as { docs?: IndexDoc[] };
  return Array.isArray(data.docs) ? data.docs : [];
}

/**
 * 取搜索/列表用的文档：
 * 1. 云端可用且已同步过文章（has_static=true）→ 用云端数据；
 * 2. 云端失败或为空 → 退回静态索引；
 * 3. 两者都失败才抛出，由调用方给出明确错误提示。
 */
export async function loadDocs(indexUrl: string): Promise<{ docs: IndexDoc[]; source: DocsSource }> {
  if (cloudAvailable()) {
    try {
      const rows = await withTimeout(fetchCloudPosts());
      const docs = rows.filter((row) => row.has_static !== false).map(rowToDoc);
      if (docs.length > 0) return { docs, source: 'cloud' };
    } catch {
      // 云端不可用：继续尝试静态索引，由调用方按 source 决定提示
    }
  }

  try {
    const docs = await fetchStaticDocs(indexUrl);
    return { docs, source: 'local' };
  } catch (err) {
    // 云端与静态索引都不可用
    throw err;
  }
}
