import { getCollection, type CollectionEntry } from 'astro:content';
import { u } from '../config';

export type PostEntry = CollectionEntry<'posts'>;

/** 发布日期，YYYY-MM-DD（按 UTC 输出，避免时区偏移） */
export function formatDate(date: Date): string {
  return new Date(date).toISOString().slice(0, 10);
}

export function postHref(slug: string): string {
  return u(`/posts/${slug}/`);
}

export function tagHref(tag: string): string {
  return u(`/tags/${encodeURIComponent(tag)}/`);
}

/**
 * 把 Markdown 正文压成纯文本，供摘要、阅读时长与搜索索引使用。
 * 刻意剔除代码块与 SVG —— 它们不参与检索，避免噪音。
 */
export function plainText(md: string): string {
  let s = md;
  s = s.replace(/```[\s\S]*?```/g, ' ').replace(/~~~[\s\S]*?~~~/g, ' ');
  s = s.replace(/<svg[\s\S]*?<\/svg>/gi, ' ');
  s = s.replace(/<style[\s\S]*?<\/style>/gi, ' ');
  s = s.replace(/<[^>]+>/g, ' ');
  s = s.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ');
  s = s.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');
  s = s.replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, '');
  s = s.replace(/^\s*\|?\s*:?-{2,}[:\s|-]*$/gm, ' ');
  s = s.replace(/[*_`~]/g, '');
  s = s.replace(/\|/g, ' ');
  s = s.replace(/\\([\\`*_{}[\]()#+\-.!])/g, '$1');
  s = s.replace(/&[a-z]+;/gi, ' ');
  return s.replace(/\s+/g, ' ').trim();
}

/** 中文按 350 字/分钟、西文按 180 词/分钟估算，最少 1 分钟 */
export function readingMinutes(body: string): number {
  const text = plainText(body);
  const cjk = (text.match(/[\u3400-\u9fff]/g) || []).length;
  const words = (text.match(/[A-Za-z0-9]+/g) || []).length;
  return Math.max(1, Math.round(cjk / 350 + words / 180));
}

export function truncate(text: string, max: number): string {
  const chars = [...text];
  return chars.length <= max ? text : `${chars.slice(0, max).join('')}…`;
}

/** 摘要：优先 frontmatter，缺省取正文前 84 字 */
export function getSummary(post: PostEntry): string {
  const given = post.data.summary?.trim();
  if (given) return given;
  return truncate(plainText(post.body ?? ''), 84);
}

/** 已发布文章：置顶优先，其次发布日期倒序，同日按 slug 排序 */
export async function getPublishedPosts(): Promise<PostEntry[]> {
  const posts = await getCollection('posts', ({ data }) => !data.draft);
  return posts.sort((a, b) => {
    if (a.data.pinned !== b.data.pinned) return a.data.pinned ? -1 : 1;
    const diff = new Date(b.data.date).getTime() - new Date(a.data.date).getTime();
    if (diff !== 0) return diff;
    return a.id.localeCompare(b.id);
  });
}

export async function getAllTags(): Promise<{ tag: string; count: number }[]> {
  const posts = await getPublishedPosts();
  const counts = new Map<string, number>();
  for (const post of posts) {
    for (const tag of post.data.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'zh-Hans-CN'));
}
