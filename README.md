# Neon 手记

> 用智能体重新打理文件、工作与生活。

站点用 [Astro](https://astro.build) 静态构建，一份源码同时发布到两个地方：

| 端 | 地址 | 构建方式 |
| --- | --- | --- |
| GitHub Pages | <https://jeekeagle.github.io/neon-blog/> | 每次 push 到 `main`，由 GitHub Actions 自动构建部署（`BASE_PATH=/neon-blog`） |
| WorkBuddy 博客 | 发布后得到的分享链接 | 本地 `npm run build` 后发布 `dist/` 目录（base 为 `/`） |

文章就是 `content/posts/` 下的一份 Markdown 文件。WorkBuddy 端额外接入了云服务（PostgreSQL）：云端 `public.posts` 存文章索引（列表与搜索实时读取），`public.post_views` 记阅读数；GitHub Pages 端被数据面按 Origin 拒绝，自动退回构建期生成的 `/search-index.json`，功能不降级。

## 本地开发

```bash
npm install
npm run dev      # 本地预览
npm run build    # 生成 dist/（同时生成搜索索引与按需子集化的霞鹜文楷字体）
```

要求 Node ≥ 22.12。

## 发布一篇新文章

1. 在 `content/posts/` 新建 `<slug>.md`，文件名即链接 `/posts/<slug>/`：

   ```markdown
   ---
   title: 文章标题
   date: 2026-12-24
   summary: 列表页与搜索结果里显示的一两句话；不写则取正文前 84 字
   tags: [Neon, 智能体]
   ---

   正文……
   ```

   可选字段：`author`（默认 theo）、`draft: true`（不发布）、`pinned: true`（置顶）、`updated`（更新日期）。

2. 配图是 SVG，两种写法都可以：
   - 内联：直接在正文里写 `<figure class="fig"><svg viewBox="…">…</svg><figcaption>图 1 · 图注</figcaption></figure>`；宽高比 ≥ 1.8 时把 `fig` 换成 `fig fig--wide`，图会破栏铺到正文栏外。
   - 引用文件：`![图的替代文字](./fig.svg "图 1 · 图注")`，`fig.svg` 放在 md 同目录。构建时会读入内联，宽高比 ≥ 1.8 自动破栏。
   - 内联 SVG 里的脚本、事件属性、外链会被自动清掉；`id` 会加前缀避免同页冲突。

3. 本地确认：`npm run dev` 看排版与搜索。

4. 同步到 GitHub（同时触发 Pages 部署）：

   ```bash
   npm run build
   npm run ship -- "新文章：文章标题"
   ```

5. 同步云端文章索引（WorkBuddy 端首页列表、搜索页、搜索胶囊实时读它）：

   ```bash
   node scripts/sync-cloud.mjs --push
   ```

   `public.posts` 平时只开放公开读，`--push` 需要先在云数据库管理端临时执行：

   ```sql
   GRANT INSERT, UPDATE, DELETE ON TABLE public.posts TO anon;
   CREATE POLICY tmp_posts_sync ON public.posts FOR ALL TO anon USING (true) WITH CHECK (true);
   ```

   推送完成后立刻收回（这一步不能省）：

   ```sql
   DROP POLICY IF EXISTS tmp_posts_sync ON public.posts;
   REVOKE INSERT, UPDATE, DELETE ON TABLE public.posts FROM anon;
   ```

   也可不加临时权限，直接把 `.sync/sync-posts.sql` 交给云数据库管理端执行（效果相同）。

6. 发布到 WorkBuddy 博客：把上一步生成的 `dist/` 目录发布出去（在对话里让助手发布即可）。

一篇文章 = 一次 commit + 一次云端索引同步 + 一次 `dist/` 发布，两端内容始终来自同一份源文件。

## 云服务（WorkBuddy 云托管）

| 项 | 说明 |
| --- | --- |
| 公开配置 | `src/cloud-config.ts`（endpoint / publishableKey，来自云服务激活返回的 `publicConfig`，只用于标识应用，无管理权限） |
| 客户端 | `src/cloud.ts`，全站单例，按需动态加载 `@tencent-ai/workbuddy-cloud-sdk`；仅在 WorkBuddy 发布域与 `localhost/127.0.0.1` 启用 |
| 数据表 | `public.posts`（公开只读，构建后同步）；`public.post_views`（公开只读 + 匿名只可插入）；`public.count_post_views(slug)` 计数函数 |
| 接入点 | 首页列表 `src/scripts/home-cloud.ts`、搜索 `src/scripts/cloud-data.ts` + `search-ui.ts` + `search-page.ts`、文章页阅读数 `src/scripts/post-views.ts` |
| 降级 | 云端失败 / 超时（7 秒）/ 来源不被允许时自动退回静态索引，界面给出“本地索引”“阅读数暂不可用”等明确提示 |

验证：`npm run build && npm run preview` 后打开本地页面，DevTools Network 里应能看到 `/.cloud/database/rest/posts` 与 `/.cloud/database/rest/post_views` 请求；线上（WorkBuddy 分享链接）同理。`node scripts/sync-cloud.mjs --push` 结束时会打印每篇云端正文与本地是否一致。

## 目录

```
content/posts/          文章源文件（Markdown + 同目录 SVG）
src/config.ts           站点名、简介、作者、页脚等文案
src/content.config.ts   frontmatter 校验（Zod）
src/plugins/            Markdown 管线：SVG 内联为 figure、HTML 清洗、宽图破栏、表格包裹
src/pages/              首页列表、文章详情、标签页、关于、搜索页、404、search-index.json
src/scripts/            搜索打分（search-core）、搜索胶囊与搜索页交互、移动端抽屉、云端列表/阅读数脚本
src/styles/global.css   全套样式（Neon 设计 token、霞鹜文楷字体栈、响应式）
scripts/prepare-fonts.mjs   扫描站点实际用字，只复制命中的字体分片
scripts/sync-cloud.mjs      生成/推送云端文章索引同步（.sync/sync-posts.sql 或 --push）
public/favicon.svg      站点图标
.github/workflows/deploy.yml   GitHub Pages 自动部署
```

## 设计依据

- 界面：Neon Design System（日光霓虹，Material 3 × 蓝紫微光），详见 `../docs/02-UI与字体规范.md`
- 功能：`../docs/01-功能设计.md`
- 字体：霞鹜文楷（LXGW WenKai，SIL OFL 1.1）
