// 把文章索引同步到云端 public.posts。
//
// 用法：
//   npm run build && node scripts/sync-cloud.mjs            只生成 .sync/sync-posts.sql
//   npm run build && node scripts/sync-cloud.mjs --push     通过云 SDK 直接写入并回读校验
//
// 同步内容（两种方式一致）：
//   1) 按 slug upsert 全部文章（正文纯文本、标签、置顶、是否有预渲染详情页）；
//   2) 删除本次构建中已不存在的旧行。
//
// 权限说明：public.posts 日常只对 anon/authenticated 开放 SELECT，客户端不能写。
// 运行 --push 前需在云数据库管理端临时开放写入，推送完成后立刻收回（步骤见 README）。
// 生成的 SQL 放在 .sync/ 而不是 dist/，避免随站点一起被发布出去。

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const dist = join(root, 'dist');
const indexFile = join(dist, 'search-index.json');

if (!existsSync(indexFile)) {
  console.error('未找到 dist/search-index.json，请先运行 npm run build');
  process.exit(1);
}

const { docs = [] } = JSON.parse(readFileSync(indexFile, 'utf8'));

/** PostgreSQL 单引号字面量：标准模式下只需把单引号翻倍 */
function q(value) {
  return `'${String(value ?? '').replace(/'/g, "''")}'`;
}

function tagsLiteral(tags) {
  if (!Array.isArray(tags) || tags.length === 0) return "'{}'::text[]";
  return `ARRAY[${tags.map(q).join(', ')}]::text[]`;
}

const entries = docs.map((doc) => {
  const slug = String(doc.slug);
  return {
    slug,
    title: String(doc.title ?? ''),
    summary: String(doc.summary ?? ''),
    tags: Array.isArray(doc.tags) ? doc.tags.map(String) : [],
    body: String(doc.body ?? ''),
    date: String(doc.date ?? '').slice(0, 10),
    minutes: Math.max(1, Math.round(Number(doc.minutes) || 1)),
    pinned: doc.pinned === true,
    hasStatic: existsSync(join(dist, 'posts', slug, 'index.html')),
  };
});

const statements = [];

if (entries.length > 0) {
  const values = entries
    .map(
      (e) =>
        `  (${q(e.slug)}, ${q(e.title)}, ${q(e.summary)}, ${tagsLiteral(e.tags)}, ${q(e.body)}, ${q(e.date)}::date, ${e.minutes}, ${e.pinned}, ${e.hasStatic})`,
    )
    .join(',\n');

  statements.push(
    `INSERT INTO public.posts (slug, title, summary, tags, body, published_at, minutes, pinned, has_static) VALUES\n${values}\nON CONFLICT (slug) DO UPDATE SET\n  title = EXCLUDED.title,\n  summary = EXCLUDED.summary,\n  tags = EXCLUDED.tags,\n  body = EXCLUDED.body,\n  published_at = EXCLUDED.published_at,\n  minutes = EXCLUDED.minutes,\n  pinned = EXCLUDED.pinned,\n  has_static = EXCLUDED.has_static,\n  synced_at = now();`,
  );
  const slugs = entries.map((e) => q(e.slug)).join(', ');
  statements.push(`DELETE FROM public.posts WHERE slug NOT IN (${slugs});`);
}

const sql = statements.join('\n\n');
const outDir = join(root, '.sync');
mkdirSync(outDir, { recursive: true });
const outFile = join(outDir, 'sync-posts.sql');
writeFileSync(outFile, `${sql}\n`, 'utf8');

console.log(`已生成 ${outFile}`);
console.log(`文章 ${entries.length} 篇，SQL ${Buffer.byteLength(sql, 'utf8')} 字节`);
for (const e of entries) {
  console.log(`  - ${e.slug}  ${e.date}  tags=${e.tags.length}  has_static=${e.hasStatic}`);
}

async function pushToCloud() {
  const { CLOUD_PUBLIC_CONFIG } = await import('../src/cloud-config.ts');
  const { createWorkBuddyCloud } = await import('@tencent-ai/workbuddy-cloud-sdk');
  const cloud = createWorkBuddyCloud({
    endpoint: CLOUD_PUBLIC_CONFIG.endpoint,
    oauthRelayBaseUrl: CLOUD_PUBLIC_CONFIG.oauthRelayBaseUrl,
    publishableKey: CLOUD_PUBLIC_CONFIG.publishableKey,
  });

  if (entries.length === 0) {
    throw new Error('没有可同步的文章');
  }

  const rows = entries.map((e) => ({
    slug: e.slug,
    title: e.title,
    summary: e.summary,
    tags: e.tags,
    body: e.body,
    published_at: e.date,
    minutes: e.minutes,
    pinned: e.pinned,
    has_static: e.hasStatic,
  }));

  const { error: upsertError } = await cloud.database.from('posts').upsert(rows, { onConflict: 'slug' });
  if (upsertError) throw upsertError;

  const { data: existing, error: listError } = await cloud.database.from('posts').select('slug');
  if (listError) throw listError;
  const keep = new Set(entries.map((e) => e.slug));
  const stale = (existing ?? []).map((r) => r.slug).filter((slug) => !keep.has(slug));
  if (stale.length > 0) {
    const { error: delError } = await cloud.database.from('posts').delete().in('slug', stale);
    if (delError) throw delError;
  }

  const { data: check, error: checkError } = await cloud.database
    .from('posts')
    .select('slug,title,published_at,minutes,pinned,has_static,body')
    .order('published_at', { ascending: false });
  if (checkError) throw checkError;

  console.log(`已同步 ${rows.length} 行到云端 public.posts，清理旧行 ${stale.length} 条`);
  for (const row of check ?? []) {
    const local = entries.find((e) => e.slug === row.slug);
    const bodyOk = Boolean(local) && row.body === local.body;
    console.log(
      `  - ${row.slug}  ${String(row.published_at).slice(0, 10)}  pinned=${row.pinned}  has_static=${row.has_static}  正文校验=${bodyOk ? '一致' : '不一致'}`,
    );
  }
  if ((check ?? []).length !== entries.length) {
    throw new Error(`云端行数 ${(check ?? []).length} 与本地 ${entries.length} 不一致`);
  }
}

if (process.argv.includes('--push')) {
  await pushToCloud();
}
