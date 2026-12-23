# Neon 手记

> 用智能体重新打理文件、工作与生活。

站点用 [Astro](https://astro.build) 静态构建，一份源码同时发布到两个地方：

| 端 | 地址 | 构建方式 |
| --- | --- | --- |
| GitHub Pages | <https://jeekeagle.github.io/neon-blog/> | 每次 push 到 `main`，由 GitHub Actions 自动构建部署（`BASE_PATH=/neon-blog`） |
| WorkBuddy 博客 | 发布后得到的分享链接 | 本地 `npm run build` 后发布 `dist/` 目录（base 为 `/`） |

没有后台、没有数据库。文章就是 `content/posts/` 下的一份 Markdown 文件。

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

5. 发布到 WorkBuddy 博客：把上一步生成的 `dist/` 目录发布出去（在对话里让助手发布即可）。

一篇文章 = 一次 commit + 一次 `dist/` 发布，两端内容始终来自同一份源文件。

## 目录

```
content/posts/          文章源文件（Markdown + 同目录 SVG）
src/config.ts           站点名、简介、作者、页脚等文案
src/content.config.ts   frontmatter 校验（Zod）
src/plugins/            Markdown 管线：SVG 内联为 figure、HTML 清洗、宽图破栏、表格包裹
src/pages/              首页列表、文章详情、标签页、关于、搜索页、404、search-index.json
src/scripts/            搜索打分（search-core）、搜索胶囊与搜索页交互、移动端抽屉
src/styles/global.css   全套样式（Neon 设计 token、霞鹜文楷字体栈、响应式）
scripts/prepare-fonts.mjs   扫描站点实际用字，只复制命中的字体分片
public/favicon.svg      站点图标
.github/workflows/deploy.yml   GitHub Pages 自动部署
```

## 设计依据

- 界面：Neon Design System（日光霓虹，Material 3 × 蓝紫微光），详见 `../docs/02-UI与字体规范.md`
- 功能：`../docs/01-功能设计.md`
- 字体：霞鹜文楷（LXGW WenKai，SIL OFL 1.1）
