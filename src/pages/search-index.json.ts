import type { APIRoute } from 'astro';
import {
  getPublishedPosts,
  formatDate,
  getSummary,
  plainText,
  readingMinutes,
} from '../lib/posts';

// 构建期生成搜索索引：每篇一条，正文为纯文本（已剔除代码块与 SVG）。
export const GET: APIRoute = async () => {
  const posts = await getPublishedPosts();
  const docs = posts.map((post) => ({
    slug: post.id,
    url: `/posts/${post.id}/`,
    title: post.data.title,
    summary: getSummary(post),
    tags: post.data.tags,
    date: formatDate(post.data.date),
    pinned: post.data.pinned,
    minutes: readingMinutes(post.body ?? ''),
    body: plainText(post.body ?? ''),
  }));

  return new Response(JSON.stringify({ docs }), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
